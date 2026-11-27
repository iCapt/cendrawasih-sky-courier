// Cendrawasih Sky Courier — synthesised audio only.
// No audio files: every sound is a WebAudio oscillator or filtered
// noise, so the game stays fully offline. The AudioContext is created
// on the first user gesture (browser autoplay rules) and stays muted
// until then.

export class SynthAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.engineOsc = null;
    this.engineGain = null;
    this.windGain = null;
    this.muted = false;
    this.started = false;
  }

  ensure() {
    if (this.started) {
      if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    this.started = true;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    this.ctx = new Ctx();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.5;
    this.master.connect(this.ctx.destination);

    // Engine hum: sawtooth through a low-pass, pitch follows throttle.
    this.engineOsc = this.ctx.createOscillator();
    this.engineOsc.type = 'sawtooth';
    this.engineOsc.frequency.value = 55;
    const engineFilter = this.ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 420;
    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0.0;
    this.engineOsc.connect(engineFilter);
    engineFilter.connect(this.engineGain);
    this.engineGain.connect(this.master);
    this.engineOsc.start();

    // Wind: looped noise buffer through a band-pass.
    const length = this.ctx.sampleRate * 2;
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;
    const windFilter = this.ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 500;
    windFilter.Q.value = 0.6;
    this.windGain = this.ctx.createGain();
    this.windGain.gain.value = 0.0;
    noise.connect(windFilter);
    windFilter.connect(this.windGain);
    this.windGain.connect(this.master);
    noise.start();
  }

  update(throttle, speed, airborne) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    if (this.engineOsc) {
      this.engineOsc.frequency.setTargetAtTime(52 + throttle * 95 + speed * 0.35, t, 0.1);
      this.engineGain.gain.setTargetAtTime(airborne ? 0.05 + throttle * 0.09 : 0.02, t, 0.15);
    }
    if (this.windGain) {
      this.windGain.gain.setTargetAtTime(Math.min(0.12, speed * 0.0012), t, 0.2);
    }
  }

  tone(freq, duration, type = 'sine', volume = 0.25, when = 0) {
    if (!this.ctx) return;
    const start = this.ctx.currentTime + when;
    const osc = this.ctx.createOscillator();
    osc.type = type;
    osc.frequency.value = freq;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(start);
    osc.stop(start + duration + 0.05);
  }

  // Two-note gold chime when a ring is flown.
  ringChime() {
    this.tone(880, 0.5, 'sine', 0.3);
    this.tone(1318, 0.7, 'sine', 0.22, 0.09);
  }

  // Low thud for a touchdown.
  landingThunk() {
    this.tone(70, 0.35, 'sine', 0.5);
    this.tone(140, 0.2, 'triangle', 0.2, 0.02);
  }

  // Dull crunch for a crash.
  crashSound() {
    this.tone(55, 0.8, 'sawtooth', 0.4);
    this.tone(38, 1.0, 'sine', 0.45, 0.05);
  }

  // Short ascending jingle for a completed mission.
  successJingle() {
    [523, 659, 784, 1046].forEach((freq, i) => this.tone(freq, 0.45, 'triangle', 0.25, i * 0.11));
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master) {
      this.master.gain.value = muted ? 0 : 0.5;
    }
  }
}
