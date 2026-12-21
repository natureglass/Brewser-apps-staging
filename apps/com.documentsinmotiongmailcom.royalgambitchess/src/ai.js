/* ==========================================================================
   ai.js — Offline chess bot: evaluation, alpha-beta search, difficulty levels,
   tiny opening book and a forced-mate solver (used to verify puzzles).
   No DOM. Runs on the main thread or inside a Web Worker.
   Exposes global `ChessAI` (browser/worker) or module.exports (Node).
   ========================================================================== */
(function (root) {
  'use strict';
  const R_ = (typeof require === 'function' && typeof module !== 'undefined') ? require('./rules.js') : root.ChessRules;
  const { Position, WHITE, BLACK, P, N, B, R, Q, K, moveUCI } = R_;

  const INF = 32000, MATE = 30000, STOP = { stop: true };
  const VAL = [0, 100, 320, 330, 500, 900, 0];

  /* ------------------------------------------------------------------
     DIFFICULTY LEVELS — edit this table to retune the bot.
       depth : maximum search depth (plies)       time : time budget (ms)
       noise : random centipawn jitter per root move (weaker = bigger)
       blunder : chance of picking a fully random legal move
       mate1 : chance the bot notices a mate-in-one
       quiesce : search captures at the horizon   book : use opening book
     ------------------------------------------------------------------ */
  const LEVELS = {
    beginner:     { depth: 1, time: 300,  noise: 260, blunder: 0.16, mate1: 0.55, quiesce: false, book: false, tt: false },
    casual:       { depth: 2, time: 500,  noise: 110, blunder: 0.04, mate1: 0.9,  quiesce: false, book: false, tt: false },
    intermediate: { depth: 3, time: 900,  noise: 38,  blunder: 0,    mate1: 1,    quiesce: true,  book: true,  tt: true },
    advanced:     { depth: 5, time: 1600, noise: 0,   blunder: 0,    mate1: 1,    quiesce: true,  book: true,  tt: true },
    master:       { depth: 9, time: 3200, noise: 0,   blunder: 0,    mate1: 1,    quiesce: true,  book: true,  tt: true },
    hint:         { depth: 5, time: 1000, noise: 0,   blunder: 0,    mate1: 1,    quiesce: true,  book: false, tt: true }
  };

  /* ---------------- Evaluation (centipawns, side-to-move view) ---------------- */
  const PST = {
    1: [0,0,0,0,0,0,0,0, 50,50,50,50,50,50,50,50, 10,10,20,30,30,20,10,10, 5,5,10,25,25,10,5,5,
        0,0,0,20,20,0,0,0, 5,-5,-10,0,0,-10,-5,5, 5,10,10,-20,-20,10,10,5, 0,0,0,0,0,0,0,0],
    2: [-50,-40,-30,-30,-30,-30,-40,-50, -40,-20,0,0,0,0,-20,-40, -30,0,10,15,15,10,0,-30, -30,5,15,20,20,15,5,-30,
        -30,0,15,20,20,15,0,-30, -30,5,10,15,15,10,5,-30, -40,-20,0,5,5,0,-20,-40, -50,-40,-30,-30,-30,-30,-40,-50],
    3: [-20,-10,-10,-10,-10,-10,-10,-20, -10,0,0,0,0,0,0,-10, -10,0,5,10,10,5,0,-10, -10,5,5,10,10,5,5,-10,
        -10,0,10,10,10,10,0,-10, -10,10,10,10,10,10,10,-10, -10,5,0,0,0,0,5,-10, -20,-10,-10,-10,-10,-10,-10,-20],
    4: [0,0,0,0,0,0,0,0, 5,10,10,10,10,10,10,5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5,
        -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, 0,0,0,5,5,0,0,0],
    5: [-20,-10,-10,-5,-5,-10,-10,-20, -10,0,0,0,0,0,0,-10, -10,0,5,5,5,5,0,-10, -5,0,5,5,5,5,0,-5,
        0,0,5,5,5,5,0,-5, -10,5,5,5,5,5,0,-10, -10,0,5,0,0,0,0,-10, -20,-10,-10,-5,-5,-10,-10,-20]
  };
  const KING_MG = [-30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30,
    -30,-40,-40,-50,-50,-40,-40,-30, -20,-30,-30,-40,-40,-30,-30,-20, -10,-20,-20,-20,-20,-20,-20,-10,
    20,20,0,0,0,0,20,20, 20,30,10,0,0,10,30,20];
  const KING_EG = [-50,-40,-30,-20,-20,-30,-40,-50, -30,-20,-10,0,0,-10,-20,-30, -30,-10,20,30,30,20,-10,-30,
    -30,-10,30,40,40,30,-10,-30, -30,-10,30,40,40,30,-10,-30, -30,-10,20,30,30,20,-10,-30,
    -30,-30,0,0,0,0,-30,-30, -50,-30,-30,-30,-30,-30,-30,-50];
  const PASSED = [0, 10, 18, 32, 55, 90, 140, 0];

  function evaluate(pos) {
    const b = pos.b;
    let score = [0, 0], npm = 0, bishops = [0, 0];
    const pawnsOnFile = [new Int8Array(8), new Int8Array(8)];
    const pawnList = [[], []];
    let kmg = [0, 0], keg = [0, 0];
    for (let r = 0; r < 8; r++) {
      for (let f = 0; f < 8; f++) {
        const p = b[r * 16 + f];
        if (!p) continue;
        const c = p >> 3, t = p & 7, idx = c === WHITE ? r * 8 + f : (7 - r) * 8 + f;
        if (t === K) { kmg[c] = KING_MG[idx]; keg[c] = KING_EG[idx]; continue; }
        score[c] += VAL[t] + PST[t][idx];
        if (t === P) { pawnsOnFile[c][f]++; pawnList[c].push(r * 16 + f); }
        else { npm += VAL[t]; if (t === B) bishops[c]++; }
      }
    }
    const phase = Math.min(1, npm / 5200);
    for (let c = 0; c < 2; c++) {
      score[c] += Math.round(kmg[c] * phase + keg[c] * (1 - phase));
      if (bishops[c] >= 2) score[c] += 30;
      for (let f = 0; f < 8; f++) if (pawnsOnFile[c][f] > 1) score[c] -= 12 * (pawnsOnFile[c][f] - 1);
      const en = pawnsOnFile[c ^ 1];
      for (const s of pawnList[c]) {
        const f = s & 15, r = s >> 4;
        let passed = true;
        for (let ff = Math.max(0, f - 1); ff <= Math.min(7, f + 1) && passed; ff++) {
          if (!en[ff]) continue;
          // enemy pawn in front of us on that file?
          for (let rr = c === WHITE ? r - 1 : r + 1; rr >= 0 && rr < 8; rr += c === WHITE ? -1 : 1) {
            if (b[rr * 16 + ff] === (P | ((c ^ 1) << 3))) { passed = false; break; }
          }
        }
        if (passed) score[c] += PASSED[c === WHITE ? 7 - r : r];
      }
    }
    const v = score[WHITE] - score[BLACK];
    return pos.turn === WHITE ? v : -v;
  }

  /* ---------------- Search ---------------- */
  const TT_BITS = 18, TT_SIZE = 1 << TT_BITS, TT_MASK = TT_SIZE - 1;
  let ttKey, ttDepth, ttFlag, ttScore, ttMove;
  function ttReset() {
    ttKey = new Int32Array(TT_SIZE); ttDepth = new Int8Array(TT_SIZE).fill(-1);
    ttFlag = new Int8Array(TT_SIZE); ttScore = new Int16Array(TT_SIZE); ttMove = new Int32Array(TT_SIZE);
  }
  ttReset();
  const packMove = (m) => m.from | (m.to << 7) | ((m.promo & 7) << 14);

  function orderMoves(pos, moves, ctx, ply, ttm) {
    const sc = new Array(moves.length);
    for (let i = 0; i < moves.length; i++) {
      const m = moves[i];
      let s = 0;
      if (ttm && packMove(m) === ttm) s = 1e7;
      else if (m.cap) s = 1e6 + VAL[m.cap & 7] * 10 - (m.piece & 7);
      else if (m.promo) s = 9e5;
      else if (ctx.killers[ply] && (ctx.killers[ply][0] === packMove(m))) s = 8e5;
      else if (ctx.killers[ply] && (ctx.killers[ply][1] === packMove(m))) s = 7e5;
      else s = ctx.hist[m.from * 128 + m.to] || 0;
      sc[i] = s;
    }
    const idx = moves.map((_, i) => i).sort((a, c) => sc[c] - sc[a]);
    return idx.map((i) => moves[i]);
  }

  function checkTime(ctx) {
    if ((ctx.nodes & 2047) === 0 && Date.now() > ctx.deadline && ctx.canStop) throw STOP;
  }

  function qsearch(pos, alpha, beta, ply, ctx) {
    ctx.nodes++; checkTime(ctx);
    const inChk = pos.inCheck();
    let best;
    if (!inChk) {
      best = evaluate(pos);
      if (best >= beta) return best;
      if (best > alpha) alpha = best;
    } else best = -MATE + ply;
    if (ply >= 60) return best;
    const us = pos.turn;
    const moves = orderMoves(pos, pos.gen(!inChk), ctx, ply, 0);
    let legal = 0;
    for (const m of moves) {
      if (!inChk && !m.promo && m.cap && VAL[m.cap & 7] + 200 + best < alpha - 0 && false) continue;
      pos.make(m);
      if (pos.attacked(pos.ksq[us], us ^ 1)) { pos.unmake(); continue; }
      legal++;
      const sc = -qsearch(pos, -beta, -alpha, ply + 1, ctx);
      pos.unmake();
      if (sc > best) { best = sc; if (sc > alpha) { alpha = sc; if (sc >= beta) break; } }
    }
    return best;
  }

  function negamax(pos, depth, alpha, beta, ply, ctx) {
    ctx.nodes++; checkTime(ctx);
    if (pos.half >= 100 || pos.repetitionCount() >= 2 || pos.insufficientMaterial()) return 0;
    const inChk = pos.inCheck();
    if (inChk && ply < 40) depth++;
    if (depth <= 0) return ctx.cfg.quiesce ? qsearch(pos, alpha, beta, ply, ctx) : evaluate(pos);

    const origAlpha = alpha;
    let ttm = 0;
    if (ctx.cfg.tt) {
      const i = pos.h1 & TT_MASK;
      if (ttKey[i] === pos.h2 && ttDepth[i] >= 0) {
        ttm = ttMove[i];
        if (ttDepth[i] >= depth) {
          const s = ttScore[i], f = ttFlag[i];
          if (f === 0) return s;
          if (f === 1 && s > alpha) alpha = s;
          else if (f === 2 && s < beta) beta = s;
          if (alpha >= beta) return s;
        }
      }
    }
    const us = pos.turn;
    const moves = orderMoves(pos, pos.gen(false), ctx, ply, ttm);
    let legal = 0, best = -INF, bestMove = 0;
    for (const m of moves) {
      pos.make(m);
      if (pos.attacked(pos.ksq[us], us ^ 1)) { pos.unmake(); continue; }
      legal++;
      const sc = -negamax(pos, depth - 1, -beta, -alpha, ply + 1, ctx);
      pos.unmake();
      if (sc > best) {
        best = sc; bestMove = packMove(m);
        if (sc > alpha) {
          alpha = sc;
          if (alpha >= beta) {
            if (!m.cap) {
              const k = ctx.killers[ply] || (ctx.killers[ply] = [0, 0]);
              if (k[0] !== bestMove) { k[1] = k[0]; k[0] = bestMove; }
              ctx.hist[m.from * 128 + m.to] = (ctx.hist[m.from * 128 + m.to] || 0) + depth * depth;
            }
            break;
          }
        }
      }
    }
    if (!legal) return inChk ? -MATE + ply : 0;
    if (ctx.cfg.tt) {
      const i = pos.h1 & TT_MASK;
      ttKey[i] = pos.h2; ttDepth[i] = Math.min(depth, 100); ttScore[i] = best; ttMove[i] = bestMove;
      ttFlag[i] = best <= origAlpha ? 2 : best >= beta ? 1 : 0;
    }
    return best;
  }

  /* ---------------- Opening book (UCI lines; invalid ones are ignored) ---------------- */
  const BOOK = [
    'e2e4 e7e5 g1f3 b8c6 f1b5 a7a6 b5a4 g8f6 e1g1 f8e7',
    'e2e4 e7e5 g1f3 b8c6 f1c4 f8c5 c2c3 g8f6 d2d3',
    'e2e4 e7e5 g1f3 g8f6 f3e5 d7d6 e5f3 f6e4 d2d4 d6d5',
    'e2e4 c7c5 g1f3 d7d6 d2d4 c5d4 f3d4 g8f6 b1c3 a7a6',
    'e2e4 c7c5 g1f3 b8c6 d2d4 c5d4 f3d4 g8f6 b1c3 e7e5',
    'e2e4 e7e6 d2d4 d7d5 b1c3 g8f6 c1g5 f8e7',
    'e2e4 c7c6 d2d4 d7d5 b1c3 d5e4 c3e4 c8f5',
    'd2d4 d7d5 c2c4 e7e6 b1c3 g8f6 c1g5 f8e7 e2e3 e8g8',
    'd2d4 g8f6 c2c4 g7g6 b1c3 f8g7 e2e4 d7d6 g1f3 e8g8',
    'd2d4 d7d5 c2c4 c7c6 g1f3 g8f6 b1c3 d5c4',
    'd2d4 g8f6 c2c4 e7e6 g2g3 d7d5 f1g2 f8e7 g1f3 e8g8',
    'g1f3 d7d5 g2g3 g8f6 f1g2 e7e6 e1g1 f8e7',
    'c2c4 e7e5 b1c3 g8f6 g1f3 b8c6 g2g3 d7d5 c4d5 f6d5'
  ];
  function bookMove(pos, played) {
    const cands = [];
    for (const line of BOOK) {
      const mv = line.split(' ');
      if (played.length >= mv.length) continue;
      let ok = true;
      for (let i = 0; i < played.length; i++) if (mv[i] !== played[i]) { ok = false; break; }
      if (ok) cands.push(mv[played.length]);
    }
    if (!cands.length) return null;
    const pick = cands[Math.floor(Math.random() * cands.length)];
    return pos.moveFromUCI(pick) ? pick : null;
  }

  /* ---------------- Public: choose a move ----------------
     input : { startFen, moves: ['e2e4', ...], level: 'master' }
     output: { move: 'e7e5', score, depth, nodes, book }
  --------------------------------------------------------------------------- */
  function chooseMove(req) {
    const cfg = LEVELS[req.level] || LEVELS.intermediate;
    const startFen = req.startFen || R_.START_FEN;
    const pos = Position.fromFEN(startFen);
    const played = [];
    for (const u of req.moves || []) {
      const m = pos.moveFromUCI(u);
      if (!m) break;
      pos.make(m); played.push(u);
    }
    const root = pos.legalMoves();
    if (!root.length) return { move: null };
    if (root.length === 1) return { move: moveUCI(root[0]), score: 0, depth: 0, nodes: 1 };

    if (cfg.book && startFen === R_.START_FEN && played.length < 14) {
      const bm = bookMove(pos, played);
      if (bm) return { move: bm, score: 0, depth: 0, nodes: 0, book: true };
    }
    if (Math.random() < cfg.blunder) {
      return { move: moveUCI(root[Math.floor(Math.random() * root.length)]), score: 0, depth: 0, nodes: 0 };
    }
    // Mate in one?
    if (Math.random() < cfg.mate1) {
      for (const m of root) {
        pos.make(m);
        const over = pos.inCheck() && pos.legalMoves().length === 0;
        pos.unmake();
        if (over) return { move: moveUCI(m), score: MATE - 1, depth: 1, nodes: 1 };
      }
    }
    ttReset();
    const ctx = { nodes: 0, deadline: Date.now() + cfg.time, canStop: false, killers: [], hist: {}, cfg };
    const base = pos.stack.length;
    let best = root[0], bestScore = -INF, doneDepth = 0;

    if (cfg.noise > 0) {
      // Weak levels: score every root move with a full window, add jitter, pick the best.
      const scored = [];
      ctx.canStop = false;
      for (const m of root) {
        pos.make(m);
        const sc = -negamax(pos, cfg.depth - 1, -INF, INF, 1, ctx);
        pos.unmake();
        scored.push({ m, s: sc + (Math.random() * 2 - 1) * cfg.noise });
      }
      scored.sort((a, c) => c.s - a.s);
      best = scored[0].m; bestScore = scored[0].s; doneDepth = cfg.depth;
    } else {
      let ordered = orderMoves(pos, root, ctx, 0, 0);
      for (let d = 1; d <= cfg.depth; d++) {
        ctx.canStop = d > 1;
        try {
          let alpha = -INF, curBest = null, curScore = -INF;
          for (const m of ordered) {
            pos.make(m);
            const sc = -negamax(pos, d - 1, -INF, -alpha, 1, ctx);
            pos.unmake();
            if (sc > curScore) { curScore = sc; curBest = m; }
            if (sc > alpha) alpha = sc;
          }
          best = curBest; bestScore = curScore; doneDepth = d;
          ordered = [curBest].concat(ordered.filter((x) => x !== curBest));
          if (Math.abs(curScore) > MATE - 200) break;
          if (Date.now() > ctx.deadline) break;
        } catch (e) {
          if (e !== STOP) throw e;
          while (pos.stack.length > base) pos.unmake();
          break;
        }
      }
    }
    return { move: moveUCI(best), score: bestScore, depth: doneDepth, nodes: ctx.nodes };
  }

  /* ---------------- Forced-mate solver (used by tests / puzzle verification) ----------------
     Returns every legal first move that forces checkmate within n moves (attacker's moves). */
  function mateWins(pos, n) {          // side to move is the attacker
    const wins = [];
    for (const m of pos.legalMoves()) {
      pos.make(m);
      if (pos.inCheck() && pos.legalMoves().length === 0) wins.push(m);
      else if (n > 1) {
        const replies = pos.legalMoves();
        let all = replies.length > 0;
        for (const r of replies) {
          pos.make(r);
          const ok = mateWins(pos, n - 1).length > 0;
          pos.unmake();
          if (!ok) { all = false; break; }
        }
        if (all) wins.push(m);
      }
      pos.unmake();
    }
    return wins;
  }
  function findMateIn(fen, n) {
    const pos = Position.fromFEN(fen);
    return mateWins(pos, n).map(moveUCI);
  }

  // Most resilient defence against a forced mate in k (used by puzzles when the player picks an alternative winning move).
  function defenderReply(fen, k) {
    const pos = Position.fromFEN(fen), replies = pos.legalMoves();
    let best = null, bestK = -1;
    for (const r of replies) {
      pos.make(r);
      let kk = 1;
      while (kk < k && !mateWins(pos, kk).length) kk++;
      pos.unmake();
      if (kk > bestK) { bestK = kk; best = r; }
    }
    return best ? moveUCI(best) : null;
  }

  /* Score every legal root move with a full window at a fixed depth (offline analysis; used by puzzle tools). */
  function scoreMoves(fen, depth) {
    const pos = Position.fromFEN(fen); ttReset();
    const ctx = { nodes: 0, deadline: Infinity, canStop: false, killers: [], hist: {}, cfg: { quiesce: true, tt: true } };
    const out = [];
    for (const m of pos.legalMoves()) { pos.make(m); const sc = -negamax(pos, depth - 1, -INF, INF, 1, ctx); pos.unmake(); out.push({ move: moveUCI(m), score: sc }); }
    return out.sort((a, b) => b.score - a.score);
  }

  const api = { LEVELS, evaluate, chooseMove, findMateIn, bookMove, defenderReply, scoreMoves, MATE };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.ChessAI = api;
})(typeof self !== 'undefined' ? self : this);
