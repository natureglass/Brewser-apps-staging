/* ==========================================================================
   state.js — Settings, progress and saved game (persisted in localStorage,
   with an in-memory fallback) plus a tiny event bus. No DOM.
   Porting note: replace `Storage` with the Switch save-data API (nn::fs).
   ========================================================================== */
(function (root) {
  'use strict';
  const KEY = 'royal-gambit-chess/v1';
  const DEFAULTS = {
    settings: {
      sfx: true, music: true, volume: 70, theme: 'walnut', legal: true, coords: true, lastMove: true,
      undo: true, layout: 'nintendo', textSize: 'normal', reduceMotion: false, autoFlip: false, fx: 'full', vibration: true
    },
    progress: { puzzles: {}, stats: {} },
    savedGame: null,
    botPrefs: { level: 'intermediate', color: 'white' }
  };
  const clone = (o) => JSON.parse(JSON.stringify(o));

  const Storage = {
    mem: null,
    load() {
      try { const raw = root.localStorage.getItem(KEY); if (raw) return JSON.parse(raw); } catch (e) { /* ignore */ }
      return this.mem ? clone(this.mem) : null;
    },
    save(data) {
      this.mem = clone(data);
      try { root.localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { /* ignore */ }
    }
  };

  const listeners = {};
  const Store = {
    data: clone(DEFAULTS),
    init() {
      const saved = Storage.load();
      if (saved) {
        this.data = {
          settings: Object.assign({}, DEFAULTS.settings, saved.settings),
          progress: Object.assign({ puzzles: {}, stats: {} }, saved.progress),
          savedGame: saved.savedGame || null,
          botPrefs: Object.assign({}, DEFAULTS.botPrefs, saved.botPrefs)
        };
      }
    },
    persist() { Storage.save(this.data); },
    get settings() { return this.data.settings; },
    set(key, value) { this.data.settings[key] = value; this.persist(); this.emit('settings', key, value); },
    on(evt, fn) { (listeners[evt] = listeners[evt] || []).push(fn); },
    emit(evt, ...a) { (listeners[evt] || []).forEach((f) => f(...a)); },

    /* ---- puzzles ---- */
    puzzleRec(id) { return this.data.progress.puzzles[id] || { status: 'new', stars: 0, attempts: 0 }; },
    recordPuzzle(id, patch) {
      const rec = Object.assign(this.puzzleRec(id), patch);
      this.data.progress.puzzles[id] = rec; this.persist(); return rec;
    },
    totalStars(ids) { return ids.reduce((n, id) => n + (this.puzzleRec(id).stars || 0), 0); },

    /* ---- stats ---- */
    recordResult(level, result) { // result: 'win' | 'loss' | 'draw'
      const s = this.data.progress.stats[level] || { win: 0, loss: 0, draw: 0 };
      s[result]++; this.data.progress.stats[level] = s; this.persist();
    },
    stats(level) { return this.data.progress.stats[level] || { win: 0, loss: 0, draw: 0 }; },

    /* ---- saved game ---- */
    saveGame(g) { this.data.savedGame = g; this.persist(); },
    clearGame() { this.data.savedGame = null; this.persist(); },
    setBotPrefs(p) { Object.assign(this.data.botPrefs, p); this.persist(); },
    resetProgress() { this.data.progress = { puzzles: {}, stats: {} }; this.data.savedGame = null; this.persist(); this.emit('reset'); }
  };

  root.ChessStore = Store;
})(typeof self !== 'undefined' ? self : this);
