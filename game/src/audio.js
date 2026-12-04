// audio.js — WebAudio synth only: thrust hum, scan ping, discovery chime, collision
// thud, UI blip and a quiet ambient pad. No audio files, no network.
export function createAudio() {
  const A = {
    ctx: null, master: null, muted: false, hum: null, humGain: null, padOn: false,
    ensure() {
      if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return true; }
      try {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return false;
        this.ctx = new Ctx();
        this.master = this.ctx.createGain();
        this.master.gain.value = this.muted ? 0 : 0.5;
        this.master.connect(this.ctx.destination);
        this.startPad();
        return true;
      } catch {
        return false;
      }
    },
    setMuted(m) {
      this.muted = m;
      if (this.master) this.master.gain.value = m ? 0 : 0.5;
    },
    tone(freq, dur, type, vol, when, slideTo) {
      if (!this.ctx || this.muted) return;
      const t0 = this.ctx.currentTime + (when || 0);
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = type || 'sine';
      o.frequency.setValueAtTime(freq, t0);
      if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
      g.gain.setValueAtTime(0, t0);
      g.gain.linearRampToValueAtTime(vol, t0 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g); g.connect(this.master);
      o.start(t0); o.stop(t0 + dur + 0.05);
    },
    ping() { this.tone(880, 0.35, 'sine', 0.16, 0, 1320); },
    chime() {
      this.tone(523.25, 0.5, 'triangle', 0.22);
      this.tone(659.25, 0.5, 'triangle', 0.2, 0.09);
      this.tone(783.99, 0.7, 'triangle', 0.22, 0.18);
      this.tone(1046.5, 0.9, 'sine', 0.14, 0.27);
    },
    fanfare() {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this.tone(f, 0.6, 'triangle', 0.2, i * 0.13));
      this.tone(1318.5, 1.1, 'sine', 0.14, 0.55);
    },
    thud() {
      this.tone(90, 0.28, 'sawtooth', 0.28, 0, 45);
      this.tone(55, 0.35, 'sine', 0.3, 0, 38);
    },
    blip() { this.tone(660, 0.09, 'square', 0.08, 0, 880); },
    deny() { this.tone(180, 0.16, 'square', 0.1, 0, 120); },
    setThrust(on) {
      if (!this.ctx) return;
      if (on && !this.hum) {
        const o = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        o.type = 'sawtooth'; o.frequency.value = 62;
        const f = this.ctx.createBiquadFilter();
        f.type = 'lowpass'; f.frequency.value = 320;
        g.gain.value = 0.0;
        o.connect(f); f.connect(g); g.connect(this.master);
        o.start();
        g.gain.linearRampToValueAtTime(this.muted ? 0 : 0.07, this.ctx.currentTime + 0.08);
        this.hum = o; this.humGain = g;
      } else if (!on && this.hum) {
        const o = this.hum, g = this.humGain;
        g.gain.linearRampToValueAtTime(0, this.ctx.currentTime + 0.1);
        setTimeout(() => { try { o.stop(); } catch { /* already stopped */ } }, 150);
        this.hum = null; this.humGain = null;
      }
    },
    startPad() {
      if (this.padOn || !this.ctx) return;
      this.padOn = true;
      const mk = (freq, vol) => {
        const o = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        o.type = 'sine'; o.frequency.value = freq;
        g.gain.value = vol;
        o.connect(g); g.connect(this.master);
        o.start();
      };
      mk(55, 0.035); mk(82.5, 0.022); mk(110.3, 0.014);
    },
  };
  return A;
}

// Small convenience: play a short "ready" blip once audio is unlocked (first user gesture).
export function unlockBlip(audio) {
  if (audio && audio.ensure()) audio.blip();
}
