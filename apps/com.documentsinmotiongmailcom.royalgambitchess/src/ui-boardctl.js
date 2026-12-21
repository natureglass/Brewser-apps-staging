/* ==========================================================================
   ui-boardctl.js — BoardCtl: turns abstract input actions (and pointer taps)
   into piece selection / cursor movement / move attempts on a BoardView.
   Shared by the game screen and the puzzle screen.
   ========================================================================== */
(function (root) {
  'use strict';
  const UI = root.ChessUI, Sfx = root.ChessSfx, Store = root.ChessStore, RR = root.ChessRules;
  const PROMO = [[5, 'Queen'], [4, 'Rook'], [3, 'Bishop'], [2, 'Knight']];

  function askPromotion(color) {
    return UI.dialog({
      title: 'Promote Pawn', text: 'Choose a piece for your pawn.', row: true, cancel: 'x', focus: '5',
      buttons: PROMO.map(([t, n]) => ({ id: String(t), html: `<span class="promo-piece">${UI.pieceSvg(t | (color << 3))}</span><span>${n}</span>` }))
    }).then((id) => (id === 'x' ? 0 : +id));
  }

  class BoardCtl {
    /** hooks: getPos(), lastMove(), canMove(), commit(from,to,promoType), color() = side the human plays */
    constructor(view, hooks) {
      this.view = view; this.hooks = hooks; this.sel = null; this.targets = []; this.cursor = null; this.extra = {}; this.busy = false;
      view.onSquare((sq) => { this.setCursor(sq); this.pick(sq); });
    }
    setCursor(sq, quiet) { this.cursor = sq; this.view.setCursor(sq); }
    refresh() {
      const pos = this.hooks.getPos(), last = this.hooks.lastMove(), s = Store.settings;
      this.view.setHighlights(Object.assign({
        selected: this.sel, targets: s.legal ? this.targets : [], last: s.lastMove && last ? { from: last.from, to: last.to } : null,
        check: pos.inCheck() ? pos.ksq[pos.turn] : null
      }, this.extra));
    }
    reset() { this.sel = null; this.targets = []; this.extra = {}; this.refresh(); }
    clearSel() { this.sel = null; this.targets = []; this.refresh(); }

    async pick(sq) {
      if (this.busy || !this.hooks.canMove()) return;
      const pos = this.hooks.getPos(), piece = pos.b[sq];
      if (this.sel != null && this.sel !== sq) {
        const from = this.sel, cands = pos.legalMovesFrom(from).filter((m) => m.to === sq);
        if (cands.length) {
          let type = 0;
          if (cands[0].promo) { this.busy = true; type = await askPromotion(pos.turn); this.busy = false; if (!type) return; }
          this.sel = null; this.targets = []; this.extra = {}; this.refresh();
          this.hooks.commit(from, sq, type); return;
        }
      }
      if (piece && (piece >> 3) === pos.turn) {
        if (sq === this.sel) { this.clearSel(); Sfx.play('deselect'); return; }
        const ms = pos.legalMovesFrom(sq);
        if (ms.length) {
          const seen = {}; this.sel = sq; this.targets = [];
          ms.forEach((m) => { if (!seen[m.to]) { seen[m.to] = 1; this.targets.push({ sq: m.to, cap: !!m.cap }); } });
          this.extra = {}; Sfx.play('select'); this.refresh();
        } else { Sfx.play('error'); this.view.pulse(sq, 'bad'); }
        return;
      }
      if (this.sel != null) { this.clearSel(); Sfx.play('deselect'); }
    }

    /** Returns true if handled, 'edge' if a direction ran off the board, false otherwise. */
    action(a) {
      if (a === 'up' || a === 'down' || a === 'left' || a === 'right') {
        const next = this.view.stepCursor(this.cursor, a);
        if (next == null) return 'edge';
        this.setCursor(next); Sfx.play('cursor'); return true;
      }
      if (a === 'accept') { this.pick(this.cursor); return true; }
      if (a === 'back') { if (this.sel != null) { this.clearSel(); Sfx.play('deselect'); return true; } return false; }
      if (a === 'zl' || a === 'zr') { this.cycle(a === 'zr' ? 1 : -1); return true; }
      return false;
    }
    /** ZL / ZR: jump the cursor between your pieces that can move. */
    cycle(dir) {
      if (!this.hooks.canMove()) return;
      const pos = this.hooks.getPos(), set = {};
      pos.legalMoves().forEach((m) => { set[m.from] = 1; });
      const order = Object.keys(set).map(Number).map((s) => ({ s, v: this.view.toView(s) })).sort((a, b) => a.v.r - b.v.r || a.v.c - b.v.c).map((x) => x.s);
      if (!order.length) return;
      const cv = this.view.toView(this.cursor), key = (v) => v.r * 8 + v.c;
      let idx;
      if (dir > 0) { idx = order.findIndex((s) => key(this.view.toView(s)) > key(cv)); if (idx < 0) idx = 0; }
      else { idx = -1; order.forEach((s, i) => { if (key(this.view.toView(s)) < key(cv)) idx = i; }); if (idx < 0) idx = order.length - 1; }
      this.setCursor(order[idx]); Sfx.play('cursor');
    }
  }
  root.ChessBoardCtl = { BoardCtl, askPromotion };
})(typeof self !== 'undefined' ? self : this);
