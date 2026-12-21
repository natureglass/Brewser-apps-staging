/* ==========================================================================
   ui-game.js — "Vs. Bot" game screen (board + player cards + move list + actions).
   ========================================================================== */
(function (root) {
  'use strict';
  const UI = root.ChessUI, Sfx = root.ChessSfx, Store = root.ChessStore, Input = root.ChessInput;
  const { BoardView } = root.ChessBoard, { BoardCtl } = root.ChessBoardCtl, G = root.ChessGame, RR = root.ChessRules;
  const { h, esc, pieceSvg, Focus } = UI;

  const LEVELS_INFO = {
    beginner: { name: 'Beginner', elo: '~400', dots: 1, blurb: 'Moves fast and often overlooks threats. A friendly first opponent for learning the pieces.' },
    casual: { name: 'Casual', elo: '~800', dots: 2, blurb: 'Looks one or two moves ahead. Grabs free pieces but still falls for simple tactics.' },
    intermediate: { name: 'Intermediate', elo: '~1200', dots: 3, blurb: 'Calculates a few moves deep, plays a small opening book and avoids most one-move blunders.' },
    advanced: { name: 'Advanced', elo: '~1500', dots: 4, blurb: 'Searches five plies with capture extensions. Punishes loose pieces and finds real tactics.' },
    master: { name: 'Master', elo: '~1800', dots: 5, blurb: 'Deepest search with iterative deepening and a transposition table. Plays no intentional mistakes.' }
  };
  UI.LEVELS_INFO = LEVELS_INFO;

  const TEMPLATE = `<div class="play">
    <div class="left">
      <div class="panel pcard" id="g-top"><div class="who"><div class="av"></div><div><div class="nm"></div><div class="sb"></div></div></div><div class="caps"></div></div>
      <div class="panel pcard" id="g-bot"><div class="who"><div class="av"></div><div><div class="nm"></div><div class="sb"></div></div></div><div class="caps"></div></div>
    </div>
    <div class="bwrap" id="g-bwrap"></div>
    <div class="right">
      <div class="panel banner" id="g-banner"></div>
      <div class="panel" style="flex:1;display:flex;flex-direction:column;min-height:0">
        <div class="tabs"><span class="gi" data-ga="l"></span><span class="tab on" data-t="moves">Moves</span><span class="tab" data-t="game">Game</span><span class="gi" data-ga="r"></span></div>
        <div class="tabbody"><div class="moves" id="g-moves"></div><div class="info" id="g-info" hidden></div></div>
      </div>
      <div class="actions">
        <button class="btn" data-f id="g-undo">Undo<span class="gi" data-ga="x"></span></button>
        <button class="btn" data-f id="g-hint">Hint<span class="gi" data-ga="select"></span></button>
        <button class="btn" data-f id="g-flip">Flip<span class="gi" data-ga="y"></span></button>
        <button class="btn danger" data-f id="g-resign">Resign</button>
        <button class="btn" data-f id="g-pause" style="grid-column:span 2">Pause Menu<span class="gi" data-ga="start"></span></button>
      </div>
    </div></div>`;

  const GameScreen = {
    mode: 'board', tab: 'moves', game: null, cfg: null,
    init(el) {
      el.innerHTML = TEMPLATE; this.q = (s) => el.querySelector(s);
      this.view = new BoardView(this.q('#g-bwrap'), { coords: Store.settings.coords });
      this.fx = root.ChessFx.attach(this.view); this.fx.onReact = (who, kind, val) => this.react(who, kind, val);
      this.ctl = new BoardCtl(this.view, {
        getPos: () => this.game.pos, lastMove: () => this.game.lastMove,
        canMove: () => this.game && this.game.playerToMove && !this.game.thinking && !this.game.over && UI.cur === this && !UI.dialogs.length,
        commit: (f, t, type) => this.commit(f, t, type)
      });
      this.q('#g-undo').onclick = () => this.undo(); this.q('#g-hint').onclick = () => this.hint();
      this.q('#g-flip').onclick = () => this.flip(); this.q('#g-pause').onclick = () => this.pause();
      this.q('#g-resign').onclick = () => this.resign();
      el.querySelectorAll('.tab').forEach((t) => { t.onclick = () => this.setTab(t.dataset.t); });
      Store.on('settings', (k) => {
        if (k === 'coords') this.view.setCoords(Store.settings.coords);
        if (k === 'reduceMotion') this.view.setMotion(Store.settings.reduceMotion);
        if (this.game) this.ctl.refresh();
      });
      Input.listeners.push((d) => { if (UI.cur === this) this.view.showCursor(d !== 'mouse' && d !== 'touch' && this.mode === 'board'); });
    },
    glyphs() { this.el.querySelectorAll('[data-ga]').forEach((g) => { g.innerHTML = UI.icon(g.dataset.ga); }); },
    prompts() {
      return this.mode === 'board'
        ? [['dpad', 'Move'], ['accept', 'OK'], ['back', 'Back'], ['zl', 'Prev piece'], ['zr', 'Next piece'], ['x', 'Undo'], ['y', 'Flip'], ['select', 'Hint'], ['start', 'Menu']]
        : [['dpad', 'Move'], ['accept', 'OK'], ['back', 'Back to board'], ['start', 'Menu']];
    },

    /* ---------- lifecycle ---------- */
    enter(cfg) {
      this.view.setMotion(Store.settings.reduceMotion); this.view.setCoords(Store.settings.coords);
      if (this.game && cfg === this.cfg) { this.toBoard(); this.renderAll(); if (this.game.over) return; if (!this.game.playerToMove && !this.game.thinking) this.botTurn(); return; }
      if (this.game) this.game.cancel();
      this.fx.reset(); this.finishing = false; this._cap = null;
      this.cfg = cfg; this.game = new G.BotGame({ level: cfg.level, playerColor: cfg.playerColor, undoAllowed: Store.settings.undo, startFen: cfg.startFen, moves: cfg.moves });
      const g = this.game; this.hintPly = -1;
      this.view.setOrientation(g.playerColor); this.view.setPosition(g.pos, null, false);
      this.ctl.reset(); this.ctl.setCursor(g.playerColor === 0 ? 0x64 : 0x14); this.ctl.refresh();
      this.setTab('moves'); this.toBoard(); this.renderAll();
      if (!(cfg.moves && cfg.moves.length)) Sfx.play('start');
      if (g.over) return this.finish(true);
      if (!g.playerToMove) this.botTurn();
    },
    leave() { /* keep the session alive (settings / help may be opened on top) */ },

    /* ---------- input ---------- */
    toBoard() { this.mode = 'board'; Focus.clear(); this.view.showCursor(Input.device !== 'mouse' && Input.device !== 'touch'); UI.renderPrompts(); },
    toPanel() { this.mode = 'panel'; this.view.showCursor(false); Focus.first('#g-undo'); UI.renderPrompts(); },
    action(a) {
      switch (a) {
        case 'x': this.undo(); return true; case 'y': this.flip(); return true;
        case 'select': this.hint(); return true; case 'start': this.pause(); return true;
        case 'l': this.setTab('moves'); return true; case 'r': this.setTab('game'); return true; default: break;
      }
      if (this.mode === 'board') {
        const r = this.ctl.action(a);
        if (r === 'edge') { if (a === 'right') this.toPanel(); return true; }
        if (r) return true;
        if (a === 'back') { this.pause(); return true; }
        return true;
      }
      if (a === 'back') { this.toBoard(); return true; }
      if (a === 'left' && !Focus.move('left')) { this.toBoard(); return true; }
      return false;
    },
    setTab(t) {
      if (t !== this.tab) Sfx.play('nav'); this.tab = t;
      this.el.querySelectorAll('.tab').forEach((x) => x.classList.toggle('on', x.dataset.t === t));
      this.q('#g-moves').hidden = t !== 'moves'; this.q('#g-info').hidden = t !== 'game'; this.renderInfo();
    },
    flip() { this.view.setOrientation(this.view.flipped ? 0 : 1); this.ctl.refresh(); Sfx.play('select'); },

    /* ---------- game flow ---------- */
    commit(from, to, type) {
      const g = this.game, m = g.pos.findMove(from, to, type); if (!m) return;
      this.clearHint(); const info = g.playerMove(m); this.afterMove(info, m);
    },
    afterMove(info, m) {
      const g = this.game, who = (m.piece >> 3) === g.playerColor ? 'you' : 'opp';
      this.view.setPosition(g.pos, m, true); this.ctl.refresh();
      const ms = this.fx.play(m, g.pos, who);          // synced particles, shake, banners, sound, rumble
      this.renderAll();
      if (info.status.over) { this.finish(false, ms); return; }
      Store.saveGame(g.snapshot());
      if (!g.playerToMove) this.botTurn();
    },
    botTurn() {
      this.renderBanner();
      this.game.botMove((info, m) => {
        if (!info) { this.renderAll(); return; }
        this.afterMove(info, m);
      });
    },
    undo() {
      const g = this.game; if (!g || this.busyDialog || this.finishing) return;
      if (!(Store.settings.undo && g.undoAllowed)) { UI.toast('Undo is turned off (Settings → Allow Undo)', 'bad'); Sfx.play('error'); return; }
      if (g.over || !g.moves.length) { Sfx.play('error'); UI.toast(g.over ? 'The game is over' : 'Nothing to undo', 'bad'); return; }
      g.undo(); this.fx.reset(); this.clearHint(); this.view.setPosition(g.pos, null, false); this.ctl.clearSel(); Sfx.play('back');
      this.renderAll(); Store.saveGame(g.snapshot());
      if (!g.playerToMove) this.botTurn();
    },
    hint() {
      const g = this.game;
      if (!g.playerToMove || g.over || g.thinking) { Sfx.play('error'); return; }
      const ply = g.moves.length; UI.toast('Thinking about a hint…', '', 1200);
      g.think('hint', (r) => {
        if (g.moves.length !== ply || !r.move) return;
        const m = g.pos.moveFromUCI(r.move); if (!m) return;
        this.ctl.extra = { hint: { from: m.from, to: m.to } }; this.ctl.refresh(); this.hintPly = ply; Sfx.play('hint');
        UI.toast('Hint: ' + g.pos.toSAN(m), 'good', 3200);
      }, 300);
    },
    clearHint() { if (this.ctl.extra.hint) { this.ctl.extra = {}; } },
    async resign() {
      if (this.game.over) return;
      if (await UI.confirm('Resign this game?', 'The game will count as a loss.', 'Resign', true)) { this.game.cancel(); this.game.resign(); this.renderAll(); this.finish(); }
    },
    async pause() {
      const g = this.game; if (this.finishing) return; if (g.over) return this.finish(true);
      const id = await UI.dialog({
        title: 'Paused', cancel: 'resume', buttons: [
          { id: 'resume', label: 'Resume', primary: true }, { id: 'restart', label: 'Restart Game', sub: 'Start over with the same settings' },
          { id: 'settings', label: 'Settings' }, { id: 'help', label: 'Controls & Help' }, { id: 'quit', label: 'Save & Quit to Main Menu' }]
      });
      if (id === 'restart') { if (await UI.confirm('Restart?', 'The current game will be abandoned.', 'Restart', true)) this.restart(); }
      else if (id === 'settings') UI.go('settings'); else if (id === 'help') UI.screens.menu.showHelp();
      else if (id === 'quit') { g.cancel(); if (!g.over) Store.saveGame(g.snapshot()); UI.home(); }
    },
    restart() {
      const c = this.cfg; this.game.cancel(); Store.clearGame();
      const color = c.colorChoice === 'random' ? (Math.random() < 0.5 ? 0 : 1) : c.playerColor;
      UI.show('game', Object.assign({}, c, { playerColor: color, moves: [], startFen: null }));
    },
    async finish(silent, wait) {
      const g = this.game, st = g.status, you = g.playerColor, w = st.winner;
      this.renderAll(); this.clearHint();
      if (!silent && wait) { this.finishing = true; await new Promise((r) => setTimeout(r, wait)); this.finishing = false; if (UI.cur !== this) { /* left the screen meanwhile: still show result when we come back */ } }
      const res = st.reason === 'checkmate' || st.reason === 'resigned' ? (w === you ? 'win' : 'loss') : 'draw';
      if (!silent) { Store.recordResult(g.level, res); Store.clearGame(); }
      const why = { checkmate: 'Checkmate', stalemate: 'Stalemate', insufficient: 'Insufficient Material', repetition: 'Threefold Repetition', fifty: 'Fifty-Move Rule', resigned: 'Resignation' }[st.reason];
      const title = res === 'win' ? 'Victory!' : res === 'loss' ? (st.reason === 'resigned' ? 'You Resigned' : 'Defeat') : 'Draw';
      if (!silent) setTimeout(() => { Sfx.play(res === 'win' ? 'win' : res === 'loss' ? 'lose' : 'draw'); if (res === 'win' && !wait) UI.confetti(); }, 450);
      const rec = Store.stats(g.level);
      const id = await UI.dialog({
        title, cls: 'result ' + res, html: `<b>${why}</b> · ${Math.ceil(g.moves.length / 2)} moves vs. Bot (${LEVELS_INFO[g.level].name})<br><span class="muted">Record at this level: ${rec.win}W · ${rec.loss}L · ${rec.draw}D</span>`,
        cancel: 'view', buttons: [
          { id: 'rematch', label: 'Rematch', sub: 'Same settings, new game', primary: true }, { id: 'new', label: 'New Game', sub: 'Choose side and difficulty' },
          { id: 'level', label: 'Change Difficulty' }, { id: 'view', label: 'View Board' }, { id: 'menu', label: 'Main Menu' }]
      });
      if (id === 'rematch') { const c = this.cfg, color = c.colorChoice === 'random' ? Math.round(Math.random()) : c.playerColor ^ 1; UI.show('game', Object.assign({}, c, { playerColor: c.colorChoice === 'random' ? color : c.playerColor, moves: [], startFen: null })); }
      else if (id === 'new' || id === 'level') { UI.stack = [{ name: 'menu' }]; UI.show('setup', { focusLevel: id === 'level' }); }
      else if (id === 'menu') UI.home();
    },

    /* ---------- avatar / card reactions to board events ---------- */
    react(who, kind, val) {
      if (who === 'neutral') return;
      const mine = this.q('#g-bot'), theirs = this.q('#g-top'), cls = (el, c, ms) => { if (!el) return; el.classList.remove(c); void el.offsetWidth; el.classList.add(c); setTimeout(() => el.classList.remove(c), ms || 900); };
      const good = who === 'you' ? mine : theirs, bad = who === 'you' ? theirs : mine;
      if (kind === 'capture') { cls(good, 'react-good'); cls(bad, 'react-bad'); }
      else if (kind === 'check') cls(bad, 'react-alert', 1400);
      else if (kind === 'mate') { cls(good, 'react-good', 2600); cls(bad, 'react-bad', 2600); }
    },

    /* ---------- rendering ---------- */
    renderAll() { this.renderCards(); this.renderMoves(); this.renderBanner(); this.renderInfo(); this.updateButtons(); },
    updateButtons() {
      const g = this.game; this.q('#g-undo').classList.toggle('disabled', !(Store.settings.undo && g.undoAllowed) || g.over || !g.moves.length);
      this.q('#g-hint').classList.toggle('disabled', g.over); this.q('#g-resign').classList.toggle('disabled', g.over);
    },
    renderBanner() {
      const g = this.game, b = this.q('#g-banner'); let t, c = '';
      if (g.over) {
        const st = g.status, you = g.playerColor;
        t = st.reason === 'checkmate' ? (st.winner === you ? 'Checkmate — You win!' : 'Checkmate — You lose') : st.reason === 'resigned' ? 'You resigned' : ({ stalemate: 'Stalemate — Draw', insufficient: 'Draw — Insufficient Material', repetition: 'Draw — Repetition', fifty: 'Draw — 50-Move Rule' }[st.reason]);
        c = 'over';
      } else if (g.thinking || !g.playerToMove) { t = 'Bot is thinking…'; c = 'think'; }
      else if (g.pos.inCheck()) { t = 'Check! Your move'; c = 'check'; } else t = 'Your move';
      const changed = b.textContent !== t; b.className = 'panel banner ' + c; b.textContent = t;
      if (changed && b.animate && !Store.settings.reduceMotion) b.animate([{ transform: 'translateY(-8px) scale(.97)', opacity: 0.2 }, { transform: 'none', opacity: 1 }], { duration: 320, easing: 'cubic-bezier(.2,1.3,.4,1)' });
    },
    renderCards() {
      const g = this.game, you = g.playerColor, bot = you ^ 1, cap = G.captured(g.pos), mat = G.material(g.pos).total;
      const fill = (card, color, name, sub, icon) => {
        card.querySelector('.av').innerHTML = pieceSvg(icon); card.querySelector('.nm').textContent = name; card.querySelector('.sb').textContent = sub;
        const taken = color === 0 ? cap.byWhite : cap.byBlack, diff = mat[color] - mat[color ^ 1];
        card.querySelector('.caps').innerHTML = taken.map((t) => pieceSvg(t | ((color ^ 1) << 3))).join('') + (diff > 0 ? `<span class="adv">+${diff}</span>` : '');
        card.classList.toggle('turn', !g.over && g.pos.turn === color);
        this._cap = this._cap || {}; const prev = this._cap[color];
        if (prev != null && taken.length > prev && !Store.settings.reduceMotion) { const el = card.querySelector('.caps'); el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); }
        this._cap[color] = taken.length;
      };
      const li = LEVELS_INFO[g.level];
      fill(this.q('#g-top'), bot, `Bot · ${li.name}`, `${bot ? 'Black' : 'White'} · est. ${li.elo}`, 2 | (bot << 3));
      fill(this.q('#g-bot'), you, 'You', you ? 'Black' : 'White', 6 | (you << 3));
    },
    renderMoves() {
      const s = this.game.sans, box = this.q('#g-moves'); let out = '';
      for (let i = 0; i < s.length; i += 2) {
        out += `<div class="mv"><span class="n">${i / 2 + 1}.</span><span class="m ${i === s.length - 1 ? 'cur' : ''}">${esc(s[i])}</span><span class="m ${i + 1 === s.length - 1 ? 'cur' : ''}">${s[i + 1] ? esc(s[i + 1]) : ''}</span></div>`;
      }
      box.innerHTML = out || '<div class="muted" style="padding:14px">No moves yet.<br>White moves first.</div>'; box.scrollTop = box.scrollHeight;
    },
    renderInfo() {
      const g = this.game; if (!g) return; const li = LEVELS_INFO[g.level], r = Store.stats(g.level), mt = G.material(g.pos).total;
      this.q('#g-info').innerHTML = `<b>Opponent</b> ${li.name} (est. ${li.elo})<br><b>You play</b> ${g.playerColor ? 'Black' : 'White'}<br><b>Undo</b> ${Store.settings.undo ? 'Allowed' : 'Off'}<br><b>Moves</b> ${Math.ceil(g.moves.length / 2)}<br><b>Material</b> White ${mt[0]} · Black ${mt[1]}<br><b>Record</b> ${r.win}W ${r.loss}L ${r.draw}D<br><span class="muted">${esc(li.blurb)}</span>`;
    }
  };
  UI.register('game', GameScreen);
})(typeof self !== 'undefined' ? self : this);
