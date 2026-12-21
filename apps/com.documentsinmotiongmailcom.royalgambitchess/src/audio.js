/* ==========================================================================
   audio.js — Fully synthesised sound effects + generative ambient music.
   No audio files. Everything goes through one master gain, so it can be muted.
   Porting note: keep the `Sfx.play(name)` names as "sound hooks" and map each
   to a sound bank (e.g. Wwise / FMOD / nn::audio) on the Switch.
   ========================================================================== */
(function (root) {
  'use strict';
  const Sfx = {
    ctx: null, master: null, sfxBus: null, musicBus: null, noise: null,
    sfxOn: true, musicOn: true, volume: 0.7, musicTimer: null, musicStep: 0, nextTime: 0,

    /** Must be called from a user gesture (key/button/click) at least once. */
    unlock() {
      if (!this.ctx) {
        const AC = root.AudioContext || root.webkitAudioContext;
        if (!AC) return false;
        try { this.ctx = new AC(); } catch (e) { return false; }
        this.master = this.ctx.createGain(); this.master.connect(this.ctx.destination);
        this.sfxBus = this.ctx.createGain(); this.sfxBus.connect(this.master);
        this.musicBus = this.ctx.createGain(); this.musicBus.gain.value = 0.16; this.musicBus.connect(this.master);
        const len = this.ctx.sampleRate * 0.5, buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate), d = buf.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
        this.noise = buf; this.applyVolume();
      }
      if (this.ctx.state === 'suspended') this.ctx.resume();
      if (this.musicOn) this.startMusic();
      return true;
    },
    configure(s) {
      this.sfxOn = !!s.sfx; this.volume = s.volume / 100;
      if (this.musicOn !== !!s.music) { this.musicOn = !!s.music; this.musicOn ? this.startMusic() : this.stopMusic(); }
      this.applyVolume();
    },
    applyVolume() { if (this.master) this.master.gain.value = this.volume; },

    /* ---- building blocks ---- */
    tone(freq, dur, type, vol, delay, slideTo, bus) {
      if (!this.ctx) return;
      const t = this.ctx.currentTime + (delay || 0), o = this.ctx.createOscillator(), g = this.ctx.createGain();
      o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t);
      if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol || 0.3, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(bus || this.sfxBus); o.start(t); o.stop(t + dur + 0.02);
    },
    burst(freq, q, dur, vol, delay) {
      if (!this.ctx) return;
      const t = this.ctx.currentTime + (delay || 0), s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
      s.buffer = this.noise; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
      g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      s.connect(f); f.connect(g); g.connect(this.sfxBus); s.start(t); s.stop(t + dur + 0.02);
    },
    arp(notes, step, type, vol, dur) { notes.forEach((n, i) => this.tone(n, dur || 0.35, type || 'triangle', vol || 0.22, i * step)); },

    /* ---- public hooks ---- */
    play(name) {
      if (!this.sfxOn || !this.ctx) return;
      const N = { C4: 261.6, D4: 293.7, E4: 329.6, F4: 349.2, G4: 392, A4: 440, B4: 493.9, C5: 523.3, D5: 587.3, E5: 659.3, G5: 784, A5: 880, C6: 1046.5, E6: 1318.5 };
      switch (name) {
        case 'move': this.burst(1400, 2, 0.05, 0.5); this.tone(190, 0.09, 'sine', 0.35, 0, 90); break;
        case 'capture': this.burst(800, 1.2, 0.11, 0.8); this.tone(150, 0.16, 'triangle', 0.5, 0, 55); this.burst(1800, 3, 0.04, 0.4, 0.05); break;
        case 'castle': this.play('move'); setTimeout(() => this.play('move'), 110); break;
        case 'check': this.tone(660, 0.12, 'square', 0.12); this.tone(880, 0.22, 'square', 0.12, 0.1); break;
        case 'promote': this.arp([N.C5, N.E5, N.G5, N.C6], 0.07, 'triangle', 0.2, 0.3); break;
        case 'start': this.tone(N.G4, 0.18, 'triangle', 0.25); this.tone(N.C5, 0.35, 'triangle', 0.25, 0.14); break;
        case 'win': this.arp([N.C5, N.E5, N.G5, N.C6, N.E6], 0.11, 'triangle', 0.22, 0.6); this.tone(N.C5, 0.9, 'sine', 0.18, 0.5); this.tone(N.G5, 0.9, 'sine', 0.14, 0.5); break;
        case 'lose': this.arp([N.A4, N.F4, N.D4, 220], 0.2, 'sawtooth', 0.09, 0.5); break;
        case 'draw': this.tone(N.G4, 0.3, 'triangle', 0.22); this.tone(N.G4, 0.5, 'triangle', 0.22, 0.25); break;
        case 'solved': this.arp([N.E5, N.G5, N.C6, N.E6, N.G5, N.C6, N.E6], 0.06, 'sine', 0.2, 0.4); break;
        case 'wrong': this.tone(130, 0.22, 'sawtooth', 0.18, 0, 90); this.tone(98, 0.25, 'sawtooth', 0.16, 0.1, 70); break;
        case 'select': this.tone(520, 0.07, 'triangle', 0.18, 0, 820); break;
        case 'deselect': this.tone(500, 0.07, 'triangle', 0.14, 0, 300); break;
        case 'nav': this.tone(980, 0.03, 'square', 0.04); break;
        case 'cursor': this.tone(760, 0.025, 'triangle', 0.07); break;
        case 'confirm': this.tone(520, 0.06, 'triangle', 0.2); this.tone(780, 0.1, 'triangle', 0.2, 0.05); break;
        case 'back': this.tone(520, 0.08, 'triangle', 0.16, 0, 300); break;
        case 'hint': this.tone(N.E6, 0.5, 'sine', 0.16); this.tone(N.A5, 0.6, 'sine', 0.12, 0.08); break;
        case 'error': this.tone(180, 0.1, 'square', 0.1); break;
        /* --- impact family (capture / check / mate) --- */
        case 'capture-s': this.burst(900, 1.2, 0.1, 0.85); this.tone(160, 0.15, 'triangle', 0.5, 0, 60); this.burst(2200, 3, 0.04, 0.4, 0.04); break;
        case 'capture-m': this.burst(700, 1, 0.16, 1); this.tone(130, 0.24, 'triangle', 0.6, 0, 45); this.burst(2400, 3, 0.07, 0.5, 0.03); this.tone(520, 0.1, 'square', 0.07, 0.02, 220); break;
        case 'capture-l': this.burst(500, 0.8, 0.28, 1.1); this.tone(100, 0.42, 'sine', 0.75, 0, 32); this.tone(210, 0.2, 'sawtooth', 0.14, 0, 70); this.burst(2600, 2, 0.12, 0.6, 0.02); this.arp([392, 523, 784], 0.05, 'triangle', 0.1, 0.25); break;
        case 'lost-s': this.burst(600, 1, 0.14, 0.9); this.tone(120, 0.22, 'sawtooth', 0.22, 0, 55); this.tone(185, 0.18, 'square', 0.07, 0.03, 90); break;
        case 'lost-m': this.burst(450, 0.9, 0.22, 1.05); this.tone(95, 0.36, 'sawtooth', 0.3, 0, 38); this.tone(155, 0.3, 'square', 0.1, 0.02, 70); this.tone(233, 0.26, 'triangle', 0.08, 0.1, 110); break;
        case 'lost-l': this.burst(380, 0.7, 0.4, 1.2); this.tone(80, 0.6, 'sawtooth', 0.4, 0, 28); this.tone(131, 0.5, 'square', 0.14, 0.02, 55); this.arp([311, 262, 220, 165], 0.09, 'sawtooth', 0.09, 0.3); break;
        case 'shatter': for (let i = 0; i < 6; i++) this.burst(2600 + Math.random() * 3200, 6, 0.05 + Math.random() * 0.05, 0.28, 0.02 + i * 0.035); break;
        case 'whoosh': this.burst(500, 0.6, 0.2, 0.22); this.burst(1300, 0.8, 0.16, 0.12, 0.04); break;
        case 'sparkle': this.arp([N.C6, N.E6, 1568, 2093, 2637], 0.05, 'sine', 0.13, 0.5); this.burst(7000, 8, 0.25, 0.1, 0.05); break;
        case 'checkgive': this.tone(N.A5, 0.09, 'square', 0.1); this.tone(N.E6, 0.22, 'square', 0.1, 0.08); this.burst(3000, 4, 0.08, 0.22, 0.02); break;
        case 'alarm': for (let i = 0; i < 3; i++) { this.tone(740, 0.11, 'square', 0.15, i * 0.2); this.tone(988, 0.11, 'square', 0.15, i * 0.2 + 0.1); } this.tone(70, 0.5, 'sine', 0.35, 0, 40); break;
        case 'mate': this.tone(90, 1.1, 'sine', 0.8, 0, 28); this.burst(300, 0.6, 0.7, 1.2); this.burst(3000, 2, 0.5, 0.4, 0.05); this.arp([196, 233, 277, 330], 0.12, 'sawtooth', 0.11, 0.9); this.tone(55, 1.6, 'triangle', 0.35, 0.1); break;
        case 'draw2': this.tone(N.D4, 0.5, 'sine', 0.2); this.tone(N.A4, 0.7, 'sine', 0.16, 0.15); this.burst(1200, 3, 0.4, 0.07, 0.1); break;
        default: break;
      }
    },

    /* ---- generative ambient music: slow pads + sparse pentatonic plucks ---- */
    startMusic() {
      if (!this.ctx || this.musicTimer) return;
      this.nextTime = this.ctx.currentTime + 0.1;
      this.musicTimer = setInterval(() => this.scheduleMusic(), 300);
    },
    stopMusic() { clearInterval(this.musicTimer); this.musicTimer = null; },
    scheduleMusic() {
      if (!this.ctx) return;
      const chords = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]];  // Am F C G (MIDI)
      const hz = (m) => 440 * Math.pow(2, (m - 69) / 12), BAR = 6;
      while (this.nextTime < this.ctx.currentTime + 1.2) {
        const t = this.nextTime, chord = chords[this.musicStep % 4];
        const delay = t - this.ctx.currentTime;
        chord.forEach((m, i) => {
          [-4, 4].forEach((det) => {
            const o = this.ctx.createOscillator(), g = this.ctx.createGain(), f = this.ctx.createBiquadFilter();
            o.type = 'triangle'; o.frequency.value = hz(m + (i === 0 ? -12 : 0)); o.detune.value = det;
            f.type = 'lowpass'; f.frequency.value = 900;
            g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.22, t + 1.6); g.gain.linearRampToValueAtTime(0.0001, t + BAR + 0.6);
            o.connect(f); f.connect(g); g.connect(this.musicBus); o.start(t); o.stop(t + BAR + 0.7);
          });
        });
        const scale = [69, 72, 74, 76, 79, 81, 84];
        for (let k = 0; k < 4; k++) if (Math.random() < 0.7) this.tone(hz(scale[Math.floor(Math.random() * scale.length)]), 1.8, 'sine', 0.35, delay + 0.8 + k * 1.4 + Math.random() * 0.4, null, this.musicBus);
        this.nextTime += BAR; this.musicStep++;
      }
    }
  };
  root.ChessSfx = Sfx;
})(typeof self !== 'undefined' ? self : this);
