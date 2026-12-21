/* ==========================================================================
   fx.js — Board "juice": particle engine (canvas), screen shake, vignettes,
   banners and synced sound/haptics for captures, checks, mates, castling,
   promotion and draws. Purely cosmetic: it never changes game state.

   Usage:  const fx = ChessFx.attach(boardView, { cinematic: true });
           fx.play(move, posAfterMove, 'you' | 'opp' | 'neutral')  -> ms until the effect is done
           fx.reset()   (call when a new position is loaded / the screen is left)

   Intensity comes from Settings → Visual Effects (Full / Subtle / Off) and
   Reduce Motion. Sounds and haptics are always sent; Sfx/Input mute themselves.
   Porting note: replace the canvas particle layer with the engine's VFX system;
   keep the event vocabulary (capture / check / mate / castle / promote / draw).
   ========================================================================== */
(function (root) {
  'use strict';
  const RR = root.ChessRules, Sfx = root.ChessSfx, Input = root.ChessInput, Store = root.ChessStore;
  const VAL = [0, 1, 3, 3, 5, 9, 0], NAME = ['', 'Pawn', 'Knight', 'Bishop', 'Rook', 'Queen', 'King'];
  const rnd = (a, b) => a + Math.random() * (b - a), pick = (a) => a[(Math.random() * a.length) | 0];
  const PAL = { // shard colours of the piece sets (match board.js gradients)
    w: ['#fffef8', '#efe3c4', '#d9c9a3', '#38281a'], b: ['#6b7084', '#3a3e4f', '#15171e', '#04050a']
  };
  const GOLD = ['#fff4c2', '#ffe08a', '#f2c65c', '#ffffff'], FIRE = ['#ffd9a0', '#ff9a4d', '#ff5a3c', '#ffffff'], RED = ['#ff9a9a', '#ff5252', '#d62a2a', '#ffd0d0'];
  const KN = [33, 31, 18, 14, -33, -31, -18, -14], RK = [16, -16, 1, -1], BS = [17, 15, -17, -15];

  /* ---------------- stage-wide helpers (vignette, flash, shake) ---------------- */
  const Stage = {
    ready: false,
    init() {
      if (this.ready) return; const st = document.getElementById('stage'); if (!st) return;
      this.v = document.createElement('div'); this.v.id = 'fx-vig'; this.f = document.createElement('div'); this.f.id = 'fx-flash';
      st.appendChild(this.v); st.appendChild(this.f); this.ready = true;
    },
    vig(kind, ms, times) {
      this.init(); if (!this.v) return; const v = this.v;
      v.className = ''; void v.offsetWidth; v.className = 'on ' + kind; v.style.animationDuration = ms + 'ms'; v.style.animationIterationCount = times || 1;
    },
    hold(kind) { this.init(); if (this.v) { this.v.className = 'hold ' + kind; } },
    clearVig() { if (this.v) this.v.className = ''; },
    flash(color, ms, a) {
      this.init(); if (!this.f) return; const f = this.f;
      f.style.background = color; f.style.opacity = '0'; f.getAnimations && f.getAnimations().forEach((x) => x.cancel());
      if (f.animate) f.animate([{ opacity: a == null ? 0.55 : a }, { opacity: 0 }], { duration: ms || 280, easing: 'ease-out' });
    },
    shake(el, amp, ms) {
      if (!el || !el.animate) return; const n = Math.max(6, Math.round(ms / 26)), kf = [];
      for (let i = 0; i <= n; i++) { const d = Math.pow(1 - i / n, 1.4), a = amp * d; kf.push({ transform: `translate(${(Math.random() * 2 - 1) * a}px,${(Math.random() * 2 - 1) * a}px) rotate(${(Math.random() * 2 - 1) * a * 0.05}deg)` }); }
      kf.push({ transform: 'none' }); el.animate(kf, { duration: ms, easing: 'linear' });
    },
    screen() { return document.querySelector('.screen.active'); }
  };

  /* ---------------- check detection (who attacks the king?) ---------------- */
  function checkers(pos, ksq) {
    const kc = pos.b[ksq] >> 3, en = kc ^ 1, out = [];
    const at = (s) => (s & 0x88) ? 0 : pos.b[s];
    KN.forEach((o) => { const p = at(ksq + o); if (p && (p >> 3) === en && (p & 7) === 2) out.push(ksq + o); });
    [en === 0 ? 15 : -15, en === 0 ? 17 : -17].forEach((o) => { const p = at(ksq + o); if (p && (p >> 3) === en && (p & 7) === 1) out.push(ksq + o); });
    const ray = (dirs, types) => dirs.forEach((d) => { let s = ksq + d; while (!(s & 0x88)) { const p = pos.b[s]; if (p) { if ((p >> 3) === en && types.includes(p & 7)) out.push(s); break; } s += d; } });
    ray(RK, [4, 5]); ray(BS, [3, 5]);
    return out;
  }

  /* ---------------- the per-board effect layer ---------------- */
  class BoardFx {
    constructor(view, opts) {
      this.view = view; this.host = view.host; this.opts = Object.assign({ cinematic: true, banners: true }, opts || {});
      this.ps = []; this.running = false; this.last = 0; this.timers = []; this.k = 2; this.onReact = null;
      this.cv = document.createElement('canvas'); this.cv.className = 'fx-canvas'; this.host.appendChild(this.cv); this.cx = this.cv.getContext('2d');
      this.layer = document.createElement('div'); this.layer.className = 'fx-dom'; this.host.appendChild(this.layer);
      this.size();
    }
    size() { this.W = this.host.offsetWidth || 612; this.cv.width = this.cv.height = Math.round(this.W * 1.28 * this.k); }
    /** 'full' | 'lite' | 'off' */
    level() { const s = Store.settings; return s.reduceMotion ? 'off' : (s.fx || 'full'); }
    at(ms, fn) { const t = setTimeout(() => { this.timers = this.timers.filter((x) => x !== t); fn(); }, ms); this.timers.push(t); }
    reset() {
      this.timers.forEach(clearTimeout); this.timers = []; this.ps.length = 0; if (this.cx) { this.cx.setTransform(1, 0, 0, 1, 0, 0); this.cx.clearRect(0, 0, this.cv.width, this.cv.height); }
      this.layer.innerHTML = ''; this.host.classList.remove('mated', 'mated-lose', 'zoom'); Stage.clearVig();
    }

    /* ----- geometry ----- */
    pt(sq) { const v = this.view.toView(sq), u = this.W / 8; return { x: (v.c + 0.5) * u, y: (v.r + 0.5) * u }; }
    pct(sq) { const v = this.view.toView(sq); return { l: (v.c + 0.5) * 12.5, t: (v.r + 0.5) * 12.5 }; }
    pieceEl(sq) { const p = this.view.pieces.get(sq); return p ? p.el : null; }

    /* ----- particle engine ----- */
    emit(o) { this.ps.push(Object.assign({ x: 0, y: 0, vx: 0, vy: 0, g: 0, drag: 0, life: 1, size: 4, rot: 0, vr: 0, color: '#fff', type: 'spark', a: 1 }, o, { max: o.life })); this.kick(); }
    kick() { if (!this.running) { this.running = true; this.last = performance.now(); requestAnimationFrame((t) => this.tick(t)); } }
    tick(t) {
      const dt = Math.min(0.05, (t - this.last) / 1000 || 0.016), c = this.cx, W = this.W, k = this.k; this.last = t;
      c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, this.cv.width, this.cv.height); c.setTransform(k, 0, 0, k, W * 0.14 * k, W * 0.14 * k);
      for (let i = this.ps.length - 1; i >= 0; i--) {
        const p = this.ps[i]; p.life -= dt;
        if (p.life <= 0) { this.ps.splice(i, 1); continue; }
        const u = 1 - p.life / p.max;
        if (p.type !== 'ring' && p.type !== 'glow' && p.type !== 'beam') {
          const dr = Math.max(0, 1 - p.drag * dt); p.vx *= dr; p.vy = (p.vy + p.g * dt) * dr; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
        }
        this.draw(c, p, u);
      }
      c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
      if (this.ps.length) requestAnimationFrame((tt) => this.tick(tt)); else { this.running = false; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, this.cv.width, this.cv.height); }
    }
    draw(c, p, u) {
      c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
      switch (p.type) {
        case 'shard': {
          c.save(); c.translate(p.x, p.y); c.rotate(p.rot); c.globalAlpha = Math.min(1, (1 - u) * 1.8);
          c.beginPath(); c.moveTo(p.size, 0); c.lineTo(-p.size * 0.6, p.size * 0.8); c.lineTo(-p.size * 0.5, -p.size * 0.7); c.closePath();
          c.fillStyle = p.color; c.fill(); c.strokeStyle = 'rgba(0,0,0,.55)'; c.lineWidth = 0.9; c.stroke(); c.restore(); break;
        }
        case 'spark': {
          c.globalCompositeOperation = 'lighter'; c.globalAlpha = (1 - u) * p.a; c.strokeStyle = p.color; c.lineWidth = p.size; c.lineCap = 'round';
          c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x - p.vx * 0.04, p.y - p.vy * 0.04); c.stroke(); break;
        }
        case 'dust': {
          const r = p.size * (1 + u * 2.2), g = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
          g.addColorStop(0, p.color); g.addColorStop(1, 'rgba(0,0,0,0)'); c.globalAlpha = 0.42 * (1 - u) * p.a; c.fillStyle = g; c.beginPath(); c.arc(p.x, p.y, r, 0, 6.3); c.fill(); break;
        }
        case 'ring': {
          const e = 1 - Math.pow(1 - u, 3), r = p.r0 + (p.r1 - p.r0) * e; c.globalCompositeOperation = 'lighter'; c.globalAlpha = (1 - u) * p.a;
          c.strokeStyle = p.color; c.lineWidth = Math.max(0.6, p.size * (1 - u)); c.beginPath(); c.arc(p.x, p.y, r, 0, 6.3); c.stroke(); break;
        }
        case 'glow': {
          const r = p.size * (1 + u * 0.7), g = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
          g.addColorStop(0, p.color); g.addColorStop(1, 'rgba(0,0,0,0)'); c.globalCompositeOperation = 'lighter'; c.globalAlpha = Math.pow(1 - u, 1.5) * p.a; c.fillStyle = g; c.beginPath(); c.arc(p.x, p.y, r, 0, 6.3); c.fill(); break;
        }
        case 'ember': {
          c.globalCompositeOperation = 'lighter'; c.globalAlpha = (1 - u) * (0.65 + 0.35 * Math.sin(p.rot * 6)) * p.a; c.fillStyle = p.color;
          c.beginPath(); c.arc(p.x + Math.sin(p.rot) * 6, p.y, p.size * (1 - u * 0.5), 0, 6.3); c.fill(); break;
        }
        case 'ash': {
          c.save(); c.translate(p.x + Math.sin(p.rot) * 8, p.y); c.rotate(p.rot); c.globalAlpha = 0.75 * (1 - u); c.fillStyle = p.color; c.fillRect(-p.size, -p.size * 0.5, p.size * 2, p.size); c.restore(); break;
        }
        case 'star': {
          const s = p.size * Math.sin(Math.PI * Math.min(1, u * 1.05)); if (s <= 0) break;
          c.save(); c.translate(p.x, p.y); c.rotate(p.rot); c.globalCompositeOperation = 'lighter'; c.fillStyle = p.color; c.globalAlpha = p.a;
          c.beginPath(); c.moveTo(0, -s); c.quadraticCurveTo(s * 0.14, -s * 0.14, s, 0); c.quadraticCurveTo(s * 0.14, s * 0.14, 0, s); c.quadraticCurveTo(-s * 0.14, s * 0.14, -s, 0); c.quadraticCurveTo(-s * 0.14, -s * 0.14, 0, -s); c.fill(); c.restore(); break;
        }
        case 'beam': {
          c.globalCompositeOperation = 'lighter'; c.globalAlpha = Math.pow(1 - u, 1.2) * p.a; c.strokeStyle = p.color; c.lineCap = 'round'; c.shadowColor = p.color; c.shadowBlur = 14;
          c.lineWidth = p.size * (1 - u * 0.6); c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x2, p.y2); c.stroke(); c.shadowBlur = 0; break;
        }
        default: break;
      }
    }

    /* ----- reusable bursts ----- */
    ring(p, r0, r1, color, size, life, a) { this.emit({ type: 'ring', x: p.x, y: p.y, r0, r1, color, size: size || 5, life: life || 0.55, a: a == null ? 1 : a }); }
    glow(p, size, color, life, a) { this.emit({ type: 'glow', x: p.x, y: p.y, size, color, life: life || 0.3, a: a == null ? 1 : a }); }
    dust(p, n, color, spread) { for (let i = 0; i < n; i++) { const an = rnd(0, 6.3), sp = rnd(10, spread || 70); this.emit({ type: 'dust', x: p.x + Math.cos(an) * 8, y: p.y + Math.sin(an) * 8 + 6, vx: Math.cos(an) * sp, vy: Math.sin(an) * sp * 0.5 - 6, drag: 2.2, size: rnd(9, 17), color: color || 'rgba(214,190,150,.9)', life: rnd(0.45, 0.8) }); } }
    shards(p, n, pal, dir, speed) {
      for (let i = 0; i < n; i++) {
        const an = dir == null ? rnd(0, 6.3) : dir + rnd(-1.15, 1.15), sp = rnd(0.35, 1) * (speed || 460);
        this.emit({ type: 'shard', x: p.x + rnd(-6, 6), y: p.y + rnd(-6, 6), vx: Math.cos(an) * sp, vy: Math.sin(an) * sp - 130, g: 980, drag: 0.9, size: rnd(4, 11), rot: rnd(0, 6.3), vr: rnd(-14, 14), color: pick(pal), life: rnd(0.55, 1.05) });
      }
    }
    sparks(p, n, pal, dir, speed, spread) {
      for (let i = 0; i < n; i++) {
        const an = dir == null ? rnd(0, 6.3) : dir + rnd(-(spread || 1.2), spread || 1.2), sp = rnd(0.3, 1) * (speed || 620);
        this.emit({ type: 'spark', x: p.x, y: p.y, vx: Math.cos(an) * sp, vy: Math.sin(an) * sp, g: 260, drag: 1.6, size: rnd(1.4, 3.2), color: pick(pal), life: rnd(0.28, 0.6) });
      }
    }
    stars(p, n, pal, rad, life) { for (let i = 0; i < n; i++) { const an = rnd(0, 6.3), r = rnd(0, rad); this.emit({ type: 'star', x: p.x + Math.cos(an) * r, y: p.y + Math.sin(an) * r, vy: -rnd(8, 40), size: rnd(6, 15), rot: rnd(0, 1.5), vr: rnd(-1, 1), color: pick(pal), life: rnd(0.5, life || 1.1), a: 0.95 }); } }
    shake(amp, ms) {
      const lv = this.level(); if (lv === 'off') return; const m = lv === 'lite' ? 0.45 : 1;
      Stage.shake(this.host, amp * 1.2 * m, ms); const sc = Stage.screen(); if (sc && amp > 4 && this.opts.stage !== false) Stage.shake(sc, amp * 0.5 * m, ms * 0.85);
    }
    float(sq, text, cls) {
      const p = this.pct(sq), d = document.createElement('div'); d.className = 'fx-float ' + (cls || ''); d.textContent = text; d.style.left = p.l + '%'; d.style.top = p.t + '%';
      this.layer.appendChild(d); setTimeout(() => d.remove(), 1400);
    }
    tag(text, cls, ms) {
      if (!this.opts.banners) return; const old = this.layer.querySelector('.fx-tag'); if (old) old.remove();
      const d = document.createElement('div'); d.className = 'fx-tag ' + (cls || ''); d.textContent = text; this.layer.appendChild(d); setTimeout(() => d.remove(), ms || 1500);
    }
    banner(text, sub, cls, hold) {
      if (!this.opts.banners) return; this.layer.querySelectorAll('.fx-banner').forEach((e) => e.remove());
      const d = document.createElement('div'); d.className = 'fx-banner ' + (cls || '') + (hold ? ' hold' : '');
      d.innerHTML = `<i class="slash"></i><b></b>${sub ? '<span></span>' : ''}`; d.querySelector('b').textContent = text; if (sub) d.querySelector('span').textContent = sub; this.layer.appendChild(d);
      if (!hold) setTimeout(() => d.remove(), 2000);
    }
    snd(n) { if (!this.opts.silent) Sfx.play(n); }
    rum(a, b, ms) { if (!this.opts.silent) Input.rumble(a, b, ms); }
    vig(k, ms, n) { if (this.opts.stage !== false) Stage.vig(k, ms, n); }
    hold(k) { if (this.opts.stage !== false) Stage.hold(k); }
    flash(c, ms, a) { if (this.opts.stage !== false) Stage.flash(c, ms, a); }
    react(who, kind, val) { if (this.onReact) this.onReact(who, kind, val); }

    /* ====================================================================
       main entry: a move was just made.  `pos` is the position AFTER it.
       who: 'you' (the human moved) | 'opp' (opponent moved) | 'neutral'
       Returns the number of ms the effects need before a dialog should open.
       ==================================================================== */
    play(m, pos, who) {
      const lv = this.level(), full = lv === 'full', cine = this.opts.cinematic, T = lv === 'off' ? 0 : 215;
      const capture = !!m.cap, ep = m.flag === RR.FLAG.EP, castle = m.flag === RR.FLAG.CASTLE_K || m.flag === RR.FLAG.CASTLE_Q, promo = !!m.promo;
      const st = pos.status(), mate = st.over && st.reason === 'checkmate', draw = st.over && st.reason !== 'checkmate' && st.reason !== 'resigned', check = pos.inCheck();
      const val = capture ? VAL[m.cap & 7] : 0, side = (m.piece >> 3) === 0 ? 'w' : 'b';
      const capSq = ep ? m.to + ((m.piece >> 3) === 0 ? 16 : -16) : m.to;
      const a = this.pt(m.from), b = this.pt(m.to), dir = Math.atan2(b.y - a.y, b.x - a.x);
      let total = 300;

      /* --- quiet move: soft landing --- */
      if (!capture) {
        this.at(T, () => {
          const el = this.pieceEl(m.to); if (el && lv !== 'off') el.classList.add('land'), setTimeout(() => el.classList.remove('land'), 420);
          if (lv !== 'off') { this.dust(b, full ? 4 : 2); this.ring(b, 4, 30, 'rgba(255,240,200,.55)', 3, 0.4, 0.8); }
        });
        this.snd(castle ? 'castle' : 'move'); if (castle) this.snd('whoosh');
      }
      /* --- capture --- */
      if (capture) {
        const mine = who === 'you', theirs = who === 'opp', size = val >= 9 ? 'l' : val >= 4 ? 'm' : 's';
        this.at(T, () => {
          const v = this.pt(capSq), vcol = (m.cap >> 3) ? 'b' : 'w', el = this.pieceEl(m.to);
          if (el && lv !== 'off') { el.classList.add('slam'); setTimeout(() => el.classList.remove('slam'), 520); }
          if (lv !== 'off') {
            const hot = theirs ? RED : mine ? GOLD : FIRE;
            this.glow(v, 70 + val * 9, theirs ? 'rgba(255,70,60,.95)' : 'rgba(255,225,150,.95)', 0.32);
            this.ring(v, 6, 52 + val * 8, theirs ? '#ff6a5a' : '#ffe9a8', 5 + val * 0.4, 0.5);
            if (val >= 3) this.ring(v, 4, 80 + val * 9, 'rgba(255,255,255,.8)', 3, 0.7);
            this.shards(v, Math.round((full ? 12 : 6) + val * (full ? 3.6 : 1.8)), PAL[vcol], dir, 380 + val * 40);
            this.sparks(v, Math.round((full ? 14 : 7) + val * 2.6), hot, dir, 520 + val * 40, 1.5);
            this.dust(v, full ? 6 : 3, 'rgba(200,180,150,.9)', 90);
            if (ep) this.sparks(v, 10, GOLD, dir + 1.57, 640, 0.25);
            if (val >= 5 && full) { this.stars(v, 8, hot, 46, 0.9); this.flash(theirs ? '#ff4a3a' : '#fff1c4', 220, theirs ? 0.28 : 0.3); }
            if (val >= 3) this.vig(theirs ? 'red' : 'gold', val >= 9 ? 900 : 600, 1);
            this.shake(2.5 + val * 1.15, 260 + val * 38);
          }
          this.float(capSq, theirs ? `−${val}` : `+${val}`, theirs ? 'bad' : mine ? 'good' : '');
          if (val >= 3 && who !== 'neutral') this.tag(theirs ? `${NAME[m.cap & 7]} lost` : `${NAME[m.cap & 7]} captured`, theirs ? 'bad' : 'good', 1400);
          if (ep) this.tag('En passant', '', 1300);
          this.snd((theirs ? 'lost-' : 'capture-') + size); if (full) this.snd('shatter');
          this.rum(theirs ? 0.9 : 0.35, theirs ? 0.6 : 0.5, 120 + val * 22);
          this.react(who, 'capture', val);
        });
        total = T + 520;
      }
      /* --- castling --- */
      if (castle) this.at(T + 20, () => {
        const rs = m.flag === RR.FLAG.CASTLE_K ? m.to - 1 : m.to + 1, rp = this.pt(rs);
        if (lv !== 'off') { this.dust(rp, full ? 5 : 2, null, 90); this.ring(rp, 4, 34, 'rgba(255,240,200,.6)', 3, 0.45, 0.8); this.sparks(rp, full ? 8 : 3, GOLD, null, 260, 3); }
        this.tag('Castling', '', 1100); total = Math.max(total, T + 500);
      });
      /* --- promotion --- */
      if (promo) this.at(T + 60, () => {
        if (lv !== 'off') {
          this.ring(b, 6, 70, '#ffe9a8', 6, 0.7); this.ring(b, 3, 110, 'rgba(255,255,255,.7)', 3, 0.9); this.glow(b, 90, 'rgba(255,225,150,.95)', 0.55);
          this.stars(b, full ? 22 : 8, GOLD, 56, 1.2); this.sparks(b, full ? 26 : 10, GOLD, -1.57, 700, 0.5);
          const c0 = this.pct(m.to), pil = document.createElement('div'); pil.className = 'fx-pillar'; pil.style.left = c0.l + '%'; pil.style.top = c0.t + '%'; this.layer.appendChild(pil); setTimeout(() => pil.remove(), 1200);
          if (full) this.flash('#fff6d6', 260, 0.22);
        }
        this.tag('Promotion!', 'good', 1600); this.snd('sparkle'); this.rum(0.3, 0.8, 180);
        total = Math.max(total, T + 900);
      });

      /* --- check / checkmate / draw (after the impact) --- */
      const after = T + (capture ? 330 : 140);
      if (mate && cine !== false) {
        this.at(after, () => this.mateFx(pos, m, who, side));
        total = after + (this.opts.banners ? 3000 : 700);
      } else if (check && !mate) {
        this.at(after, () => this.checkFx(pos, m, who));
        total = Math.max(total, after + 900);
      } else if (mate) { this.at(after, () => this.snd('mate')); total = after + 500; }
      if (draw && cine !== false) { this.at(after + 120, () => this.drawFx(st, who)); total = after + 1700; }
      return total;
    }

    /* ----- check ----- */
    checkFx(pos, m, who) {
      const lv = this.level(), ksq = pos.ksq[pos.turn], kp = this.pt(ksq), you = who === 'opp', full = lv === 'full';
      const col = you ? RED : GOLD, ring = you ? '#ff4a4a' : '#ffd36a';
      if (lv !== 'off') {
        for (let i = 0; i < (full ? 3 : 1); i++) this.at(i * 170, () => this.ring(kp, 8, 90 + i * 22, ring, 6, 0.65));
        this.glow(kp, 80, you ? 'rgba(255,50,50,.95)' : 'rgba(255,215,110,.9)', 0.5);
        this.sparks(kp, full ? 16 : 6, col, null, 420, 3);
        const attackers = checkers(pos, ksq); attackers.forEach((s) => { const sp = this.pt(s); this.emit({ type: 'beam', x: sp.x, y: sp.y, x2: kp.x, y2: kp.y, size: 7, color: you ? '#ff5a5a' : '#ffe08a', life: 0.7, a: 0.9 }); });
        const el = this.pieceEl(ksq); if (el) { el.classList.add('hurt'); setTimeout(() => el.classList.remove('hurt'), 900); }
        this.vig(you ? 'red' : 'gold', you ? 700 : 520, you ? 2 : 1);
        if (you) this.flash('#ff2a2a', 240, 0.22);
        this.shake(you ? 6 : 3, you ? 380 : 240);
      }
      this.banner('CHECK', you ? 'Protect your king!' : who === 'you' ? 'Their king is attacked' : '', you ? 'bad' : 'good');
      this.snd(you ? 'alarm' : 'checkgive');
      if (you) { this.rum(0.8, 0.9, 160); setTimeout(() => this.rum(0.8, 0.9, 200), 260); } else this.rum(0.3, 0.5, 120);
      this.react(who, 'check', 0);
    }

    /* ----- checkmate: the big one ----- */
    mateFx(pos, m, who, side) {
      const lv = this.level(), ksq = pos.ksq[pos.turn], kp = this.pt(ksq), win = who === 'you', lose = who === 'opp', full = lv === 'full', W = this.W;
      const kcol = (pos.b[ksq] >> 3) ? 'b' : 'w', pal = win ? GOLD : lose ? RED : FIRE;
      this.host.classList.add('mated'); if (lose) this.host.classList.add('mated-lose');
      const el = this.pieceEl(ksq); if (el) el.classList.add('doom');
      this.banner('CHECKMATE', win ? 'You win!' : lose ? 'You lose' : (side === 'w' ? 'White wins' : 'Black wins'), win ? 'good' : lose ? 'bad' : '', true);
      this.snd('mate'); this.rum(1, 1, 750);
      this.react(who, 'mate', 0);
      if (lv === 'off') return;
      this.flash(win ? '#fff3cc' : '#ffffff', 420, 0.7);
      this.glow(kp, 170, win ? 'rgba(255,225,150,1)' : 'rgba(255,90,70,1)', 0.8);
      [0, 150, 320, 520].forEach((d, i) => this.at(d, () => this.ring(kp, 10, 120 + i * 70, i % 2 ? '#ffffff' : (win ? '#ffd36a' : '#ff5a4a'), 8 - i, 0.9)));
      this.shards(kp, full ? 46 : 18, PAL[kcol], null, 640); this.sparks(kp, full ? 64 : 22, pal, null, 760, 3.2);
      this.stars(kp, full ? 18 : 6, pal, 70, 1.2);
      this.shake(16, 900);
      if (this.host.animate) this.host.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.035)', offset: 0.18 }, { transform: 'scale(1)' }], { duration: 1100, easing: 'ease-out' });
      this.vig(win ? 'gold' : 'red', 1100, 1); this.at(1000, () => this.hold(win ? 'gold' : lose ? 'dark' : 'gold'));
      // rain: golden embers rising (win) / ash falling (lose) / sparks (neutral)
      const dur = full ? 2800 : 1400, n = full ? 90 : 30;
      for (let i = 0; i < n; i++) {
        this.at(rnd(150, dur), () => {
          if (lose) this.emit({ type: 'ash', x: rnd(-W * 0.1, W * 1.1), y: -W * 0.1, vy: rnd(40, 110), vx: rnd(-14, 14), size: rnd(2.5, 5), rot: rnd(0, 6), vr: rnd(-2, 2), color: pick(['#2a2d3a', '#46293a', '#5a2a2a']), life: rnd(2, 3.2) });
          else this.emit({ type: 'ember', x: rnd(-W * 0.05, W * 1.05), y: W * 1.08, vy: -rnd(70, 180), vx: rnd(-14, 14), size: rnd(2, 4.6), rot: rnd(0, 6), vr: rnd(1, 3), color: pick(pal), life: rnd(1.6, 2.8) });
        });
      }
      if (win && full) this.at(300, () => { const root_ = document.getElementById('stage'); if (root_ && root.ChessUI) root.ChessUI.confetti(); });
    }

    drawFx(st, who) {
      const lv = this.level(), W = this.W; this.host.classList.add('mated');
      const text = st.reason === 'stalemate' ? 'STALEMATE' : 'DRAW', sub = { stalemate: 'No legal moves — a draw', insufficient: 'Insufficient material', repetition: 'Threefold repetition', fifty: 'Fifty-move rule' }[st.reason] || '';
      this.banner(text, sub, 'neutral', true); this.snd('draw2'); this.rum(0.3, 0.3, 300);
      if (lv === 'off') return;
      this.vig('cold', 1200, 1);
      for (let i = 0; i < 26; i++) this.at(rnd(0, 1200), () => this.emit({ type: 'dust', x: rnd(0, W), y: rnd(W * 0.2, W), vx: rnd(-22, 22), vy: -rnd(8, 26), drag: 0.4, size: rnd(16, 30), color: 'rgba(170,190,220,.9)', life: rnd(1.2, 2), a: 0.7 }));
    }
  }

  const Fx = {
    attach(view, opts) { const f = new BoardFx(view, opts); view.fx = f; return f; },
    Stage, checkers
  };
  root.ChessFx = Fx;
})(typeof self !== 'undefined' ? self : this);
