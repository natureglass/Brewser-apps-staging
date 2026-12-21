/* ==========================================================================
   ui-core.js — UI framework: 16:9 stage scaling, screen manager, spatial focus
   navigation (D-Pad / stick / arrow keys / mouse hover), dialogs, toast and the
   device-aware button-prompt bar. Screens plug in via UI.register(name, screen).
   ========================================================================== */
(function (root) {
  'use strict';
  const Sfx = root.ChessSfx, Input = root.ChessInput, Store = root.ChessStore;
  const h = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild; };
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const NAMES = ['', 'P', 'N', 'B', 'R', 'Q', 'K'];
  const pieceSvg = (code) => `<svg class="pi ${code >> 3 ? 'b' : 'w'}" viewBox="0 0 45 45"><use href="#s-${NAMES[code & 7]}"/></svg>`;


  /* ---------------- button icons (original vector glyphs, Switch / Xbox / PlayStation styles) ---------------- */
  const Icons = (() => {
    const T = (txt, x, y, size, fill, w) => `<text x="${x}" y="${y}" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" font-weight="${w || 800}" font-size="${size}" fill="${fill}">${txt}</text>`;
    const svg = (w, body, cls) => `<svg class="bi-svg ${cls || ''}" viewBox="0 0 ${w} 32" width="${(w / 32 * 1.75).toFixed(2)}em" height="1.75em" aria-hidden="true">${body}</svg>`;
    const circ = (fill, ink, ch, ring) => svg(32, `<circle cx="16" cy="16" r="14" fill="${fill}"${ring ? ` stroke="${ring}" stroke-width="2"` : ''}/>${T(ch, 16, 22.4, 19, ink)}`);
    const pill = (fill, ink, txt, w, size) => svg(w, `<rect x="1.5" y="5" width="${w - 3}" height="22" rx="8" fill="${fill}"/>${T(txt, w / 2, 21.4, size || 15, ink)}`);
    const SW = '#f1eee6', SK = '#161823';
    const sw = {
      accept: () => circ(SW, SK, 'A'), back: () => circ(SW, SK, 'B'), x: () => circ(SW, SK, 'X'), y: () => circ(SW, SK, 'Y'),
      l: () => pill(SW, SK, 'L', 36, 16), r: () => pill(SW, SK, 'R', 36, 16), zl: () => pill(SW, SK, 'ZL', 44, 15), zr: () => pill(SW, SK, 'ZR', 44, 15),
      start: () => svg(32, `<circle cx="16" cy="16" r="14" fill="${SW}"/><path d="M13.4 8.6h5.2v4.8h4.8v5.2h-4.8v4.8h-5.2v-4.8H8.6v-5.2h4.8z" fill="${SK}"/>`),
      select: () => svg(32, `<circle cx="16" cy="16" r="14" fill="${SW}"/><rect x="8.4" y="13.4" width="15.2" height="5.2" rx="1" fill="${SK}"/>`),
      dpad: () => svg(32, `<path d="M12 3h8v9h9v8h-9v9h-8v-9H3v-8h9z" fill="${SW}"/><path d="M16 6.2l2.6 3.1h-5.2zM16 25.8l-2.6-3.1h5.2zM6.2 16l3.1-2.6v5.2zM25.8 16l-3.1 2.6v-5.2z" fill="${SK}"/>`),
      stick: () => svg(32, `<circle cx="16" cy="16" r="14" fill="none" stroke="${SW}" stroke-width="2.4"/><circle cx="16" cy="16" r="8" fill="${SW}"/>${T('L', 16, 20.4, 12, SK)}`)
    };
    const xb = {
      accept: () => circ('#43b256', '#fff', 'A'), back: () => circ('#e2493d', '#fff', 'B'), x: () => circ('#3b7be0', '#fff', 'X'), y: () => circ('#e6b92e', '#2a2208', 'Y'),
      l: () => pill('#c9ccd8', SK, 'LB', 40, 14), r: () => pill('#c9ccd8', SK, 'RB', 40, 14), zl: () => pill('#c9ccd8', SK, 'LT', 40, 14), zr: () => pill('#c9ccd8', SK, 'RT', 40, 14),
      start: () => svg(32, `<circle cx="16" cy="16" r="14" fill="${SW}"/><path d="M9 11h14M9 16h14M9 21h14" stroke="${SK}" stroke-width="2.6" stroke-linecap="round"/>`),
      select: () => svg(32, `<circle cx="16" cy="16" r="14" fill="${SW}"/><rect x="9" y="9" width="10" height="10" rx="1.6" fill="none" stroke="${SK}" stroke-width="2.2"/><rect x="13" y="13" width="10" height="10" rx="1.6" fill="${SW}" stroke="${SK}" stroke-width="2.2"/>`),
      dpad: sw.dpad, stick: sw.stick
    };
    const ps = {
      accept: () => circ('#2c3350', '#8fb4ff', '✕'), back: () => circ('#2c3350', '#ff8a8a', '○'), x: () => circ('#2c3350', '#ff9ad5', '□'), y: () => circ('#2c3350', '#7ee3b4', '△'),
      l: () => pill('#c9ccd8', SK, 'L1', 40, 14), r: () => pill('#c9ccd8', SK, 'R1', 40, 14), zl: () => pill('#c9ccd8', SK, 'L2', 40, 14), zr: () => pill('#c9ccd8', SK, 'R2', 40, 14),
      start: () => pill('#c9ccd8', SK, 'OPT', 46, 12), select: () => pill('#c9ccd8', SK, 'CRE', 46, 12), dpad: sw.dpad, stick: sw.stick
    };
    return { nintendo: sw, xbox: xb, ps };
  })();

  /* ---------------- focus manager (spatial navigation) ---------------- */
  const Focus = {
    root: null, el: null,
    items() { return this.root ? [...this.root.querySelectorAll('[data-f]')].filter((e) => !e.disabled && !e.classList.contains('disabled') && e.offsetParent !== null) : []; },
    focus(el, quiet) {
      if (!el) return;
      if (this.el && this.el !== el) this.el.classList.remove('focus');
      const changed = this.el !== el; this.el = el; el.classList.add('focus');
      if (!quiet && changed) Sfx.play('nav');
      if (el.scrollIntoView) el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      if (el._onFocus) el._onFocus();
    },
    clear() { if (this.el) this.el.classList.remove('focus'); this.el = null; },
    first(sel) { const it = this.items(); this.focus((sel && it.find((e) => e.matches(sel))) || it[0], true); },
    move(dir) {
      const items = this.items();
      if (!items.length) return false;
      if (!this.el || !items.includes(this.el)) { this.focus(items[0]); return true; }
      const r = this.el.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      let best = null, bs = Infinity;
      for (const it of items) {
        if (it === this.el) continue;
        const b = it.getBoundingClientRect(), x = b.left + b.width / 2 - cx, y = b.top + b.height / 2 - cy;
        let main, cross;
        if (dir === 'right') { if (x <= 6) continue; main = x; cross = Math.abs(y); }
        else if (dir === 'left') { if (x >= -6) continue; main = -x; cross = Math.abs(y); }
        else if (dir === 'down') { if (y <= 6) continue; main = y; cross = Math.abs(x); }
        else { if (y >= -6) continue; main = -y; cross = Math.abs(x); }
        const s = main + cross * 2.4; if (s < bs) { bs = s; best = it; }
      }
      if (best) { this.focus(best); return true; }
      return false;
    },
    activate() { if (this.el) { Sfx.play('confirm'); this.el.click(); } },
    adjust(d) { if (this.el && this.el._adj) { this.el._adj(d); return true; } return false; }
  };

  /* ---------------- UI manager ---------------- */
  const UI = {
    stage: null, screens: {}, cur: null, curName: null, curParams: null, stack: [], dialogs: [], toastT: 0, unlocked: false,
    Focus, h, esc, pieceSvg,

    init() {
      this.stage = document.getElementById('stage'); this.overlays = document.getElementById('overlays');
      this.promptsEl = document.getElementById('prompts'); this.toastEl = document.getElementById('toast');
      const fit = () => { const s = Math.min(innerWidth / 1280, innerHeight / 720); this.stage.style.transform = `translate(-50%,-50%) scale(${s})`; };
      addEventListener('resize', fit); fit();
      Input.push((a, src) => this.route(a, src));
      Input.listeners.push(() => this.renderPrompts());
      Input.padEvents.push((type, pad) => {
        this.renderPrompts();
        if (type === 'connected') { this.toast(`Controller connected: ${pad.name}`, 'good', 2600); Sfx.play('confirm'); Input.rumble(0.5, 0.5, 220); }
        else this.toast(`Controller disconnected${pad ? ': ' + pad.name : ''} — keyboard and touch still work`, 'bad', 3200);
      });
      this.stage.addEventListener('pointermove', (e) => {
        const el = e.target.closest && e.target.closest('[data-f]');
        if (el && el !== Focus.el && e.pointerType === 'mouse') Focus.focus(el, true);
      });
      this.promptsEl.addEventListener('click', (e) => { const p = e.target.closest('.p'); if (p) this.route(p.dataset.a, 'ptr'); });
      this.stage.addEventListener('pointerdown', (e) => {
        this.unlock(); const b = e.target.closest && e.target.closest('.btn'); if (!b || Store.settings.reduceMotion || Store.settings.fx === 'off') return;
        const r = b.getBoundingClientRect(), sc = r.width / b.offsetWidth || 1, d = Math.max(r.width, r.height) / sc * 2.2, i = document.createElement('i'); i.className = 'rip';
        i.style.cssText = `width:${d}px;height:${d}px;left:${(e.clientX - r.left) / sc - d / 2}px;top:${(e.clientY - r.top) / sc - d / 2}px`; b.appendChild(i); setTimeout(() => i.remove(), 650);
      }, true);
      Store.on('settings', () => this.applySettings()); this.applySettings();
    },
    unlock() { if (!this.unlocked) { this.unlocked = Sfx.unlock(); } else Sfx.unlock(); },
    applySettings() {
      const s = Store.settings;
      this.stage.dataset.theme = s.theme;
      this.stage.style.fontSize = { normal: 16, large: 18, xl: 20 }[s.textSize] + 'px';
      this.stage.classList.toggle('reduce-motion', !!s.reduceMotion);
      Input.layout = s.layout; Input.vibration = s.vibration !== false; Sfx.configure(s); this.renderPrompts();
    },

    register(name, screen) {
      screen.el = h(`<section class="screen" id="s-${name}"></section>`);
      document.getElementById('screens').appendChild(screen.el);
      this.screens[name] = screen; if (screen.init) screen.init(screen.el);
    },
    show(name, params) {
      const s = this.screens[name];
      if (this.cur) { if (this.cur.leave) this.cur.leave(); this.cur.el.classList.remove('active'); }
      this.cur = s; this.curName = name; this.curParams = params;
      Focus.clear(); Focus.root = s.el; s.el.classList.add('active');
      if (s.enter) s.enter(params);
      this.renderPrompts();
    },
    go(name, params, opts) {
      if (this.cur && !(opts && opts.replace)) this.stack.push({ name: this.curName, params: this.curParams });
      this.show(name, params);
    },
    back() {
      const prev = this.stack.pop();
      if (prev) { Sfx.play('back'); this.show(prev.name, prev.params); }
    },
    home() { this.stack = []; this.show('menu'); },

    /* ---- input routing ---- */
    route(a) {
      this.unlock(); this.pressFx(a);
      const dir = a === 'up' || a === 'down' || a === 'left' || a === 'right';
      if (this.dialogs.length) {
        const d = this.dialogs[this.dialogs.length - 1];
        if (d.onAction && d.onAction(a) === true) return true;
        if (dir) { if (!(a === 'left' || a === 'right') || !Focus.adjust(a === 'left' ? -1 : 1)) Focus.move(a); }
        else if (a === 'accept') Focus.activate();
        else if (a === 'back' && d.cancel != null) { Sfx.play('back'); d.close(d.cancel); }
        return true;
      }
      const s = this.cur; if (!s) return true;
      if (s.action && s.action(a) === true) return true;
      if (dir) { if ((a === 'left' || a === 'right') && Focus.adjust(a === 'left' ? -1 : 1)) return true; Focus.move(a); }
      else if (a === 'accept') Focus.activate();
      else if (a === 'back') this.back();
      return true;
    },

    /* ---- dialogs ---- */
    dialog(o) {
      return new Promise((resolve) => {
        const back = h(`<div class="dlg-back"><div class="dlg panel ${o.cls || ''}"><h2>${esc(o.title || '')}</h2><div class="body"></div><div class="btns ${o.row ? 'row' : ''}"></div></div></div>`);
        const body = back.querySelector('.body'); if (o.html) body.innerHTML = o.html; else if (o.text) body.textContent = o.text; else body.remove();
        const btns = back.querySelector('.btns'), prevRoot = Focus.root, prevEl = Focus.el;
        const d = { el: back, cancel: o.cancel == null ? null : o.cancel, onAction: o.onAction };
        d.close = (id) => {
          const i = this.dialogs.indexOf(d); if (i < 0) return; this.dialogs.splice(i, 1); back.remove();
          Focus.root = prevRoot; if (prevEl && prevEl.isConnected) Focus.focus(prevEl, true); this.renderPrompts(); resolve(id);
        };
        (o.buttons || []).forEach((b) => {
          const el = h(`<button class="btn ${b.primary ? 'primary' : ''} ${b.danger ? 'danger' : ''}" data-f>${b.html || esc(b.label)}${b.sub ? `<span class="sub">${esc(b.sub)}</span>` : ''}</button>`);
          el.addEventListener('click', () => d.close(b.id)); btns.appendChild(el); el._id = b.id;
        });
        this.dialogs.push(d); this.overlays.appendChild(back); Focus.root = back; Focus.clear();
        const items = Focus.items(); Focus.focus(items.find((e) => e._id === o.focus) || items.find((e) => e.classList.contains('primary')) || items[0], true);
        d.focusId = (id) => { const t = Focus.items().find((e) => e._id === id); if (t) Focus.focus(t); };
        if (o.onOpen) o.onOpen(d); this.renderPrompts();
      });
    },
    confirm(title, text, yes, danger) {
      return this.dialog({ title, text, cancel: 'no', buttons: [{ id: 'yes', label: yes || 'Confirm', primary: !danger, danger }, { id: 'no', label: 'Cancel' }], focus: 'no' }).then((r) => r === 'yes');
    },

    /* ---- toast & prompts ---- */
    toast(text, kind, ms) {
      const t = this.toastEl; t.textContent = text; t.className = 'show ' + (kind || '');
      clearTimeout(this.toastT); this.toastT = setTimeout(() => t.classList.remove('show'), ms || 2200);
    },
    confetti() {
      if (Store.settings.reduceMotion) return;
      const box = h('<div class="confetti"></div>'), cols = ['#f2c65c', '#ffe3a0', '#79c4ff', '#6fdca0', '#ff8fa3', '#ffffff'];
      for (let i = 0; i < 90; i++) {
        const c = document.createElement('i'); c.style.left = Math.random() * 100 + '%'; c.style.background = cols[i % cols.length];
        c.style.setProperty('--dx', (Math.random() * 240 - 120) + 'px'); c.style.setProperty('--rot', (Math.random() * 900 - 450) + 'deg');
        c.style.animationDuration = (1.8 + Math.random() * 1.8) + 's'; c.style.animationDelay = (Math.random() * 0.5) + 's'; box.appendChild(c);
      }
      this.stage.appendChild(box); setTimeout(() => box.remove(), 4500);
    },
    /** Inline HTML for a button prompt: a vector icon in the active style (+ a small keycap while the keyboard is in use). */
    icon(a) {
      const st = Input.style(), f = (Icons[st] || Icons.nintendo)[a === 'dpad' ? 'dpad' : a];
      const kbd = Input.device === 'kb' || Input.device === 'mouse' || Input.device === 'touch';
      const key = kbd && a !== 'dpad' ? `<span class="kc">${esc(Input.keyLabel(a))}</span>` : (kbd && a === 'dpad' ? '<span class="kc">←↑↓→</span>' : '');
      return `<span class="bi ${st}" title="${esc(Input.glyph(a))}">${f ? f() : esc(Input.glyph(a))}${key}</span>`;
    },
    glyph(a) { return this.icon(a); },
    /** Brief "button pressed" feedback on the matching footer prompt. */
    pressFx(a) {
      const el = this.promptsEl && this.promptsEl.querySelector(`.p[data-a="${a}"]`); if (!el) return;
      el.classList.remove('hit'); void el.offsetWidth; el.classList.add('hit');
    },
    renderPrompts() {
      if (!this.promptsEl) return;
      let list;
      if (this.dialogs.length) list = [['dpad', 'Move'], ['accept', 'OK']].concat(this.dialogs[this.dialogs.length - 1].cancel != null ? [['back', 'Back']] : []);
      else list = (this.cur && this.cur.prompts) ? this.cur.prompts() : [['dpad', 'Move'], ['accept', 'OK'], ['back', 'Back']];
      if (this.cur && this.cur.glyphs) this.cur.glyphs();
      const chip = Input.pad ? `<span class="padchip" title="${esc(Input.pad.id)}"><svg viewBox="0 0 32 20" width="26" height="16"><rect x="1" y="3" width="30" height="15" rx="7.5" fill="currentColor"/><circle cx="9" cy="10.5" r="3" fill="#10142a"/><circle cx="23" cy="8" r="1.7" fill="#10142a"/><circle cx="23" cy="13" r="1.7" fill="#10142a"/></svg>${esc(Input.pad.name)}</span>` : '';
      this.promptsEl.innerHTML = chip + list.map(([a, l]) => `<span class="p" data-a="${a === 'dpad' ? 'noop' : a}">${this.icon(a)}<span class="pl">${esc(l)}</span></span>`).join('');
    }
  };
  root.ChessUI = UI;
})(typeof self !== 'undefined' ? self : this);
