/* ==========================================================================
   board.js — BoardView: renders the board, pieces (original vector artwork),
   highlights, controller cursor, hint arrows and slide/capture animations.
   Pure view: it knows nothing about game rules except the 0x88 square numbers
   and piece codes from rules.js. Porting note: this is the layer to replace
   with engine sprites/meshes; the public methods are the contract.
   ========================================================================== */
(function (root) {
  'use strict';
  const RR = root.ChessRules || (typeof require === 'function' ? require('./rules.js') : null);
  const NAMES = ['', 'P', 'N', 'B', 'R', 'Q', 'K'];

  /* Hand-drawn piece shapes on a 45x45 grid. Colours come from CSS vars --pf / --ps. */
  const SPRITE = `
<svg width="0" height="0" style="position:absolute" aria-hidden="true">
  <defs>
    <linearGradient id="gW" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fffef8"/><stop offset="1" stop-color="#d9c9a3"/></linearGradient>
    <linearGradient id="gB" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5a5f70"/><stop offset="1" stop-color="#15171e"/></linearGradient>
    <symbol id="s-P" viewBox="0 0 45 45"><g class="pc"><circle cx="22.5" cy="12.5" r="5.8"/><path d="M17.2 36 C17.2 29 18.8 25 22.5 20.5 C26.2 25 27.8 29 27.8 36 Z"/><path d="M13 39.5 C13 36.5 16 35 22.5 35 C29 35 32 36.5 32 39.5 Z"/></g></symbol>
    <symbol id="s-R" viewBox="0 0 45 45"><g class="pc"><path d="M12 9.5 H16.5 V13 H19.8 V9.5 H25.2 V13 H28.5 V9.5 H33 V20 H12 Z"/><path d="M15 20 H30 L31 33 H14 Z"/><path d="M11 39.5 V35.5 C11 34 12.5 33 14 33 H31 C32.5 33 34 34 34 35.5 V39.5 Z"/></g></symbol>
    <symbol id="s-B" viewBox="0 0 45 45"><g class="pc"><circle cx="22.5" cy="8" r="2.8"/><path d="M22.5 10.5 C28.5 15 30.5 20 28.5 24.5 C27.5 27 25.8 28.5 25.3 31 H19.7 C19.2 28.5 17.5 27 16.5 24.5 C14.5 20 16.5 15 22.5 10.5 Z"/><path d="M15 31 H30 V34.2 H15 Z"/><path d="M12 39.5 C12 36.5 15 35 22.5 35 C30 35 33 36.5 33 39.5 Z"/><path class="ln" d="M20 17 L25 22.5"/></g></symbol>
    <symbol id="s-N" viewBox="0 0 45 45"><g class="pc"><path d="M14.5 37 C15 31 17.2 27 20.8 23.6 C18.8 23.8 16.2 25.4 14.2 28 C12.8 27 11.4 26.4 10.4 25.4 C12 21 16 15 20 12.6 L19.6 8 L23.6 10.8 C24.6 10.5 25.6 10.5 26.6 10.8 C32.6 13.4 35.6 20 34.6 28 L33.6 37 Z"/><path d="M12 39.5 C12 37 14 35.8 22.5 35.8 C31 35.8 35 37 35 39.5 Z"/><circle class="dot" cx="25" cy="16.6" r="1.25"/><path class="ln" d="M13.2 25.6 L16.6 24.2"/></g></symbol>
    <symbol id="s-Q" viewBox="0 0 45 45"><g class="pc"><circle cx="9.5" cy="12" r="2.3"/><circle cx="16" cy="8.6" r="2.3"/><circle cx="22.5" cy="7.6" r="2.3"/><circle cx="29" cy="8.6" r="2.3"/><circle cx="35.5" cy="12" r="2.3"/><path d="M9.5 14.5 L14.5 29.5 H30.5 L35.5 14.5 L29.4 24 L28.6 11.6 L22.5 23.5 L16.4 11.6 L15.6 24 Z"/><path d="M14 29.5 H31 L32.4 34.4 H12.6 Z"/><path d="M11 39.5 C11 36.5 14 35.4 22.5 35.4 C31 35.4 34 36.5 34 39.5 Z"/></g></symbol>
    <symbol id="s-K" viewBox="0 0 45 45"><g class="pc"><path d="M20.8 3.6 H24.2 V6.6 H27.2 V10 H24.2 V12.8 H20.8 V10 H17.8 V6.6 H20.8 Z"/><path d="M11.6 22.5 C11.6 16.5 16.6 13.2 22.5 13.2 C28.4 13.2 33.4 16.5 33.4 22.5 C33.4 25.5 31.4 27.4 29.8 28.8 V31 H15.2 V28.8 C13.6 27.4 11.6 25.5 11.6 22.5 Z"/><path d="M13.4 31 H31.6 V34.4 H13.4 Z"/><path d="M11 39.5 C11 36.5 14 35.4 22.5 35.4 C31 35.4 34 36.5 34 39.5 Z"/><path class="ln" d="M22.5 14 V22"/></g></symbol>
  </defs>
</svg>`;

  class BoardView {
    constructor(host, opts) {
      this.host = host; this.opts = Object.assign({ coords: true }, opts || {});
      this.flipped = false; this.pieces = new Map(); this.cursorSq = null; this.cb = null;
      this.reduceMotion = false; this.sqSet = new Map();
      host.innerHTML = `<div class="board"><div class="sq-layer"></div><div class="hl-layer"></div>
        <svg class="arrow-layer" viewBox="0 0 8 8" preserveAspectRatio="none"></svg>
        <div class="piece-layer"></div><div class="cursor" hidden></div><div class="coord-layer"></div></div>`;
      this.el = host.firstChild;
      this.sqLayer = this.el.querySelector('.sq-layer'); this.hlLayer = this.el.querySelector('.hl-layer');
      this.arrowLayer = this.el.querySelector('.arrow-layer'); this.pcLayer = this.el.querySelector('.piece-layer');
      this.cursorEl = this.el.querySelector('.cursor'); this.coordLayer = this.el.querySelector('.coord-layer');
      for (let i = 0; i < 64; i++) {
        const d = document.createElement('div'); d.className = 'sq ' + (((i >> 3) + (i & 7)) & 1 ? 'dk' : 'lt');
        d.style.setProperty('--c', i & 7); d.style.setProperty('--r', i >> 3); this.sqLayer.appendChild(d);
      }
      this.el.addEventListener('pointerdown', (e) => {
        if (e.button > 0) return;
        const rect = this.el.getBoundingClientRect(), c = Math.floor(((e.clientX - rect.left) / rect.width) * 8), r = Math.floor(((e.clientY - rect.top) / rect.height) * 8);
        if (c < 0 || c > 7 || r < 0 || r > 7) return;
        const sq = this.fromView(c, r);
        if (this.cb) this.cb(sq, e);
      });
      this.drawCoords();
    }
    onSquare(fn) { this.cb = fn; }

    /* ---- coordinate helpers (0x88 <-> view col/row) ---- */
    toView(sq) { const f = sq & 15, r = sq >> 4; return this.flipped ? { c: 7 - f, r: 7 - r } : { c: f, r }; }
    fromView(c, r) { return this.flipped ? (7 - r) * 16 + (7 - c) : r * 16 + c; }
    place(el, sq) { const v = this.toView(sq); el.style.setProperty('--c', v.c); el.style.setProperty('--r', v.r); }

    setOrientation(color) { // 0 white at bottom, 1 black at bottom
      const f = color === 1; if (f === this.flipped) return;
      this.flipped = f; this.el.classList.add('no-anim');
      this.pieces.forEach((p, sq) => this.place(p.el, sq)); this.drawCoords();
      if (this.cursorSq != null) this.place(this.cursorEl, this.cursorSq);
      this._lastHL && this.setHighlights(this._lastHL);
      void this.el.offsetWidth; this.el.classList.remove('no-anim');
    }
    setCoords(on) { this.opts.coords = on; this.drawCoords(); }
    setMotion(reduce) { this.reduceMotion = reduce; this.el.classList.toggle('reduce', reduce); }
    drawCoords() {
      this.coordLayer.innerHTML = '';
      if (!this.opts.coords) return;
      for (let i = 0; i < 8; i++) {
        const f = document.createElement('span'); f.className = 'coord file'; f.textContent = 'abcdefgh'[this.flipped ? 7 - i : i];
        f.classList.add(((i + 7) & 1) ? 'onD' : 'onL'); f.style.setProperty('--c', i); this.coordLayer.appendChild(f);
        const r = document.createElement('span'); r.className = 'coord rank'; r.textContent = this.flipped ? i + 1 : 8 - i;
        r.classList.add((i & 1) ? 'onD' : 'onL'); r.style.setProperty('--r', i); this.coordLayer.appendChild(r);
      }
    }

    /* ---- pieces ---- */
    makePiece(code, sq) {
      const el = document.createElement('div'), color = code >> 3 ? 'b' : 'w';
      el.className = 'pc-el ' + color; el.dataset.code = code;
      el.innerHTML = `<svg viewBox="0 0 45 45"><use href="#s-${NAMES[code & 7]}"/></svg>`;
      this.place(el, sq); this.pcLayer.appendChild(el); return { el, code };
    }
    rebuild(pos) {
      this.pcLayer.innerHTML = ''; this.pieces.clear();
      for (let s = 0; s < 128; s++) if (!(s & 0x88) && pos.b[s]) this.pieces.set(s, this.makePiece(pos.b[s], s));
    }
    inSync(pos) {
      for (let s = 0; s < 128; s++) {
        if (s & 0x88) continue; const p = this.pieces.get(s);
        if ((p ? p.code : 0) !== pos.b[s]) return false;
      }
      return true;
    }
    /** Update the pieces to `pos`. If `move` is given (and animate), it is animated incrementally. */
    setPosition(pos, move, animate) {
      if (move && animate !== false) {
        const mover = this.pieces.get(move.from);
        if (mover) {
          const capSq = move.flag === RR.FLAG.EP ? move.to + ((move.piece >> 3) === 0 ? 16 : -16) : move.to;
          const victim = move.cap ? this.pieces.get(capSq) : null;
          if (victim) {
            this.pieces.delete(capSq);
            // knock the victim away from the attacker (direction in view space) and spin it
            const a = this.toView(move.from), v = this.toView(capSq); let dx = v.c - a.c, dy = v.r - a.r; const n = Math.hypot(dx, dy) || 1; dx /= n; dy /= n;
            if (!dx && !dy) dy = -1;
            victim.el.style.setProperty('--kx', (dx * (1.5 + Math.random() * 0.8)).toFixed(2)); victim.el.style.setProperty('--ky', (dy * (1.5 + Math.random() * 0.8) - 0.5).toFixed(2));
            victim.el.style.setProperty('--rot', ((Math.random() < 0.5 ? -1 : 1) * (150 + Math.random() * 280)).toFixed(0) + 'deg');
            victim.el.classList.add('captured');
            setTimeout(() => victim.el.remove(), this.reduceMotion ? 0 : 760);
          }
          this.pieces.delete(move.from); mover.el.classList.add('moving'); this.place(mover.el, move.to);
          setTimeout(() => mover.el.classList.remove('moving'), 260);
          if (move.promo) { mover.code = move.promo; mover.el.dataset.code = move.promo; mover.el.querySelector('use').setAttribute('href', '#s-' + NAMES[move.promo & 7]); mover.el.classList.add('promoted'); setTimeout(() => mover.el.classList.remove('promoted'), 600); }
          this.pieces.set(move.to, mover);
          if (move.flag === RR.FLAG.CASTLE_K || move.flag === RR.FLAG.CASTLE_Q) {
            const rf = move.flag === RR.FLAG.CASTLE_K ? move.to + 1 : move.to - 2, rt = move.flag === RR.FLAG.CASTLE_K ? move.to - 1 : move.to + 1;
            const rook = this.pieces.get(rf);
            if (rook) { this.pieces.delete(rf); this.place(rook.el, rt); this.pieces.set(rt, rook); }
          }
        }
        if (this.inSync(pos)) return;
      }
      this.el.classList.add('no-anim'); this.rebuild(pos); void this.el.offsetWidth; this.el.classList.remove('no-anim');
    }

    /* ---- highlights: {selected, targets:[{sq,cap}], last:{from,to}, check, hint:{from,to}, marks:[sq]} ---- */
    setHighlights(h) {
      this._lastHL = h; this.hlLayer.innerHTML = '';
      const add = (cls, sq) => { const d = document.createElement('div'); d.className = 'hl ' + cls; this.place(d, sq); this.hlLayer.appendChild(d); };
      if (!h) { this.arrowLayer.innerHTML = ''; return; }
      if (h.last) { add('last', h.last.from); add('last', h.last.to); }
      if (h.check != null) add('check', h.check);
      if (h.selected != null) add('selected', h.selected);
      (h.marks || []).forEach((s) => add('mark', s));
      (h.targets || []).forEach((t) => add(t.cap ? 'target cap' : 'target', t.sq));
      if (h.hint) { add('hint', h.hint.from); add('hint', h.hint.to); }
      this.drawArrow(h.hint);
      // piece-level cues: the selected piece lifts, a checked king glows
      this.pieces.forEach((p, sq) => { p.el.classList.toggle('lift', h.selected === sq); p.el.classList.toggle('incheck', h.check === sq); });
    }
    pieceEl(sq) { const p = this.pieces.get(sq); return p ? p.el : null; }
    drawArrow(a) {
      this.arrowLayer.innerHTML = '';
      if (!a) return;
      const f = this.toView(a.from), t = this.toView(a.to), x1 = f.c + .5, y1 = f.r + .5, x2 = t.c + .5, y2 = t.r + .5;
      const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy) || 1, ux = dx / len, uy = dy / len, hx = x2 - ux * .32, hy = y2 - uy * .32;
      this.arrowLayer.innerHTML = `<line x1="${x1}" y1="${y1}" x2="${hx}" y2="${hy}" class="arrow-line"/><polygon class="arrow-head" points="${x2},${y2} ${hx - uy * .22},${hy + ux * .22} ${hx + uy * .22},${hy - ux * .22}"/>`;
    }

    /* ---- controller cursor ---- */
    setCursor(sq, quiet) { this.cursorSq = sq; this.cursorEl.hidden = sq == null; if (sq != null) this.place(this.cursorEl, sq); }
    showCursor(on) { this.cursorEl.classList.toggle('off', !on); }
    /** Move the cursor in VIEW directions (up = towards the top of the screen). Returns null at an edge. */
    stepCursor(sq, dir) {
      const v = this.toView(sq); let c = v.c, r = v.r;
      if (dir === 'left') c--; else if (dir === 'right') c++; else if (dir === 'up') r--; else if (dir === 'down') r++;
      if (c < 0 || c > 7 || r < 0 || r > 7) return null;
      return this.fromView(c, r);
    }
    pulse(sq, cls) {
      const d = document.createElement('div'); d.className = 'hl ' + (cls || 'pulse'); this.place(d, sq); this.hlLayer.appendChild(d);
      setTimeout(() => d.remove(), 900);
    }
  }

  const api = { BoardView, SPRITE };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.ChessBoard = api;
})(typeof self !== 'undefined' ? self : this);
