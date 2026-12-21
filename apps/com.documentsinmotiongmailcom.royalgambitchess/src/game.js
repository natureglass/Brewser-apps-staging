/* ==========================================================================
   game.js — Session logic (no DOM): BotGame (human vs. offline AI) and
   PuzzleRun (one puzzle attempt). The UI layer drives these and renders them.
   ========================================================================== */
(function (root) {
  'use strict';
  const RR = root.ChessRules || (typeof require === 'function' ? require('./rules.js') : null);
  const AI = root.ChessAI || (typeof require === 'function' ? require('./ai.js') : null);
  const { Position, WHITE, BLACK, moveUCI } = RR;
  const VALUES = [0, 1, 3, 3, 5, 9, 0];

  /* ---------- helpers shared by both sessions ---------- */
  function material(pos) {
    const m = [0, 0], counts = [[0, 0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0, 0]];
    for (let s = 0; s < 128; s++) { if (s & 0x88) continue; const p = pos.b[s]; if (p) { counts[p >> 3][p & 7]++; m[p >> 3] += VALUES[p & 7]; } }
    return { total: m, counts };
  }
  /** Pieces each side has captured, as arrays of piece types (1..5), sorted high to low. */
  function captured(pos) {
    const { counts } = material(pos), init = [0, 8, 2, 2, 2, 1];
    const out = { byWhite: [], byBlack: [] };       // byWhite = black pieces that white took
    for (let c = 0; c < 2; c++) {
      let promos = 0;
      for (let t = 2; t <= 5; t++) promos += Math.max(0, counts[c][t] - init[t]);
      for (let t = 1; t <= 5; t++) {
        let n = Math.max(0, init[t] - counts[c][t]);
        if (t === 1) n = Math.max(0, 8 - counts[c][1] - promos);
        for (let i = 0; i < n; i++) (c === BLACK ? out.byWhite : out.byBlack).push(t);
      }
    }
    out.byWhite.sort((a, b) => b - a); out.byBlack.sort((a, b) => b - a);
    return out;
  }
  function describeMove(pos, move) { // call BEFORE making the move
    return { san: pos.toSAN(move), capture: !!move.cap, castle: move.flag === RR.FLAG.CASTLE_K || move.flag === RR.FLAG.CASTLE_Q, promo: !!move.promo };
  }

  /* ======================= Human vs. bot ======================= */
  class BotGame {
    constructor(cfg) {
      this.level = cfg.level; this.playerColor = cfg.playerColor; this.undoAllowed = cfg.undoAllowed !== false;
      this.startFen = cfg.startFen || RR.START_FEN; this.pos = Position.fromFEN(this.startFen);
      this.moves = []; this.sans = []; this.played = []; this.reqId = 0; this.thinking = false; this.worker = null; this.resigned = false;
      (cfg.moves || []).forEach((u) => { const m = this.pos.moveFromUCI(u); if (m) this._apply(m); });
    }
    _apply(m) {
      const info = describeMove(this.pos, m);
      this.pos.make(m); this.played.push(m); this.moves.push(moveUCI(m)); this.sans.push(info.san);
      info.check = this.pos.inCheck(); info.status = this.pos.status(); return info;
    }
    get playerToMove() { return this.pos.turn === this.playerColor && !this.over; }
    get status() { if (this.resigned) return { over: true, reason: 'resigned', result: this.playerColor === WHITE ? '0-1' : '1-0', winner: this.playerColor ^ 1 }; return this.pos.status(); }
    get over() { return this.status.over; }
    playerMove(m) { return this._apply(m); }

    /* ---- bot search in a Web Worker (falls back to the main thread) ---- */
    _worker() {
      if (this.worker !== null) return this.worker;
      try {
        const get = (id) => document.getElementById(id).textContent;
        const src = get('mod-rules') + '\n' + get('mod-ai') + '\nself.onmessage=function(e){var d=e.data,r;try{r=ChessAI.chooseMove(d)}catch(x){r={move:null,error:String(x)}}r.id=d.id;self.postMessage(r)};';
        this.worker = new Worker(URL.createObjectURL(new Blob([src], { type: 'text/javascript' })));
      } catch (e) { this.worker = false; }
      return this.worker;
    }
    think(level, cb, minMs) { // cb(result). level may be 'hint'.
      const id = ++this.reqId, t0 = Date.now(), req = { id, startFen: this.startFen, moves: this.moves.slice(), level };
      this.thinking = true;
      const done = (r) => {
        if (id !== this.reqId) return;           // cancelled / stale
        const wait = Math.max(0, (minMs || 0) - (Date.now() - t0));
        setTimeout(() => { if (id !== this.reqId) return; this.thinking = false; cb(r); }, wait);
      };
      const w = this._worker();
      if (w) { w.onmessage = (e) => done(e.data); w.onerror = () => { this.worker = false; setTimeout(() => done(AI.chooseMove(req)), 20); }; w.postMessage(req); }
      else setTimeout(() => done(AI.chooseMove(req)), 30);
    }
    cancel() { this.reqId++; this.thinking = false; if (this.worker) { try { this.worker.terminate(); } catch (e) { /* ignore */ } this.worker = null; } }
    botMove(cb) {
      this.think(this.level, (r) => {
        const m = r && r.move ? this.pos.moveFromUCI(r.move) : null;
        if (!m) { cb(null); return; }
        cb(this._apply(m), m);
      }, 650);
    }
    /** Undo back to the player's previous turn. Returns plies removed. */
    undo() {
      this.cancel(); let n = 0;
      if (!this.played.length) return 0;
      do { this.pos.unmake(); this.played.pop(); this.moves.pop(); this.sans.pop(); n++; }
      while (this.played.length && this.pos.turn !== this.playerColor);
      return n;
    }
    resign() { this.resigned = true; }
    snapshot() { return { startFen: this.startFen, moves: this.moves.slice(), level: this.level, playerColor: this.playerColor, undoAllowed: this.undoAllowed }; }
    get lastMove() { return this.played.length ? this.played[this.played.length - 1] : null; }
  }

  /* ======================= Puzzle attempt ======================= */
  class PuzzleRun {
    constructor(puzzle) { this.pz = puzzle; this.reset(); this.hints = 0; this.wrong = 0; }
    reset() {
      this.pos = Position.fromFEN(this.pz.fen); this.player = this.pos.turn; this.step = 0; this.onScript = true;
      this.playerMoves = 0; this.solved = false; this.revealed = false; this.last = null;
    }
    get stars() { return this.revealed ? 0 : Math.max(1, 3 - Math.min(2, this.wrong + this.hints)); }
    get expected() { return this.onScript ? this.pz.solution[this.step] : null; }
    /** Try the player's move. Returns {result:'wrong'|'ok'|'solved', move, reply, san, replySan}. */
    attempt(from, to, promoType) {
      const m = this.pos.findMove(from, to, promoType); if (!m) return { result: 'wrong' };
      const uci = moveUCI(m), pz = this.pz;
      let ok = uci === this.expected, scripted = ok;
      if (!ok && pz.kind === 'mate' && pz.n - this.playerMoves <= 2) ok = AI.findMateIn(this.pos.toFEN(), pz.n - this.playerMoves).includes(uci); // alt. mates: only checked when cheap
      if (!ok && pz.kind === 'defend' && this.step === 0) ok = (pz.accept || []).includes(uci);
      if (!ok) { this.wrong++; return { result: 'wrong', move: m }; }
      const san = this.pos.toSAN(m); this.pos.make(m); this.playerMoves++; this.last = m;
      const st = this.pos.status(); let done = false;
      if (pz.kind === 'defend') done = true;
      else if (st.over) done = st.reason === 'checkmate';
      else if (scripted && this.step >= pz.solution.length - 1) done = true;
      if (!scripted) this.onScript = false;
      if (done) { this.solved = true; return { result: 'solved', move: m, san, status: st }; }
      // opponent reply is decided now but applied later via playReply() so the UI can animate both moves
      this.pendingScripted = scripted;
      this.pendingReply = scripted ? pz.solution[this.step + 1] : AI.defenderReply(this.pos.toFEN(), pz.n - this.playerMoves);
      return { result: 'ok', move: m, san, replyU: this.pendingReply || null };
    }
    playReply() {
      const u = this.pendingReply; this.pendingReply = null;
      const reply = u ? this.pos.moveFromUCI(u) : null; if (!reply) return null;
      const san = this.pos.toSAN(reply); this.pos.make(reply); this.last = reply;
      if (this.pendingScripted) this.step += 2;
      return { reply, san };
    }
    /** Remaining scripted moves from a fresh start (used by "Show Solution"). */
    solutionMoves() { return this.pz.solution.slice(); }
    solutionSAN() {
      const p = Position.fromFEN(this.pz.fen), out = [];
      for (const u of this.pz.solution) { const m = p.moveFromUCI(u); if (!m) break; const n = p.turn === WHITE ? p.full + '.' : (out.length ? '' : p.full + '...'); out.push((n ? n + ' ' : '') + p.toSAN(m)); p.make(m); }
      return out.join(' ');
    }
    /** Which square/arrow to reveal at each hint level (1: text, 2: piece, 3: move). */
    hintTarget() { const u = this.pz.solution[this.onScript ? this.step : 0] || this.pz.solution[0]; return { from: RR.nameSq(u.slice(0, 2)), to: RR.nameSq(u.slice(2, 4)) }; }
  }

  const api = { BotGame, PuzzleRun, captured, material, VALUES };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.ChessGame = api;
})(typeof self !== 'undefined' ? self : this);
