/* ==========================================================================
   rules.js — FIDE chess rules core (no DOM, no audio, no I/O)
   --------------------------------------------------------------------------
   Board: 0x88 mailbox. sq = rank*16 + file, rank 0 = chess rank 8 (a8 = 0).
   Pieces: white 1..6 (P N B R Q K), black 9..14 (type | 8).
   Exposes global `ChessRules` (browser, worker) or module.exports (Node).
   ========================================================================== */
(function (root) {
  'use strict';

  const WHITE = 0, BLACK = 1;
  const P = 1, N = 2, B = 3, R = 4, Q = 5, K = 6;
  const FLAG = { NONE: 0, DOUBLE: 1, EP: 2, CASTLE_K: 3, CASTLE_Q: 4 };
  const FILES = 'abcdefgh';
  const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

  const KNIGHT_D = [-33, -31, -18, -14, 14, 18, 31, 33];
  const KING_D = [-17, -16, -15, -1, 1, 15, 16, 17];
  const BISHOP_D = [-17, -15, 15, 17];
  const ROOK_D = [-16, -1, 1, 16];

  // Castling rights bitmask: 1 = White O-O, 2 = White O-O-O, 4 = Black O-O, 8 = Black O-O-O
  const CASTLE_MASK = new Uint8Array(128).fill(15);
  CASTLE_MASK[0x70] = 13; CASTLE_MASK[0x74] = 12; CASTLE_MASK[0x77] = 14;
  CASTLE_MASK[0x00] = 7;  CASTLE_MASK[0x04] = 3;  CASTLE_MASK[0x07] = 11;

  /* ---------- Zobrist hashing (two independent 32-bit halves) ---------- */
  let seed = 0x9E3779B9 | 0;
  function rnd() { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return seed | 0; }
  const Z = {
    p1: new Int32Array(16 * 128), p2: new Int32Array(16 * 128),
    c1: new Int32Array(16), c2: new Int32Array(16),
    e1: new Int32Array(8), e2: new Int32Array(8), s1: 0, s2: 0
  };
  for (let i = 0; i < Z.p1.length; i++) { Z.p1[i] = rnd(); Z.p2[i] = rnd(); }
  for (let i = 0; i < 16; i++) { Z.c1[i] = rnd(); Z.c2[i] = rnd(); }
  for (let i = 0; i < 8; i++) { Z.e1[i] = rnd(); Z.e2[i] = rnd(); }
  Z.s1 = rnd(); Z.s2 = rnd();

  /* ---------- Helpers ---------- */
  const sqName = (s) => FILES[s & 15] + (8 - (s >> 4));
  const nameSq = (n) => (8 - (n.charCodeAt(1) - 48)) * 16 + (n.charCodeAt(0) - 97);
  const sq64to88 = (i) => (i >> 3) * 16 + (i & 7);
  const sq88to64 = (s) => (s >> 4) * 8 + (s & 15);
  const PIECE_CHARS = '.PNBRQK';
  function pieceChar(p) { return p ? (p >> 3 ? PIECE_CHARS[p & 7].toLowerCase() : PIECE_CHARS[p & 7]) : '.'; }
  function charPiece(c) {
    const i = PIECE_CHARS.indexOf(c.toUpperCase());
    return i < 1 ? 0 : i | (c === c.toLowerCase() ? 8 : 0);
  }
  function moveUCI(m) { return sqName(m.from) + sqName(m.to) + (m.promo ? 'nbrq'[(m.promo & 7) - 2] : ''); }
  function mk(from, to, piece, cap, promo, flag) { return { from, to, piece, cap, promo, flag }; }

  /* ======================================================================
     Position
     ====================================================================== */
  class Position {
    constructor() {
      this.b = new Int8Array(128);
      this.turn = WHITE; this.castle = 0; this.ep = -1; this.epH = -1;
      this.half = 0; this.full = 1;
      this.ksq = [-1, -1];
      this.h1 = 0; this.h2 = 0;
      this.stack = []; this.hA = []; this.hB = [];
    }

    static fromFEN(fen) {
      const pos = new Position();
      const parts = String(fen).trim().split(/\s+/);
      if (parts.length < 2) throw new Error('Bad FEN');
      const rows = parts[0].split('/');
      if (rows.length !== 8) throw new Error('Bad FEN rows');
      for (let r = 0; r < 8; r++) {
        let f = 0;
        for (const ch of rows[r]) {
          if (ch >= '1' && ch <= '8') f += +ch;
          else {
            const p = charPiece(ch);
            if (!p || f > 7) throw new Error('Bad FEN piece');
            pos.b[r * 16 + f] = p;
            if ((p & 7) === K) pos.ksq[p >> 3] = r * 16 + f;
            f++;
          }
        }
        if (f !== 8) throw new Error('Bad FEN row length');
      }
      if (pos.ksq[0] < 0 || pos.ksq[1] < 0) throw new Error('FEN needs both kings');
      pos.turn = parts[1] === 'b' ? BLACK : WHITE;
      let c = 0; const cs = parts[2] || '-';
      if (cs.includes('K')) c |= 1; if (cs.includes('Q')) c |= 2;
      if (cs.includes('k')) c |= 4; if (cs.includes('q')) c |= 8;
      // Drop rights that do not match the actual board.
      if (pos.b[0x74] !== (K) || pos.b[0x77] !== R) c &= ~1;
      if (pos.b[0x74] !== (K) || pos.b[0x70] !== R) c &= ~2;
      if (pos.b[0x04] !== (K | 8) || pos.b[0x07] !== (R | 8)) c &= ~4;
      if (pos.b[0x04] !== (K | 8) || pos.b[0x00] !== (R | 8)) c &= ~8;
      pos.castle = c;
      pos.ep = parts[3] && parts[3] !== '-' ? nameSq(parts[3]) : -1;
      pos.half = parseInt(parts[4] || '0', 10) || 0;
      pos.full = parseInt(parts[5] || '1', 10) || 1;
      pos._initHash();
      return pos;
    }
    static start() { return Position.fromFEN(START_FEN); }

    _epCapturable(ep, side) {
      if (ep < 0) return false;
      const d = side === WHITE ? -16 : 16, pawn = P | (side << 3);
      const a = ep - d - 1, c = ep - d + 1;
      return (!(a & 0x88) && this.b[a] === pawn) || (!(c & 0x88) && this.b[c] === pawn);
    }
    _initHash() {
      let h1 = 0, h2 = 0;
      for (let s = 0; s < 128; s++) {
        if (s & 0x88) continue;
        const p = this.b[s];
        if (p) { h1 ^= Z.p1[p * 128 + s]; h2 ^= Z.p2[p * 128 + s]; }
      }
      h1 ^= Z.c1[this.castle]; h2 ^= Z.c2[this.castle];
      this.epH = this._epCapturable(this.ep, this.turn) ? this.ep : -1;
      if (this.epH >= 0) { h1 ^= Z.e1[this.epH & 7]; h2 ^= Z.e2[this.epH & 7]; }
      if (this.turn === BLACK) { h1 ^= Z.s1; h2 ^= Z.s2; }
      this.h1 = h1; this.h2 = h2;
      this.hA = [h1]; this.hB = [h2]; this.stack = [];
    }
    toFEN() {
      let out = '';
      for (let r = 0; r < 8; r++) {
        let e = 0;
        for (let f = 0; f < 8; f++) {
          const p = this.b[r * 16 + f];
          if (!p) e++; else { if (e) { out += e; e = 0; } out += pieceChar(p); }
        }
        if (e) out += e;
        if (r < 7) out += '/';
      }
      const cs = (this.castle & 1 ? 'K' : '') + (this.castle & 2 ? 'Q' : '') + (this.castle & 4 ? 'k' : '') + (this.castle & 8 ? 'q' : '');
      return `${out} ${this.turn ? 'b' : 'w'} ${cs || '-'} ${this.ep >= 0 ? sqName(this.ep) : '-'} ${this.half} ${this.full}`;
    }

    /* ---------- attack detection ---------- */
    attacked(sq, by) {
      const b = this.b;
      const pd = by === WHITE ? 16 : -16, pawn = P | (by << 3);
      let s = sq + pd - 1; if (!(s & 0x88) && b[s] === pawn) return true;
      s = sq + pd + 1; if (!(s & 0x88) && b[s] === pawn) return true;
      const kn = N | (by << 3), kg = K | (by << 3);
      for (let i = 0; i < 8; i++) {
        s = sq + KNIGHT_D[i]; if (!(s & 0x88) && b[s] === kn) return true;
        s = sq + KING_D[i]; if (!(s & 0x88) && b[s] === kg) return true;
      }
      const bi = B | (by << 3), ro = R | (by << 3), qu = Q | (by << 3);
      for (let i = 0; i < 4; i++) {
        let d = BISHOP_D[i]; s = sq + d;
        while (!(s & 0x88)) { const p = b[s]; if (p) { if (p === bi || p === qu) return true; break; } s += d; }
        d = ROOK_D[i]; s = sq + d;
        while (!(s & 0x88)) { const p = b[s]; if (p) { if (p === ro || p === qu) return true; break; } s += d; }
      }
      return false;
    }
    inCheck() { return this.attacked(this.ksq[this.turn], this.turn ^ 1); }

    /* ---------- pseudo-legal generation ---------- */
    gen(capsOnly) {
      const moves = [], b = this.b, us = this.turn, them = us ^ 1;
      const dir = us === WHITE ? -16 : 16, startR = us === WHITE ? 6 : 1, promoR = us === WHITE ? 0 : 7;
      for (let r = 0; r < 8; r++) {
        for (let f = 0; f < 8; f++) {
          const s = r * 16 + f, p = b[s];
          if (!p || (p >> 3) !== us) continue;
          const t = p & 7;
          if (t === P) {
            const one = s + dir;
            if (!b[one]) {
              if ((one >> 4) === promoR) { for (let pr = Q; pr >= N; pr--) moves.push(mk(s, one, p, 0, pr | (us << 3), 0)); }
              else if (!capsOnly) {
                moves.push(mk(s, one, p, 0, 0, 0));
                if (r === startR && !b[one + dir]) moves.push(mk(s, one + dir, p, 0, 0, FLAG.DOUBLE));
              }
            }
            for (let dc = -1; dc <= 1; dc += 2) {
              const to = s + dir + dc;
              if (to & 0x88) continue;
              const q = b[to];
              if (q && (q >> 3) === them) {
                if ((to >> 4) === promoR) { for (let pr = Q; pr >= N; pr--) moves.push(mk(s, to, p, q, pr | (us << 3), 0)); }
                else moves.push(mk(s, to, p, q, 0, 0));
              } else if (!q && to === this.ep) moves.push(mk(s, to, p, P | (them << 3), 0, FLAG.EP));
            }
          } else if (t === N || t === K) {
            const ds = t === N ? KNIGHT_D : KING_D;
            for (let i = 0; i < 8; i++) {
              const to = s + ds[i];
              if (to & 0x88) continue;
              const q = b[to];
              if (!q) { if (!capsOnly) moves.push(mk(s, to, p, 0, 0, 0)); }
              else if ((q >> 3) === them) moves.push(mk(s, to, p, q, 0, 0));
            }
          } else {
            const ds = t === B ? BISHOP_D : t === R ? ROOK_D : KING_D;
            for (let i = 0; i < ds.length; i++) {
              const d = ds[i]; let to = s + d;
              while (!(to & 0x88)) {
                const q = b[to];
                if (!q) { if (!capsOnly) moves.push(mk(s, to, p, 0, 0, 0)); }
                else { if ((q >> 3) === them) moves.push(mk(s, to, p, q, 0, 0)); break; }
                to += d;
              }
            }
          }
        }
      }
      if (!capsOnly) this._genCastles(moves, us, them);
      return moves;
    }
    _genCastles(moves, us, them) {
      const b = this.b, base = us === WHITE ? 0x70 : 0x00, k = K | (us << 3), rk = R | (us << 3);
      const ks = us === WHITE ? 1 : 4, qs = us === WHITE ? 2 : 8;
      if (!(this.castle & (ks | qs)) || b[base + 4] !== k) return;
      if (this.attacked(base + 4, them)) return;
      if ((this.castle & ks) && !b[base + 5] && !b[base + 6] && b[base + 7] === rk &&
          !this.attacked(base + 5, them) && !this.attacked(base + 6, them))
        moves.push(mk(base + 4, base + 6, k, 0, 0, FLAG.CASTLE_K));
      if ((this.castle & qs) && !b[base + 3] && !b[base + 2] && !b[base + 1] && b[base] === rk &&
          !this.attacked(base + 3, them) && !this.attacked(base + 2, them))
        moves.push(mk(base + 4, base + 2, k, 0, 0, FLAG.CASTLE_Q));
    }

    legalMoves() {
      const pseudo = this.gen(false), out = [], us = this.turn;
      for (let i = 0; i < pseudo.length; i++) {
        this.make(pseudo[i]);
        if (!this.attacked(this.ksq[us], us ^ 1)) out.push(pseudo[i]);
        this.unmake();
      }
      return out;
    }
    legalMovesFrom(sq) { return this.legalMoves().filter((m) => m.from === sq); }
    findMove(from, to, promoType) {
      const ms = this.legalMoves();
      for (const m of ms) {
        if (m.from === from && m.to === to && (!m.promo || (m.promo & 7) === (promoType || Q))) return m;
      }
      return null;
    }
    moveFromUCI(str) {
      if (!str || str.length < 4) return null;
      const from = nameSq(str.slice(0, 2)), to = nameSq(str.slice(2, 4));
      const pt = str[4] ? 'pnbrqk'.indexOf(str[4]) + 1 : 0;
      return this.findMove(from, to, pt || Q);
    }

    /* ---------- make / unmake ---------- */
    _x(p, s) { this.h1 ^= Z.p1[p * 128 + s]; this.h2 ^= Z.p2[p * 128 + s]; }
    make(m) {
      const b = this.b, us = this.turn, from = m.from, to = m.to;
      this.stack.push({ m, castle: this.castle, ep: this.ep, epH: this.epH, half: this.half, h1: this.h1, h2: this.h2 });
      if (this.epH >= 0) { this.h1 ^= Z.e1[this.epH & 7]; this.h2 ^= Z.e2[this.epH & 7]; }
      this.h1 ^= Z.c1[this.castle]; this.h2 ^= Z.c2[this.castle];
      this._x(m.piece, from); b[from] = 0;
      if (m.cap) {
        const cs = m.flag === FLAG.EP ? to + (us === WHITE ? 16 : -16) : to;
        this._x(m.cap, cs); b[cs] = 0;
      }
      const placed = m.promo || m.piece;
      b[to] = placed; this._x(placed, to);
      if (m.flag === FLAG.CASTLE_K) {
        const rk = R | (us << 3);
        this._x(rk, to + 1); b[to + 1] = 0; b[to - 1] = rk; this._x(rk, to - 1);
      } else if (m.flag === FLAG.CASTLE_Q) {
        const rk = R | (us << 3);
        this._x(rk, to - 2); b[to - 2] = 0; b[to + 1] = rk; this._x(rk, to + 1);
      }
      if ((m.piece & 7) === K) this.ksq[us] = to;
      this.castle &= CASTLE_MASK[from] & CASTLE_MASK[to];
      this.ep = m.flag === FLAG.DOUBLE ? (from + to) >> 1 : -1;
      this.half = ((m.piece & 7) === P || m.cap) ? 0 : this.half + 1;
      if (us === BLACK) this.full++;
      this.turn = us ^ 1;
      this.epH = this._epCapturable(this.ep, this.turn) ? this.ep : -1;
      if (this.epH >= 0) { this.h1 ^= Z.e1[this.epH & 7]; this.h2 ^= Z.e2[this.epH & 7]; }
      this.h1 ^= Z.c1[this.castle] ^ Z.s1; this.h2 ^= Z.c2[this.castle] ^ Z.s2;
      this.hA.push(this.h1); this.hB.push(this.h2);
    }
    unmake() {
      const u = this.stack.pop(), m = u.m, b = this.b;
      this.turn ^= 1;
      const us = this.turn, from = m.from, to = m.to;
      b[to] = 0; b[from] = m.piece;
      if (m.cap) {
        const cs = m.flag === FLAG.EP ? to + (us === WHITE ? 16 : -16) : to;
        b[cs] = m.cap;
      }
      if (m.flag === FLAG.CASTLE_K) { const rk = R | (us << 3); b[to - 1] = 0; b[to + 1] = rk; }
      else if (m.flag === FLAG.CASTLE_Q) { const rk = R | (us << 3); b[to + 1] = 0; b[to - 2] = rk; }
      if ((m.piece & 7) === K) this.ksq[us] = from;
      this.castle = u.castle; this.ep = u.ep; this.epH = u.epH; this.half = u.half;
      this.h1 = u.h1; this.h2 = u.h2;
      if (us === BLACK) this.full--;
      this.hA.pop(); this.hB.pop();
    }

    /* ---------- game state ---------- */
    repetitionCount() {
      const n = this.hA.length, a = this.hA[n - 1], c = this.hB[n - 1];
      let count = 1;
      for (let i = n - 3; i >= 0 && (n - 1 - i) <= this.half; i -= 2) {
        if (this.hA[i] === a && this.hB[i] === c) count++;
      }
      return count;
    }
    insufficientMaterial() {
      const minors = []; let bishopColors = 0;
      for (let s = 0; s < 128; s++) {
        if (s & 0x88) continue;
        const p = this.b[s], t = p & 7;
        if (!p || t === K) continue;
        if (t === P || t === R || t === Q) return false;
        minors.push(t);
        if (t === B) bishopColors |= 1 << (((s >> 4) + (s & 15)) & 1);
      }
      if (minors.length <= 1) return true;
      if (minors.every((t) => t === B) && (bishopColors === 1 || bishopColors === 2)) return true;
      return false;
    }
    status() {
      const moves = this.legalMoves();
      if (!moves.length) {
        if (this.inCheck()) return { over: true, result: this.turn === WHITE ? '0-1' : '1-0', reason: 'checkmate', winner: this.turn ^ 1 };
        return { over: true, result: '1/2-1/2', reason: 'stalemate', winner: -1 };
      }
      if (this.insufficientMaterial()) return { over: true, result: '1/2-1/2', reason: 'insufficient', winner: -1 };
      if (this.repetitionCount() >= 3) return { over: true, result: '1/2-1/2', reason: 'repetition', winner: -1 };
      if (this.half >= 100) return { over: true, result: '1/2-1/2', reason: 'fifty', winner: -1 };
      return { over: false, check: this.inCheck(), moves };
    }

    /* ---------- Standard Algebraic Notation ---------- */
    toSAN(m) {
      let san;
      const t = m.piece & 7;
      if (m.flag === FLAG.CASTLE_K) san = 'O-O';
      else if (m.flag === FLAG.CASTLE_Q) san = 'O-O-O';
      else {
        const legal = this.legalMoves();
        san = '';
        if (t === P) {
          if (m.cap) san += FILES[m.from & 15] + 'x';
          san += sqName(m.to);
          if (m.promo) san += '=' + PIECE_CHARS[m.promo & 7];
        } else {
          san += PIECE_CHARS[t];
          const others = legal.filter((o) => o.from !== m.from && o.piece === m.piece && o.to === m.to);
          if (others.length) {
            const sameFile = others.some((o) => (o.from & 15) === (m.from & 15));
            const sameRank = others.some((o) => (o.from >> 4) === (m.from >> 4));
            if (!sameFile) san += FILES[m.from & 15];
            else if (!sameRank) san += 8 - (m.from >> 4);
            else san += sqName(m.from);
          }
          if (m.cap) san += 'x';
          san += sqName(m.to);
        }
      }
      this.make(m);
      if (this.inCheck()) san += this.legalMoves().length ? '+' : '#';
      this.unmake();
      return san;
    }

    perft(depth) {
      if (depth === 0) return 1;
      const ms = this.legalMoves();
      if (depth === 1) return ms.length;
      let n = 0;
      for (const m of ms) { this.make(m); n += this.perft(depth - 1); this.unmake(); }
      return n;
    }
  }

  const api = {
    Position, WHITE, BLACK, P, N, B, R, Q, K, FLAG, FILES, START_FEN, Z,
    sqName, nameSq, sq64to88, sq88to64, pieceChar, charPiece, moveUCI
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.ChessRules = api;
})(typeof self !== 'undefined' ? self : this);
