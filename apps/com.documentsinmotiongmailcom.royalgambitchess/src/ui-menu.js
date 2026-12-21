/* ==========================================================================
   ui-menu.js — Title, main menu (with a self-playing demo game), bot setup,
   settings and the controls/help dialog.
   ========================================================================== */
(function (root) {
  'use strict';
  const UI = root.ChessUI, Sfx = root.ChessSfx, Store = root.ChessStore, Input = root.ChessInput;
  const { BoardView } = root.ChessBoard, RR = root.ChessRules;
  const { h, esc, pieceSvg, Focus } = UI;

  /* ======================= Title ======================= */
  const Title = {
    init(el) {
      el.innerHTML = `<div class="floaters"></div><div class="logo">ROYAL GAMBIT</div><div class="sub">CHESS</div><div class="press" id="t-press"></div>`;
      const f = el.querySelector('.floaters');
      for (let i = 0; i < 9; i++) {
        const d = h(`<div class="floater" style="left:${6 + i * 11}%;animation-delay:${-i * 1.7}s;animation-duration:${12 + (i % 4) * 3}s">${pieceSvg((1 + (i % 6)) | ((i & 1) << 3))}</div>`);
        f.appendChild(d);
      }
      el.addEventListener('click', () => this.go());
    },
    glyphs() { const p = this.el.querySelector('#t-press'); if (p) p.innerHTML = `Press ${UI.icon('accept')} to start`; },
    prompts() { return [['accept', 'OK']]; },
    enter() { this.glyphs(); },
    action(a) { if (a === 'dpad') return true; this.go(); return true; },
    go() { Sfx.play('confirm'); UI.stack = []; UI.show('menu'); }
  };

  /* ======================= Main menu ======================= */
  const OPERA = 'e4 e5 Nf3 d6 d4 Bg4 dxe5 Bxf3 Qxf3 dxe5 Bc4 Nf6 Qb3 Qe7 Nc3 c6 Bg5 b5 Nxb5 cxb5 Bxb5+ Nbd7 O-O-O Rd8 Rxd7 Rxd7 Rd1 Qe6 Bxd7+ Nxd7 Qb8+ Nxb8 Rd8#'.split(' ');
  const Menu = {
    init(el) {
      el.innerHTML = `<div class="left"><div class="logo">ROYAL GAMBIT</div><div class="tagline">Chess · Offline</div><div class="items" id="m-items"></div></div>
        <div class="demo"><div class="bwrap" id="m-demo"></div><div class="caption"><b>The Opera Game</b> — Paul Morphy vs. the Duke of Brunswick &amp; Count Isouard, Paris, 1858. A classic miniature that finishes in 17 moves.</div></div>
        <div class="stat-line" id="m-stat"></div>`;
      this.view = new BoardView(el.querySelector('#m-demo'), { coords: false }); this.view.showCursor(false);
      this.fx = root.ChessFx.attach(this.view, { cinematic: false, banners: false, silent: true, stage: false });
    },
    prompts() { return [['dpad', 'Move'], ['accept', 'OK'], ['select', 'Help']]; },
    enter() {
      const items = this.el.querySelector('#m-items'), saved = Store.data.savedGame; items.innerHTML = '';
      const defs = [];
      if (saved && saved.moves && saved.moves.length) defs.push(['▶', 'Continue Game', `vs. Bot · ${UI.LEVELS_INFO[saved.level].name} · move ${Math.ceil(saved.moves.length / 2)}`, () => this.resume()]);
      defs.push(['♞', 'Play vs. Bot', 'Five difficulty levels, fully offline', () => UI.go('setup')]);
      defs.push(['♚', 'Puzzles', 'Attack and defend — mate, forks, pins, saves', () => UI.go('puzzles', { pack: 0 })]);
      defs.push(['⚙', 'Settings', 'Sound, board theme, controls, accessibility', () => UI.go('settings')]);
      defs.push(['?', 'Controls & Help', 'Controller, keyboard and touch', () => this.showHelp()]);
      defs.forEach(([ico, label, sub, fn], i) => {
        const b = h(`<button class="btn ${i === 0 ? 'primary' : ''}" data-f><span class="ico">${ico}</span><span>${esc(label)}<span class="sub">${esc(sub)}</span></span></button>`);
        b.style.setProperty('--i', i); b.onclick = fn; items.appendChild(b);
      });
      Focus.focus(items.firstChild, true);
      const all = root.ChessPuzzles.PACKS.flatMap((p) => p.puzzles.map((z) => z.id));
      this.el.querySelector('#m-stat').textContent = `Puzzle stars ★ ${Store.totalStars(all)} / ${all.length * 3}`;
      this.startDemo();
    },
    leave() { this.stopDemo(); },
    action(a) { if (a === 'select') { this.showHelp(); return true; } return false; },
    resume() {
      const s = Store.data.savedGame; if (!s) return;
      UI.go('game', { level: s.level, playerColor: s.playerColor, moves: s.moves, startFen: s.startFen, colorChoice: s.playerColor ? 'black' : 'white' });
    },
    showHelp() {
      const kb = (...k) => k.map((x) => `<span class="kc big">${x}</span>`).join(''), ic = (...a) => a.map((x) => UI.icon(x).replace(/<span class="kc">.*?<\/span>/, '')).join('');
      const rows = [
        ['Move cursor / menu', ic('dpad', 'stick'), kb('←↑↓→', 'WASD')], ['OK — select piece, place, confirm', ic('accept'), kb('Enter', 'Space')],
        ['Back — cancel, return', ic('back'), kb('Esc')], ['Undo (game) · Hint (puzzle)', ic('x'), kb('X')], ['Flip board · Reset puzzle', ic('y'), kb('Y')],
        ['Switch tab · previous / next puzzle', ic('l', 'r'), kb('Q', 'E')], ['Jump to previous / next movable piece', ic('zl', 'zr'), kb('Z', 'C')],
        ['Menu — pause menu · puzzle list', ic('start'), kb('P')], ['Hint (game) · Solution (puzzle) · Help', ic('select'), kb('M', 'H')]];
      const padLine = Input.pad ? `<b class="gold">Controller:</b> ${esc(Input.pad.name)} detected (${Input.style() === 'nintendo' ? 'Switch' : Input.style() === 'ps' ? 'PlayStation' : 'Xbox'} icons).` : 'No controller detected yet — connect one (USB or Bluetooth) and press any button.';
      return UI.dialog({
        title: 'Controls', cancel: 'ok', buttons: [{ id: 'ok', label: 'Got it', primary: true }],
        html: `<div class="help-grid">${rows.map((r) => `<div class="k" style="justify-content:flex-start;color:#dfe3f5">${r[0]}</div><div style="display:flex;gap:14px;align-items:center">${r[1]}<span class="muted">|</span>${r[2]}</div>`).join('')}</div>
          <p style="margin-top:14px;font-size:.92em">${padLine}</p>
          <p class="muted" style="margin-top:8px;font-size:.88em">Switch Pro Controller, Joy-Con pairs, Xbox and PlayStation pads work through the browser Gamepad API (rumble where supported). Mouse &amp; touch: tap a piece, then a highlighted square. Push the cursor past the right edge of the board to reach the side panel.</p>`
      });
    },
    startDemo() {
      this.stopDemo(); const view = this.view; let pos = RR.Position.start(), i = 0;
      this.fx.reset(); view.setPosition(pos, null, false); view.setHighlights(null); view.setMotion(Store.settings.reduceMotion);
      this.demoT = setInterval(() => {
        if (i >= OPERA.length) { if (i++ > OPERA.length + 3) { pos = RR.Position.start(); i = 0; this.fx.reset(); view.host.classList.remove('mated'); view.setHighlights(null); view.setPosition(pos, null, false); } return; }
        const san = OPERA[i++].replace(/[+#]/g, ''), m = pos.legalMoves().find((x) => pos.toSAN(x).replace(/[+#]/g, '') === san);
        if (!m) { i = OPERA.length; return; }
        pos.make(m); view.setPosition(pos, m, true); this.fxDemo(m, pos); view.setHighlights({ last: { from: m.from, to: m.to }, check: pos.inCheck() ? pos.ksq[pos.turn] : null });
      }, 1250);
    },
    fxDemo(m, pos) { const st = Store.settings, was = st.fx; this.fx.play(m, pos, 'neutral'); },
    stopDemo() { clearInterval(this.demoT); if (this.fx) this.fx.reset(); }
  };

  /* ======================= Bot setup ======================= */
  const Setup = {
    level: 'intermediate', color: 'white',
    init(el) {
      el.innerHTML = `<div class="hdr"><h2>Play vs. Bot</h2><span class="sp"></span><span class="hint">Strength labels are rough estimates</span></div>
        <div class="levels" id="su-levels"></div><div class="panel detail" id="su-detail"></div>
        <div class="opts"><div class="opt-group"><label>Play as</label><div class="seg" id="su-color"></div></div>
          <div class="opt-group"><label>Undo moves</label><div class="seg" id="su-undo"></div></div>
          <button class="btn primary start" data-f id="su-start">Start Game ▶</button></div>`;
      const lv = el.querySelector('#su-levels');
      Object.keys(UI.LEVELS_INFO).forEach((k) => {
        const li = UI.LEVELS_INFO[k], c = h(`<button class="btn lvl" data-f data-k="${k}"><span class="nm">${li.name}</span><span class="elo">est. ${li.elo}</span><span class="dots">${[1, 2, 3, 4, 5].map((i) => `<i class="${i <= li.dots ? 'on' : ''}"></i>`).join('')}</span><span class="rec"></span></button>`);
        c.onclick = () => { this.level = k; this.mark(); Sfx.play('select'); }; c._onFocus = () => this.detail(k); lv.appendChild(c);
      });
      const col = el.querySelector('#su-color');
      [['white', 'White'], ['black', 'Black'], ['random', 'Random']].forEach(([k, l]) => { const b = h(`<button class="btn" data-f data-c="${k}">${l}</button>`); b.onclick = () => { this.color = k; this.mark(); Sfx.play('select'); }; col.appendChild(b); });
      const un = el.querySelector('#su-undo');
      [[true, 'On'], [false, 'Off']].forEach(([k, l]) => { const b = h(`<button class="btn" data-f data-u="${k}">${l}</button>`); b.onclick = () => { Store.set('undo', k); this.mark(); Sfx.play('select'); }; un.appendChild(b); });
      el.querySelector('#su-start').onclick = () => this.start();
    },
    prompts() { return [['dpad', 'Move'], ['accept', 'OK'], ['back', 'Back']]; },
    enter(p) {
      const bp = Store.data.botPrefs; this.level = bp.level; this.color = bp.color; this.mark();
      this.el.querySelectorAll('.lvl').forEach((c) => { const r = Store.stats(c.dataset.k); c.querySelector('.rec').textContent = `${r.win}W · ${r.loss}L · ${r.draw}D`; });
      Focus.focus(this.el.querySelector(p && p.focusLevel ? `.lvl[data-k="${this.level}"]` : '#su-start'), true); this.detail(this.level);
    },
    mark() {
      this.el.querySelectorAll('.lvl').forEach((c) => c.classList.toggle('sel', c.dataset.k === this.level));
      this.el.querySelectorAll('[data-c]').forEach((c) => c.classList.toggle('sel', c.dataset.c === this.color));
      this.el.querySelectorAll('[data-u]').forEach((c) => c.classList.toggle('sel', (c.dataset.u === 'true') === Store.settings.undo));
    },
    detail(k) { const li = UI.LEVELS_INFO[k]; this.el.querySelector('#su-detail').innerHTML = `<b class="gold">${li.name}</b> — ${esc(li.blurb)}`; },
    start() {
      const color = this.color === 'random' ? Math.round(Math.random()) : this.color === 'black' ? 1 : 0;
      Store.setBotPrefs({ level: this.level, color: this.color }); Store.clearGame();
      UI.go('game', { level: this.level, playerColor: color, colorChoice: this.color, moves: [] }, { replace: true });
    }
  };

  /* ======================= Settings ======================= */
  const Settings = {
    init(el) {
      el.innerHTML = `<div class="hdr"><h2>Settings</h2><span class="sp"></span><span class="hint">◀ ▶ to change · changes save automatically</span></div><div class="list" id="st-list"></div>`;
      this.list = el.querySelector('#st-list');
      const S = Store.settings;
      const toggle = (key, label) => this.row(label, () => `<span class="switch ${Store.settings[key] ? 'on' : ''}"></span>`, () => { Store.set(key, !Store.settings[key]); Sfx.play('confirm'); });
      const choice = (key, label, opts) => this.row(label, () => `<span class="arr">◀</span>${esc(opts.find((o) => o[0] === Store.settings[key])[1])}<span class="arr">▶</span>`, (d) => {
        const i = opts.findIndex((o) => o[0] === Store.settings[key]); Store.set(key, opts[(i + (d || 1) + opts.length) % opts.length][0]); Sfx.play('select');
      });
      toggle('sfx', 'Sound Effects'); toggle('music', 'Music');
      this.row('Volume', () => `<span class="slider"><i style="width:${Store.settings.volume}%"></i></span>${Store.settings.volume}%`, (d) => { Store.set('volume', Math.max(0, Math.min(100, Store.settings.volume + (d || 1) * 10))); Sfx.play('move'); });
      choice('theme', 'Board Theme', [['walnut', 'Walnut'], ['emerald', 'Emerald'], ['ice', 'Ice'], ['midnight', 'Midnight']]);
      toggle('legal', 'Show Legal Moves'); toggle('lastMove', 'Highlight Last Move'); toggle('coords', 'Board Coordinates'); toggle('undo', 'Allow Undo vs. Bot');
      choice('layout', 'Button Layout & Icons', [['nintendo', 'Switch (A = right)'], ['xbox', 'Xbox (A = bottom)'], ['auto', 'Auto-detect controller']]); toggle('vibration', 'Controller Vibration');
      choice('fx', 'Visual Effects', [['full', 'Full'], ['lite', 'Subtle'], ['off', 'Off']]);
      choice('textSize', 'Text Size', [['normal', 'Normal'], ['large', 'Large'], ['xl', 'Extra Large']]); toggle('reduceMotion', 'Reduce Motion');
      const reset = h(`<button class="btn row danger" data-f><span>Reset Progress &amp; Saved Game</span><span class="val">Erase…</span></button>`);
      reset.onclick = async () => { if (await UI.confirm('Erase all progress?', 'Puzzle stars, win/loss records and the saved game will be deleted.', 'Erase Everything', true)) { Store.resetProgress(); UI.toast('Progress erased', 'good'); } };
      this.list.appendChild(reset);
      Store.on('settings', () => this.refresh());
    },
    row(label, valueFn, act) {
      const b = h(`<button class="btn row" data-f><span>${esc(label)}</span><span class="val"></span></button>`);
      b._render = () => { b.querySelector('.val').innerHTML = valueFn(); };
      b.onclick = () => act(1); b._adj = (d) => act(d); b._render(); this.list.appendChild(b); return b;
    },
    refresh() { this.list.querySelectorAll('.btn').forEach((b) => b._render && b._render()); },
    prompts() { return [['dpad', 'Change'], ['accept', 'OK'], ['back', 'Back']]; },
    enter() { this.refresh(); Focus.first(); }
  };

  UI.register('title', Title); UI.register('menu', Menu); UI.register('setup', Setup); UI.register('settings', Settings);
})(typeof self !== 'undefined' ? self : this);
