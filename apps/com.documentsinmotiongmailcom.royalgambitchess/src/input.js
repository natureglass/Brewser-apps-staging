/* ==========================================================================
   input.js — Unified input layer. Keyboard, Gamepad API (Switch Pro / Joy-Con /
   Xbox style pads) and pointer all become the same abstract ACTIONS:
     up down left right  accept back  x y  l r  zl zr  start select
   Everything above this layer only ever sees actions, never raw devices.
   Porting note: on Switch, feed `Input.emit(action)` from nn::hid instead.
   ========================================================================== */
(function (root) {
  'use strict';
  const KEYMAP = {
    ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
    w: 'up', s: 'down', a: 'left', d: 'right', W: 'up', S: 'down', A: 'left', D: 'right',
    Enter: 'accept', ' ': 'accept', Escape: 'back', Backspace: 'back',
    x: 'x', X: 'x', y: 'y', Y: 'y', q: 'l', Q: 'l', PageUp: 'l', e: 'r', E: 'r', PageDown: 'r',
    z: 'zl', Z: 'zl', c: 'zr', C: 'zr', p: 'start', P: 'start', m: 'select', M: 'select', h: 'select', H: 'select', '?': 'select'
  };
  // Standard-mapping button indices -> action. Nintendo layout puts A on the RIGHT face button.
  const PAD_NINTENDO = { 1: 'accept', 0: 'back', 3: 'x', 2: 'y', 4: 'l', 5: 'r', 6: 'zl', 7: 'zr', 8: 'select', 9: 'start', 12: 'up', 13: 'down', 14: 'left', 15: 'right' };
  const PAD_XBOX = { 0: 'accept', 1: 'back', 2: 'x', 3: 'y', 4: 'l', 5: 'r', 6: 'zl', 7: 'zr', 8: 'select', 9: 'start', 12: 'up', 13: 'down', 14: 'left', 15: 'right' };
  const REPEATABLE = { up: 1, down: 1, left: 1, right: 1, l: 0, r: 0 };

  const Input = {
    handlers: [], device: 'kb', layout: 'nintendo', held: {}, locked: false,
    listeners: [], padEvents: [], pad: null, vibration: true,
    /** Detect the controller family from its Gamepad.id string. */
    kindOf(id) {
      const s = String(id || '').toLowerCase();
      if (/pro controller|joy-?con|nintendo|switch|057e/.test(s)) return 'nintendo';
      if (/dualshock|dualsense|playstation|054c|wireless controller/.test(s)) return 'ps';
      if (/xbox|xinput|045e|microsoft/.test(s)) return 'xbox';
      return 'generic';
    },
    /** Effective button style: 'nintendo' | 'xbox' | 'ps' (settings.layout may be 'auto'). */
    style() {
      if (this.layout === 'auto') { const k = this.pad ? this.pad.kind : 'nintendo'; return k === 'generic' ? 'nintendo' : k; }
      return this.layout === 'xbox' ? 'xbox' : 'nintendo';
    },
    /** Vibrate the active controller (no-op when unsupported or turned off). */
    rumble(strong, weak, ms) {
      if (!this.vibration || !this.pad) return;
      try {
        const pads = navigator.getGamepads ? navigator.getGamepads() : [];
        for (const p of pads) {
          if (!p || !p.connected) continue; const a = p.vibrationActuator || (p.hapticActuators && p.hapticActuators[0]);
          if (!a) continue;
          if (a.playEffect) a.playEffect('dual-rumble', { startDelay: 0, duration: ms, weakMagnitude: weak, strongMagnitude: strong }).catch(() => {});
          else if (a.pulse) a.pulse(Math.max(strong, weak), ms);
        }
      } catch (e) { /* ignore */ }
    },
    /** Push a handler; the top (last) handler gets actions first. Return true to consume. */
    push(fn) { this.handlers.push(fn); return fn; },
    pop(fn) { const i = this.handlers.lastIndexOf(fn); if (i >= 0) this.handlers.splice(i, 1); },
    emit(action, src) {
      if (this.locked) return;
      for (let i = this.handlers.length - 1; i >= 0; i--) if (this.handlers[i](action, src) !== false) return;
    },
    setDevice(d) { if (this.device !== d) { this.device = d; this.listeners.forEach((f) => f(d)); } },

    init() {
      root.addEventListener('keydown', (e) => {
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        const a = KEYMAP[e.key]; if (!a) return;
        e.preventDefault(); this.setDevice('kb');
        this.emit(a, 'kb');
      });
      root.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') this.setDevice('mouse'); }, { passive: true });
      root.addEventListener('pointerdown', (e) => this.setDevice(e.pointerType === 'touch' ? 'touch' : 'mouse'), { passive: true });
      root.addEventListener('gamepadconnected', (e) => {
        this.pad = { id: e.gamepad.id, kind: this.kindOf(e.gamepad.id), name: this.prettyName(e.gamepad.id) };
        this.setDevice('pad'); this.padEvents.forEach((f) => f('connected', this.pad));
      });
      root.addEventListener('gamepaddisconnected', (e) => {
        const any = (navigator.getGamepads ? [...navigator.getGamepads()] : []).some((p) => p && p.connected && p.index !== e.gamepad.index);
        if (!any) { const old = this.pad; this.pad = null; if (this.device === 'pad') this.setDevice('kb'); this.padEvents.forEach((f) => f('disconnected', old)); }
      });
      // A pad that was already connected before the page loaded only shows up after its first button press.
      (navigator.getGamepads ? [...navigator.getGamepads()] : []).forEach((p) => { if (p && p.connected && !this.pad) this.pad = { id: p.id, kind: this.kindOf(p.id), name: this.prettyName(p.id) }; });
      this.pollLoop();
    },

    prettyName(id) {
      const s = String(id || 'Controller').replace(/\s*\(.*?(vendor|STANDARD|Product).*?\)\s*/gi, ' ').replace(/\s+/g, ' ').trim();
      if (/pro controller/i.test(id)) return 'Pro Controller';
      if (/joy-?con/i.test(id)) return /\(L\)/.test(id) ? 'Joy-Con (L)' : /\(R\)/.test(id) ? 'Joy-Con (R)' : 'Joy-Con';
      return s.length > 28 ? s.slice(0, 26) + '…' : s || 'Controller';
    },

    /* Gamepad polling with auto-repeat for the D-Pad and left stick. */
    padState: {}, pollLoop() {
      const tick = (now) => {
        const pads = (navigator.getGamepads ? navigator.getGamepads() : []) || [];
        for (const pad of pads) {
          if (!pad || !pad.connected) continue;
          if (!this.pad) { this.pad = { id: pad.id, kind: this.kindOf(pad.id), name: this.prettyName(pad.id) }; }
          const map = this.style() === 'nintendo' ? PAD_NINTENDO : PAD_XBOX, down = {};
          pad.buttons.forEach((b, i) => { if (b.pressed && map[i]) down[map[i]] = true; });
          const ax = pad.axes[0] || 0, ay = pad.axes[1] || 0;
          if (pad.mapping !== 'standard' && pad.axes.length > 9) { const hat = pad.axes[9]; // some browsers expose the D-Pad of non-standard pads as a hat axis
            if (hat > -1.1 && hat < 1.2) { if (Math.abs(hat + 1) < 0.1) down.up = true; else if (Math.abs(hat + 0.43) < 0.1) down.right = true; else if (Math.abs(hat - 0.14) < 0.1) down.down = true; else if (Math.abs(hat - 0.71) < 0.1) down.left = true; } }
          if (ax < -0.55) down.left = true; if (ax > 0.55) down.right = true;
          if (ay < -0.55) down.up = true; if (ay > 0.55) down.down = true;
          const st = this.padState[pad.index] || (this.padState[pad.index] = {});
          for (const a of ['up', 'down', 'left', 'right', 'accept', 'back', 'x', 'y', 'l', 'r', 'zl', 'zr', 'start', 'select']) {
            if (down[a]) {
              if (!st[a]) { st[a] = { t: now, n: 0 }; this.setDevice('pad'); this.emit(a, 'pad'); }
              else if (REPEATABLE[a] && now - st[a].t > (st[a].n === 0 ? 380 : 110)) { st[a].t = now; st[a].n++; this.emit(a, 'pad'); }
            } else st[a] = null;
          }
        }
        root.requestAnimationFrame(tick);
      };
      root.requestAnimationFrame(tick);
    },

    /** Plain-text label for an action in the current button style (used for tooltips / fallbacks). */
    glyph(action) {
      const sw = { accept: 'A', back: 'B', x: 'X', y: 'Y', l: 'L', r: 'R', zl: 'ZL', zr: 'ZR', start: '+', select: '−', dpad: '✥', stick: 'L' };
      const xbox = { accept: 'A', back: 'B', x: 'X', y: 'Y', l: 'LB', r: 'RB', zl: 'LT', zr: 'RT', start: '☰', select: '⧉', dpad: '✥' };
      const ps = { accept: '✕', back: '○', x: '□', y: '△', l: 'L1', r: 'R1', zl: 'L2', zr: 'R2', start: 'Options', select: 'Create', dpad: '✥' };
      const st = this.style(); return ((st === 'xbox' ? xbox : st === 'ps' ? ps : sw)[action]) || action;
    },
    /** Keyboard key that triggers an action. */
    keyLabel(action) {
      return { accept: 'Enter', back: 'Esc', x: 'X', y: 'Y', l: 'Q', r: 'E', zl: 'Z', zr: 'C', start: 'P', select: 'M', dpad: '↑↓←→' }[action] || action;
    }
  };
  root.ChessInput = Input;
})(typeof self !== 'undefined' ? self : this);
