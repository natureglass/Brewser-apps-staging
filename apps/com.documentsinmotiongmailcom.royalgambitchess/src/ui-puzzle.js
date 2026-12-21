/* ==========================================================================
   ui-puzzle.js — Puzzle selection grid and the puzzle player screen.
   ========================================================================== */
(function (root) {
  'use strict';
  const UI = root.ChessUI, Sfx = root.ChessSfx, Store = root.ChessStore, Input = root.ChessInput;
  const { BoardView } = root.ChessBoard, { BoardCtl } = root.ChessBoardCtl, G = root.ChessGame, RR = root.ChessRules;
  const PACKS = root.ChessPuzzles.PACKS;
  const { h, esc, pieceSvg, Focus } = UI;
  const starsHtml = (n, total) => `<span class="stars">${[0, 1, 2].map((i) => `<span class="${i < n ? 'on' : ''}">★</span>`).join('')}</span>`;

  /* ======================= Puzzle list ======================= */
  const ListScreen = {
    pack: 0, lastIdx: 0,
    init(el) {
      el.innerHTML = `<div class="hdr"><h2>Puzzles</h2><span class="sp"></span><span class="hint" id="pl-total"></span></div>
        <div class="packtabs"><span class="gi" data-ga="l"></span><span id="pl-tabs" style="display:flex;gap:10px"></span><span class="gi" data-ga="r"></span></div>
        <div class="blurb" id="pl-blurb"></div><div class="grid" id="pl-grid"></div>`;
      this.grid = el.querySelector('#pl-grid');
    },
    glyphs() { this.el.querySelectorAll('[data-ga]').forEach((g) => { g.innerHTML = UI.icon(g.dataset.ga); }); },
    prompts() { return [['dpad', 'Move'], ['accept', 'OK'], ['l', 'Prev pack'], ['r', 'Next pack'], ['back', 'Back']]; },
    enter(p) { if (p && p.pack != null) this.pack = p.pack; this.render(p && p.focus); },
    render(focusIdx) {
      const pk = PACKS[this.pack], all = PACKS.flatMap((x) => x.puzzles.map((z) => z.id));
      this.el.querySelector('#pl-total').textContent = `★ ${Store.totalStars(all)} / ${all.length * 3}`;
      const tabs = this.el.querySelector('#pl-tabs'); tabs.innerHTML = '';
      PACKS.forEach((p, i) => { const t = h(`<span class="tab ${i === this.pack ? 'on' : ''}">${esc(p.name)}</span>`); t.onclick = () => { this.pack = i; Sfx.play('nav'); this.render(); }; tabs.appendChild(t); });
      this.grid.innerHTML = '';
      let solvedN = 0;
      pk.puzzles.forEach((pz, i) => {
        const rec = Store.puzzleRec(pz.id), st = rec.status === 'solved' ? 'SOLVED' : rec.status === 'attempted' ? 'TRIED' : '';
        if (rec.status === 'solved') solvedN++;
        const side = pz.fen.split(' ')[1] === 'b' ? 'Black' : 'White', short = pz.curated ? pz.title.replace(/^(White|Black) to Move — /, '') : pz.theme;
        const c = h(`<button class="btn pcardsel ${rec.status === 'solved' ? 'done' : ''}" data-f><span class="num">#${i + 1} · ${side} to move</span><span class="ttl">${esc(short)}</span><span class="st">${st}</span>${starsHtml(rec.stars)}</button>`);
        c.style.setProperty('--i', Math.min(i, 24)); c.onclick = () => UI.go('puzzle', { pack: this.pack, idx: i });
        this.grid.appendChild(c);
      });
      this.el.querySelector('#pl-blurb').textContent = `${pk.blurb}  ·  ${solvedN} / ${pk.puzzles.length} solved`;
      const items = Focus.items(); Focus.focus(items.filter((e) => e.classList.contains('pcardsel'))[focusIdx || 0], true);
    },
    action(a) {
      if (a === 'l' || a === 'r') { this.pack = (this.pack + (a === 'r' ? 1 : -1) + PACKS.length) % PACKS.length; Sfx.play('nav'); this.render(); return true; }
      return false;
    }
  };

  /* ======================= Puzzle player ======================= */
  const TEMPLATE = `<div class="play">
    <div class="left">
      <div class="panel pcard" id="z-info"></div>
      <div class="panel pcard" id="z-prog"></div>
    </div>
    <div class="bwrap" id="z-bwrap"></div>
    <div class="right">
      <div class="panel puz-head" id="z-head"></div>
      <div class="panel fb" id="z-fb"></div>
      <div class="actions">
        <button class="btn" data-f id="z-hint">Hint<span class="gi" data-ga="x"></span></button>
        <button class="btn" data-f id="z-reset">Reset<span class="gi" data-ga="y"></span></button>
        <button class="btn" data-f id="z-sol">Solution<span class="gi" data-ga="select"></span></button>
        <button class="btn" data-f id="z-list">Puzzle List<span class="gi" data-ga="start"></span></button>
        <button class="btn" data-f id="z-prev">◀ Previous<span class="gi" data-ga="l"></span></button>
        <button class="btn" data-f id="z-next">Next ▶<span class="gi" data-ga="r"></span></button>
      </div>
    </div></div>`;

  const PuzzleScreen = {
    mode: 'board', run: null, pack: 0, idx: 0, busy: false, hintLevel: 0, params: null,
    init(el) {
      el.innerHTML = TEMPLATE; this.q = (s) => el.querySelector(s);
      this.view = new BoardView(this.q('#z-bwrap'), { coords: Store.settings.coords });
      this.fx = root.ChessFx.attach(this.view);
      this.ctl = new BoardCtl(this.view, {
        getPos: () => this.run.pos, lastMove: () => this.run.last,
        canMove: () => this.run && !this.run.solved && !this.busy && UI.cur === this && !UI.dialogs.length,
        commit: (f, t, type) => this.commit(f, t, type)
      });
      this.q('#z-hint').onclick = () => this.hint(); this.q('#z-reset').onclick = () => this.reset();
      this.q('#z-sol').onclick = () => this.solution(); this.q('#z-list').onclick = () => this.toList();
      this.q('#z-prev').onclick = () => this.step(-1); this.q('#z-next').onclick = () => this.step(1);
      Input.listeners.push((d) => { if (UI.cur === this) this.view.showCursor(d !== 'mouse' && d !== 'touch' && this.mode === 'board'); });
      Store.on('settings', (k) => { if (k === 'coords') this.view.setCoords(Store.settings.coords); if (k === 'reduceMotion') this.view.setMotion(Store.settings.reduceMotion); });
    },
    glyphs() { this.el.querySelectorAll('[data-ga]').forEach((g) => { g.innerHTML = UI.icon(g.dataset.ga); }); },
    prompts() {
      return this.mode === 'board'
        ? [['dpad', 'Move'], ['accept', 'OK'], ['back', 'Back'], ['zl', 'Prev piece'], ['zr', 'Next piece'], ['x', 'Hint'], ['y', 'Reset'], ['l', 'Prev'], ['r', 'Next'], ['select', 'Solution'], ['start', 'List']]
        : [['dpad', 'Move'], ['accept', 'OK'], ['back', 'Back to board']];
    },
    enter(p) {
      this.view.setMotion(Store.settings.reduceMotion); this.view.setCoords(Store.settings.coords);
      if (p === this.params && this.run) { this.toBoard(); return; }
      this.params = p; this.pack = p.pack; this.idx = p.idx; this.load();
    },
    get pz() { return PACKS[this.pack].puzzles[this.idx]; },
    load() {
      const pz = this.pz; this.run = new G.PuzzleRun(pz); this.busy = false; this.hintLevel = 0; this.fx.reset();
      this.view.setOrientation(this.run.player); this.view.setPosition(this.run.pos, null, false);
      this.ctl.reset(); this.ctl.setCursor(this.run.pos.ksq[this.run.player]); this.ctl.refresh();
      const rec = Store.puzzleRec(pz.id); Store.recordPuzzle(pz.id, { attempts: rec.attempts + 1, status: rec.status === 'solved' ? 'solved' : 'attempted' });
      this.toBoard(); this.renderHead(); this.setFb(`<b>Your move.</b> ${esc(pz.goal)}.<br><span class="muted">Press Hint if you get stuck.</span>`); this.renderProg();
      Sfx.play('start');
    },
    toBoard() { this.mode = 'board'; Focus.clear(); this.view.showCursor(Input.device !== 'mouse' && Input.device !== 'touch'); UI.renderPrompts(); },
    toPanel() { this.mode = 'panel'; this.view.showCursor(false); Focus.first('#z-hint'); UI.renderPrompts(); },
    action(a) {
      switch (a) {
        case 'x': this.hint(); return true; case 'y': this.reset(); return true; case 'select': this.solution(); return true;
        case 'start': this.toList(); return true; case 'l': this.step(-1); return true; case 'r': this.step(1); return true; default: break;
      }
      if (this.mode === 'board') {
        const r = this.ctl.action(a);
        if (r === 'edge') { if (a === 'right') this.toPanel(); return true; }
        if (r) return true;
        if (a === 'back') { this.toList(); return true; }
        return true;
      }
      if (a === 'back') { this.toBoard(); return true; }
      if (a === 'left' && !Focus.move('left')) { this.toBoard(); return true; }
      return false;
    },
    toList() { UI.stack = [{ name: 'menu' }]; UI.show('puzzles', { pack: this.pack, focus: this.idx }); Sfx.play('back'); },
    step(d) {
      let p = this.pack, i = this.idx + d;
      if (i < 0) { if (p === 0) { Sfx.play('error'); return UI.toast('This is the first puzzle'); } p--; i = PACKS[p].puzzles.length - 1; }
      else if (i >= PACKS[p].puzzles.length) { if (p === PACKS.length - 1) { Sfx.play('error'); return UI.toast('That was the last puzzle — well done!', 'good'); } p++; i = 0; }
      this.pack = p; this.idx = i; this.params = { pack: p, idx: i }; this.load();
    },

    /* ---------- playing ---------- */
    commit(from, to, type) {
      const run = this.run, res = run.attempt(from, to, type);
      if (res.result === 'wrong') {
        Sfx.play('wrong'); this.view.pulse(to, 'bad'); this.ctl.refresh();
        this.setFb(`<b style="color:var(--bad)">Not quite.</b> That is not the move — try again.<br><span class="muted">Mistakes: ${run.wrong}</span>`); UI.toast('Not quite — try again', 'bad', 1400); this.renderProg(); return;
      }
      this.clearHints(); this.animatePlayer(res); // run.pos now holds only the player's move; the reply is applied later
    },
    animatePlayer(res) {
      const run = this.run; this.busy = true;
      // run.pos currently = after player's move; the view still shows the old position, so animate the move itself.
      this.view.setPosition(run.pos, res.move, true); this.ctl.refresh();
      const ms = this.fx.play(res.move, run.pos, 'you');
      if (res.result === 'solved') { this.busy = false; setTimeout(() => this.solved(res), Math.min(2300, Math.max(450, ms))); return; }
      this.setFb(`<b>Good move!</b> <span class="san">${esc(res.san)}</span><br><span class="muted">The opponent responds…</span>`);
      setTimeout(() => {
        const r = run.playReply(); if (r) { this.view.setPosition(run.pos, r.reply, true); this.ctl.refresh(); this.fx.play(r.reply, run.pos, 'opp'); }
        this.busy = false; this.setFb(`<b>Your move.</b> Keep going — find the best continuation.`);
      }, 750);
    },
    solved(res) {
      const run = this.run, pz = this.pz, prev = Store.puzzleRec(pz.id);
      Store.recordPuzzle(pz.id, { status: 'solved', stars: Math.max(prev.stars || 0, run.stars) });
      this.ctl.refresh(); Sfx.play('solved'); UI.confetti(); this.renderProg();
      this.setFb(`<b style="color:var(--good)">Solved!</b> ${starsHtml(run.stars)}<br>${esc(pz.why)}<br><span class="san">${esc(run.solutionSAN())}</span>`);
      const last = this.pack === PACKS.length - 1 && this.idx === PACKS[this.pack].puzzles.length - 1;
      UI.dialog({
        title: res.status && res.status.reason === 'stalemate' ? 'Draw Saved!' : 'Puzzle Solved!', cls: 'result win',
        html: `<div style="font-size:2.2em;margin-bottom:.3em">${starsHtml(run.stars)}</div>${esc(pz.why)}`, cancel: 'view',
        buttons: [last ? { id: 'list', label: 'Back to Puzzle List', primary: true } : { id: 'next', label: 'Next Puzzle', primary: true }, { id: 'again', label: 'Play Again' }, { id: 'view', label: 'Stay on Board' }, { id: 'list', label: 'Puzzle List' }]
      }).then((id) => { if (id === 'next') this.step(1); else if (id === 'again') this.reset(); else if (id === 'list') this.toList(); });
    },
    clearHints() { this.ctl.extra = {}; },
    hint() {
      const run = this.run; if (run.solved || this.busy) return Sfx.play('error');
      this.hintLevel = Math.min(3, this.hintLevel + 1); run.hints = Math.max(run.hints, this.hintLevel); Sfx.play('hint');
      const t = run.hintTarget();
      if (this.hintLevel === 1) this.setFb(`<b>Hint 1/3</b><br>${esc(this.pz.hint)}`);
      else if (this.hintLevel === 2) { this.ctl.extra = { marks: [t.from] }; this.ctl.refresh(); this.setFb(`<b>Hint 2/3</b><br>${esc(this.pz.hint)}<br><span class="muted">The highlighted piece makes the key move.</span>`); this.ctl.setCursor(t.from); }
      else { this.ctl.extra = { hint: t }; this.ctl.refresh(); this.setFb(`<b>Hint 3/3</b><br>The arrow shows the move. (This costs stars.)`); }
      this.renderProg();
    },
    reset() {
      const run = this.run; if (this.busy) return; run.reset(); this.fx.reset(); this.view.setPosition(run.pos, null, false); this.hintLevel = 0;
      this.ctl.reset(); this.ctl.setCursor(run.pos.ksq[run.player]); this.ctl.refresh(); Sfx.play('back');
      this.setFb(`<b>Puzzle reset.</b> ${esc(this.pz.goal)}.`);
    },
    async solution() {
      const run = this.run; if (this.busy || run.solved) return;
      if (!(await UI.confirm('Show the solution?', 'You will not earn stars for this puzzle this time.', 'Show Solution'))) return;
      run.reset(); this.fx.reset(); run.revealed = true; this.view.setPosition(run.pos, null, false); this.ctl.reset(); this.busy = true;
      const rec = Store.puzzleRec(this.pz.id); Store.recordPuzzle(this.pz.id, { status: rec.status === 'solved' ? 'solved' : 'attempted' });
      const seq = run.solutionMoves(); let i = 0;
      this.setFb(`<b>Solution</b><br><span class="san">${esc(run.solutionSAN())}</span><br>${esc(this.pz.why)}`);
      const next = () => {
        if (i >= seq.length) { run.solved = true; this.busy = false; this.ctl.refresh(); return; }
        const m = run.pos.moveFromUCI(seq[i++]); if (!m) { this.busy = false; return; }
        run.pos.make(m); run.last = m; this.view.setPosition(run.pos, m, true); this.ctl.refresh(); this.fx.play(m, run.pos, 'neutral');
        setTimeout(next, 1000);
      };
      setTimeout(next, 500);
    },

    /* ---------- rendering ---------- */
    setFb(html) { this.q('#z-fb').innerHTML = html; },
    renderHead() {
      const pz = this.pz, side = this.run.player;
      this.q('#z-head').innerHTML = `<div class="no">${esc(PACKS[this.pack].name)} · ${this.idx + 1}/${PACKS[this.pack].puzzles.length}</div><h3>${esc(pz.title)}</h3><span class="tag">${esc(pz.theme)}</span><br><span class="side-chip"><i class="${side ? 'b' : 'w'}"></i>${side ? 'Black' : 'White'} to move</span>`;
      this.q('#z-info').innerHTML = `<div class="who"><div class="av">${pieceSvg(6 | (side << 3))}</div><div><div class="nm">${esc(pz.goal)}</div><div class="sb">${pz.kind === 'defend' ? 'Defend!' : pz.kind === 'mate' ? 'Force mate' : 'Win material'}</div></div></div>`;
    },
    renderProg() {
      const rec = Store.puzzleRec(this.pz.id);
      this.q('#z-prog').innerHTML = `<div class="nm">Your progress</div><div>${starsHtml(rec.stars)} <span class="muted" style="margin-left:6px">best</span></div>
        <div class="sb">Mistakes <b>${this.run.wrong}</b> · Hints <b>${this.run.hints}</b><br>This attempt: ${starsHtml(this.run.revealed ? 0 : this.run.stars)}<br>Attempts: ${rec.attempts}</div>`;
    }
  };

  UI.register('puzzles', ListScreen); UI.register('puzzle', PuzzleScreen);
})(typeof self !== 'undefined' ? self : this);
