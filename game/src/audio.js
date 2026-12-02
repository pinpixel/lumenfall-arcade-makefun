// All sound is synthesised with WebAudio — no audio files, so the game stays
// fully offline. A tiny step-sequenced bass-and-arpeggio loop plays under the
// action; every effect is a shaped oscillator blip. M toggles mute.

export class Sound {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.musicTimer = null;
    this.step = 0;
  }

  /** Create the context on the first user gesture (browsers require it). */
  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return;
    this.ctx = new Ctor();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
    this.startMusic();
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }

  tone(freq, dur, type = 'square', vol = 0.16, slideTo = null, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  noise(dur = 0.25, vol = 0.2) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const gain = this.ctx.createGain();
    gain.gain.value = vol;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 900;
    src.connect(filter).connect(gain).connect(this.master);
    src.start(t0);
  }

  shoot() { this.tone(880, 0.07, 'square', 0.05, 320); }
  boom() { this.noise(0.3, 0.22); this.tone(140, 0.3, 'sawtooth', 0.12, 40); }
  bigBoom() { this.noise(0.6, 0.3); this.tone(90, 0.6, 'sawtooth', 0.18, 30); }
  hurt() { this.tone(220, 0.25, 'sawtooth', 0.16, 55); }
  pickup() { this.tone(660, 0.08, 'sine', 0.14); this.tone(990, 0.12, 'sine', 0.14, null, 0.07); }
  mote() { this.tone(1320, 0.06, 'sine', 0.07, 1760); }
  waveClear() { [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.14, 'triangle', 0.14, null, i * 0.09)); }
  gameOver() { [392, 330, 262, 196].forEach((f, i) => this.tone(f, 0.3, 'triangle', 0.15, null, i * 0.22)); }

  startMusic() {
    if (!this.ctx || this.musicTimer) return;
    const bass = [55, 55, 82.4, 55, 65.4, 55, 73.4, 98];
    const arp = [220, 277, 330, 440, 330, 277, 220, 165];
    this.musicTimer = setInterval(() => {
      if (this.muted || !this.ctx) return;
      const i = this.step % 8;
      this.tone(bass[i], 0.22, 'triangle', 0.1);
      if (this.step % 2 === 0) this.tone(arp[i], 0.16, 'sine', 0.045);
      this.step += 1;
    }, 210);
  }
}
