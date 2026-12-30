/* Web Audio sound for Sugar Crumbs. Everything is synthesized; nothing is downloaded.
   The AudioContext is created on the first tap or key press, as browsers require. */
(function () {
  "use strict";

  const store = {
    get(key, fallback) {
      try { const v = localStorage.getItem(key); return v === null ? fallback : v; } catch (e) { return fallback; }
    },
    set(key, value) { try { localStorage.setItem(key, value); } catch (e) { /* private mode */ } },
  };

  const Sound = {
    ctx: null,
    master: null,
    noise: null,
    muted: store.get("sc_muted", "0") === "1",
    volume: Number(store.get("sc_volume", "0.7")),
    lastCrack: 0,

    unlock() {
      if (this.ctx) {
        if (this.ctx.state === "suspended") this.ctx.resume();
        return;
      }
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      this.ctx = new Ctx();
      this.master = this.ctx.createGain();
      this.master.connect(this.ctx.destination);
      this.applyGain();
      // One second of white noise, reused for every crack with a random offset.
      const len = this.ctx.sampleRate;
      this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = this.noise.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    },

    applyGain() {
      if (!this.master) return;
      const target = this.muted ? 0 : this.volume * 0.9;
      this.master.gain.setTargetAtTime(target, this.ctx.currentTime, 0.02);
    },
    setVolume(v) { this.volume = Math.min(1, Math.max(0, v)); store.set("sc_volume", String(this.volume)); this.applyGain(); },
    setMuted(m) { this.muted = m; store.set("sc_muted", m ? "1" : "0"); this.applyGain(); },
    ready() { return this.ctx && this.ctx.state === "running" && !this.muted && this.volume > 0; },

    env(gainNode, t, peak, attack, decay) {
      gainNode.gain.setValueAtTime(0.0001, t);
      gainNode.gain.exponentialRampToValueAtTime(peak, t + attack);
      gainNode.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
    },

    tone(type, f0, f1, t, dur, peak) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(f0, t);
      if (f1 !== f0) osc.frequency.exponentialRampToValueAtTime(f1, t + dur);
      this.env(g, t, peak, 0.005, dur);
      osc.connect(g).connect(this.master);
      osc.start(t);
      osc.stop(t + dur + 0.05);
    },

    /* One cookie crack: a short noise burst through a random band-pass, plus a low "body" thud. */
    crack(when = 0) {
      if (!this.ready()) return;
      const t = this.ctx.currentTime + when;
      const dur = 0.03 + Math.random() * 0.06;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noise;
      src.playbackRate.value = 0.8 + Math.random() * 0.6;
      const band = this.ctx.createBiquadFilter();
      band.type = "bandpass";
      band.frequency.value = 1400 + Math.random() * 3600;
      band.Q.value = 0.7 + Math.random() * 2.5;
      const high = this.ctx.createBiquadFilter();
      high.type = "highpass";
      high.frequency.value = 500 + Math.random() * 400;
      const g = this.ctx.createGain();
      this.env(g, t, 0.35 + Math.random() * 0.35, 0.002, dur);
      src.connect(band).connect(high).connect(g).connect(this.master);
      src.start(t, Math.random() * 0.8, dur + 0.05);

      const body = this.ctx.createBufferSource();
      body.buffer = this.noise;
      const low = this.ctx.createBiquadFilter();
      low.type = "lowpass";
      low.frequency.value = 300 + Math.random() * 300;
      const bg = this.ctx.createGain();
      this.env(bg, t, 0.25, 0.002, 0.05);
      body.connect(low).connect(bg).connect(this.master);
      body.start(t, Math.random() * 0.8, 0.08);
    },

    /* Several cracks spread over ~80 ms; capped so big clears do not get loud or heavy. */
    crunch(count) {
      const n = Math.min(count, 6);
      for (let i = 0; i < n; i++) this.crack(i * 0.012 + Math.random() * 0.03);
    },

    swap() {
      if (!this.ready()) return;
      const t = this.ctx.currentTime;
      this.tone("sine", 420, 760, t, 0.09, 0.22);
      this.tone("triangle", 840, 1100, t + 0.04, 0.07, 0.08);
    },

    invalid() {
      if (!this.ready()) return;
      const t = this.ctx.currentTime;
      this.tone("square", 220, 170, t, 0.08, 0.07);
      this.tone("square", 180, 120, t + 0.1, 0.12, 0.07);
    },

    combo(level) {
      if (!this.ready()) return;
      const scale = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.7];
      const t = this.ctx.currentTime;
      const top = Math.min(level + 1, scale.length);
      for (let i = 0; i < top; i++) this.tone("triangle", scale[i], scale[i], t + i * 0.055, 0.18, 0.12);
    },

    /* Whoosh for striped/stuffed/rainbow cookies: noise through a sweeping band-pass. */
    special(kind) {
      if (!this.ready()) return;
      const t = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noise;
      const band = this.ctx.createBiquadFilter();
      band.type = "bandpass";
      band.Q.value = 4;
      const up = kind === "rainbow" || kind === "all";
      band.frequency.setValueAtTime(up ? 400 : 2400, t);
      band.frequency.exponentialRampToValueAtTime(up ? 5000 : 300, t + 0.35);
      const g = this.ctx.createGain();
      this.env(g, t, 0.5, 0.02, 0.35);
      src.connect(band).connect(g).connect(this.master);
      src.start(t, 0, 0.45);
      if (kind === "bomb") this.tone("sine", 120, 45, t, 0.3, 0.5);
    },

    win() {
      if (!this.ready()) return;
      const t = this.ctx.currentTime;
      [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5].forEach((f, i) =>
        this.tone("triangle", f, f, t + i * 0.11, i === 5 ? 0.5 : 0.16, 0.16));
      [261.63, 329.63, 392].forEach((f) => this.tone("sine", f, f, t + 0.55, 0.7, 0.07));
    },

    lose() {
      if (!this.ready()) return;
      const t = this.ctx.currentTime;
      [392, 349.23, 311.13, 261.63].forEach((f, i) => this.tone("triangle", f, f * 0.98, t + i * 0.16, 0.22, 0.12));
    },

    /* Heavy bolt thunk, metal clank, then a bright chord as the door swings. */
    vault() {
      if (!this.ready()) return;
      const t = this.ctx.currentTime;
      this.tone("sine", 90, 40, t, 0.35, 0.6);
      const src = this.ctx.createBufferSource();
      src.buffer = this.noise;
      const hp = this.ctx.createBiquadFilter();
      hp.type = "bandpass";
      hp.frequency.value = 3200;
      hp.Q.value = 9;
      const g = this.ctx.createGain();
      this.env(g, t + 0.12, 0.4, 0.002, 0.25);
      src.connect(hp).connect(g).connect(this.master);
      src.start(t + 0.12, 0.2, 0.3);
      [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) =>
        this.tone("triangle", f, f, t + 0.5 + i * 0.07, 0.9, 0.09));
    },
  };

  window.Sound = Sound;
})();
