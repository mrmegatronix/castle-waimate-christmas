// Procedural Web Audio API synthesizer: Xmas Jingle, 128 BPM Techno Finale, Stormy barks, chomp, fireworks
class SoundEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.technoTimer = null;
    this.jingleTimer = null;
    this.step = 0;
    this.jingleStep = 0;
    this.muted = false;
  }

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.72;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return true;
  }

  setMuted(m) {
    this.muted = m;
    if (this.master) this.master.gain.value = m ? 0 : 0.72;
  }

  playStep() {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(220, t);
    osc.frequency.exponentialRampToValueAtTime(340, t + 0.08);
    g.gain.setValueAtTime(0.14, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    osc.connect(g).connect(this.master);
    osc.start(t);
    osc.stop(t + 0.09);
  }

  playRing() {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    [987.77, 1318.51, 1975.53].forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t + i * 0.055);
      g.gain.setValueAtTime(0.22, t + i * 0.055);
      g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.055 + 0.25);
      osc.connect(g).connect(this.master);
      osc.start(t + i * 0.055);
      osc.stop(t + i * 0.055 + 0.26);
    });
  }

  playFound() {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t + i * 0.08);
      g.gain.setValueAtTime(0.24, t + i * 0.08);
      g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.08 + 0.28);
      osc.connect(g).connect(this.master);
      osc.start(t + i * 0.08);
      osc.stop(t + i * 0.08 + 0.3);
    });
  }

  playChomp() {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    [0, 0.12].forEach((off) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(240, t + off);
      osc.frequency.exponentialRampToValueAtTime(75, t + off + 0.1);
      g.gain.setValueAtTime(0.35, t + off);
      g.gain.exponentialRampToValueAtTime(0.001, t + off + 0.11);
      osc.connect(g).connect(this.master);
      osc.start(t + off);
      osc.stop(t + off + 0.12);
    });
  }

  playElfLaugh() {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    [680, 820, 740, 920].forEach((f, i) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(f, t + i * 0.065);
      g.gain.setValueAtTime(0.11, t + i * 0.065);
      g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.065 + 0.06);
      osc.connect(g).connect(this.master);
      osc.start(t + i * 0.065);
      osc.stop(t + i * 0.065 + 0.065);
    });
  }

  playPowerup() {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    [261.63, 329.63, 392.0, 523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, t + i * 0.06);
      g.gain.setValueAtTime(0.18, t + i * 0.06);
      g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.06 + 0.22);
      osc.connect(g).connect(this.master);
      osc.start(t + i * 0.06);
      osc.stop(t + i * 0.06 + 0.24);
    });
  }

  playCarRev(style = 'v8') {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const flt = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    const base = style === 'v8' ? 58 : 88;
    const peak = style === 'v8' ? 165 : 260;
    osc.frequency.setValueAtTime(base, t);
    osc.frequency.exponentialRampToValueAtTime(peak, t + 0.35);
    osc.frequency.exponentialRampToValueAtTime(base * 1.1, t + 0.85);
    flt.type = 'lowpass';
    flt.frequency.setValueAtTime(style === 'v8' ? 380 : 620, t);
    g.gain.setValueAtTime(0.01, t);
    g.gain.linearRampToValueAtTime(0.32, t + 0.12);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.9);
    osc.connect(flt).connect(g).connect(this.master);
    osc.start(t);
    osc.stop(t + 0.92);
  }

  playSizzle() {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const len = Math.floor(this.ctx.sampleRate * 0.55);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.sin((i / len) * Math.PI);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 3400;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.18, t);
    src.connect(hp).connect(g).connect(this.master);
    src.start(t);
  }

  playOptionalVoice(path) {
    if (this.muted) return;
    try {
      const a = new Audio(path);
      a.volume = 0.9;
      a.play().catch(() => {});
    } catch {}
  }

  playJump() {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(240, t);
    osc.frequency.exponentialRampToValueAtTime(560, t + 0.14);
    g.gain.setValueAtTime(0.18, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    osc.connect(g).connect(this.master);
    osc.start(t);
    osc.stop(t + 0.17);
  }

  playHorn() {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    [392, 493.88].forEach((f) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.14, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(g).connect(this.master);
      osc.start(t);
      osc.stop(t + 0.3);
    });
  }

  playBark(variant = 0) {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const count = variant === 2 ? 3 : 2;
    for (let i = 0; i < count; i++) {
      const t = now + i * 0.16;
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      const base = variant === 1 ? 460 : 320 + i * 45;
      osc.frequency.setValueAtTime(base * 0.8, t);
      osc.frequency.exponentialRampToValueAtTime(base * 1.55, t + 0.045);
      osc.frequency.exponentialRampToValueAtTime(base * 0.65, t + 0.12);
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(900, t);
      filter.Q.value = 2.6;
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.45, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
      osc.connect(filter).connect(g).connect(this.master);
      osc.start(t);
      osc.stop(t + 0.14);
    }
  }

  playFirework() {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const boom = this.ctx.createOscillator();
    const bg = this.ctx.createGain();
    boom.type = 'sine';
    boom.frequency.setValueAtTime(135, t);
    boom.frequency.exponentialRampToValueAtTime(32, t + 0.35);
    bg.gain.setValueAtTime(0.35, t);
    bg.gain.exponentialRampToValueAtTime(0.001, t + 0.38);
    boom.connect(bg).connect(this.master);
    boom.start(t);
    boom.stop(t + 0.4);

    const len = Math.floor(this.ctx.sampleRate * 0.45);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      ch[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.32));
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 1400;
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.24, t);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 0.44);
    src.connect(hp).connect(ng).connect(this.master);
    src.start(t);
  }

  // Cheerful Christmas Jingle Music (plays during adventure & random levels!)
  startJingle() {
    this.stopTechno();
    if (!this.ctx || this.jingleTimer) return;
    // Jingle Bells chorus melody in C major (Hz, 0 = rest)
    const E5 = 659.25, G5 = 783.99, C5 = 523.25, D5 = 587.33, F5 = 698.46;
    const melody = [
      E5, E5, E5, 0,  E5, E5, E5, 0,  E5, G5, C5, D5, E5, 0, 0, 0,
      F5, F5, F5, F5, F5, E5, E5, E5, E5, D5, D5, E5, D5, 0, G5, 0,
      E5, E5, E5, 0,  E5, E5, E5, 0,  E5, G5, C5, D5, E5, 0, 0, 0,
      F5, F5, F5, F5, F5, E5, E5, E5, G5, G5, F5, D5, C5, 0, 0, 0,
    ];
    const bass = [130.81, 130.81, 196.0, 196.0, 174.61, 174.61, 196.0, 130.81];
    this.jingleStep = 0;
    this.jingleTimer = setInterval(() => {
      if (!this.ctx || this.muted || this.ctx.state !== 'running') return;
      const t = this.ctx.currentTime + 0.02;
      const idx = this.jingleStep % melody.length;
      const freq = melody[idx];

      // Bell chime melody
      if (freq > 0) {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, t);
        g.gain.setValueAtTime(0.11, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
        osc.connect(g).connect(this.master);
        osc.start(t);
        osc.stop(t + 0.21);
      }

      // Warm bass on downbeats
      if (idx % 4 === 0) {
        const bOsc = this.ctx.createOscillator();
        const bg = this.ctx.createGain();
        bOsc.type = 'sine';
        bOsc.frequency.setValueAtTime(bass[Math.floor(idx / 8) % bass.length], t);
        bg.gain.setValueAtTime(0.1, t);
        bg.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
        bOsc.connect(bg).connect(this.master);
        bOsc.start(t);
        bOsc.stop(t + 0.35);
      }

      // Light sleigh-bell shimmer every 2 beats
      if (idx % 2 === 0) {
        const len = Math.floor(this.ctx.sampleRate * 0.035);
        const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const d = buf.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
        const src = this.ctx.createBufferSource();
        src.buffer = buf;
        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = 8200;
        bp.Q.value = 3;
        const sg = this.ctx.createGain();
        sg.gain.setValueAtTime(0.045, t);
        sg.gain.exponentialRampToValueAtTime(0.001, t + 0.035);
        src.connect(bp).connect(sg).connect(this.master);
        src.start(t);
      }

      this.jingleStep++;
    }, 220);
  }

  stopJingle() {
    if (this.jingleTimer) {
      clearInterval(this.jingleTimer);
      this.jingleTimer = null;
    }
  }

  startTechno() {
    this.stopJingle();
    if (!this.ctx || this.technoTimer) return;
    const bpm = 128;
    const sixteenthMs = (60 / bpm / 4) * 1000;
    const bassNotes = [65.41, 65.41, 77.78, 65.41, 87.31, 87.31, 98.0, 77.78];
    const arpNotes = [
      523.25, 659.25, 783.99, 1046.5, 783.99, 659.25, 587.33, 783.99,
      659.25, 783.99, 1046.5, 1318.51, 1046.5, 783.99, 659.25, 523.25,
    ];
    this.step = 0;
    this.technoTimer = setInterval(() => {
      if (!this.ctx || this.muted || this.ctx.state !== 'running') return;
      const t = this.ctx.currentTime + 0.02;
      const s = this.step % 16;

      if (s % 4 === 0) {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(150, t);
        osc.frequency.exponentialRampToValueAtTime(42, t + 0.11);
        g.gain.setValueAtTime(0.55, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
        osc.connect(g).connect(this.master);
        osc.start(t);
        osc.stop(t + 0.15);
      }

      if (s % 2 === 1) {
        const len = Math.floor(this.ctx.sampleRate * 0.045);
        const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const d = buf.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
        const src = this.ctx.createBufferSource();
        src.buffer = buf;
        const hp = this.ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.value = 6500;
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(s % 4 === 2 ? 0.14 : 0.08, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.045);
        src.connect(hp).connect(g).connect(this.master);
        src.start(t);
      }

      if (s % 2 === 0) {
        const osc = this.ctx.createOscillator();
        const flt = this.ctx.createBiquadFilter();
        const g = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(bassNotes[(s / 2) % bassNotes.length], t);
        flt.type = 'lowpass';
        flt.frequency.setValueAtTime(320 + ((this.step % 32) * 18), t);
        flt.Q.value = 5.5;
        g.gain.setValueAtTime(0.22, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
        osc.connect(flt).connect(g).connect(this.master);
        osc.start(t);
        osc.stop(t + 0.12);
      }

      const lead = this.ctx.createOscillator();
      const lg = this.ctx.createGain();
      lead.type = 'square';
      lead.frequency.setValueAtTime(arpNotes[s], t);
      lg.gain.setValueAtTime(0.075, t);
      lg.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
      lead.connect(lg).connect(this.master);
      lead.start(t);
      lead.stop(t + 0.11);

      this.step++;
    }, sixteenthMs);
  }

  stopTechno() {
    if (this.technoTimer) {
      clearInterval(this.technoTimer);
      this.technoTimer = null;
    }
  }
}

export const sound = new SoundEngine();
