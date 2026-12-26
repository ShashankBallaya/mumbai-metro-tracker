/** The sound of a station, made here with Web Audio: no files, no recordings. Silent until the reader turns it on. */
export class StationSound {
  private a: AudioContext | null = null;
  private out!: GainNode; private hall!: GainNode; private motor!: GainNode; private train!: GainNode; private noise!: AudioBuffer;
  private foot = 0;
  on = false;

  set(on: boolean) {
    this.on = on;
    if (on && !this.a) this.build();
    if (!this.a) return;
    if (on) void this.a.resume();
    this.out.gain.setTargetAtTime(on ? 0.6 : 0, this.a.currentTime, 0.12);
  }
  /** Quiet while the page is hidden or the view is off screen. */
  pause(away: boolean) { if (this.a) void (away || !this.on ? this.a.suspend() : this.a.resume()); }

  private build() {
    const a = (this.a = new AudioContext());
    this.out = a.createGain(); this.out.gain.value = 0;
    this.out.connect(a.createDynamicsCompressor()).connect(a.destination);
    // A large hall answers softly.
    const late = a.createDelay(0.5), dull = a.createBiquadFilter(), back = a.createGain();
    late.delayTime.value = 0.13; dull.type = 'lowpass'; dull.frequency.value = 1100; back.gain.value = 0.3;
    this.out.connect(late).connect(dull).connect(back).connect(a.destination); back.connect(late);
    this.noise = a.createBuffer(1, a.sampleRate * 4, a.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const layer = (type: BiquadFilterType, f: number, q: number, vol: number) => {
      const s = a.createBufferSource(), b = a.createBiquadFilter(), g = a.createGain();
      s.buffer = this.noise; s.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.value = vol;
      s.connect(b).connect(g).connect(this.out); s.start();
      return g;
    };
    // The hall: air, and a murmur that rises and falls like many people far away.
    this.hall = layer('lowpass', 240, 0.4, 0.16);
    [[420, 0.23], [610, 0.31], [890, 0.17]].forEach(([f, r]) => {
      const g = layer('bandpass', f, 3.5, 0.035), l = a.createOscillator(), k = a.createGain();
      l.frequency.value = r; k.gain.value = 0.024; l.connect(k).connect(g.gain); l.start();
    });
    this.motor = layer('bandpass', 130, 2.5, 0);
    const o = a.createOscillator(), og = a.createGain(); o.type = 'triangle'; o.frequency.value = 98; og.gain.value = 0.12; o.connect(og).connect(this.motor); o.start();
    this.train = layer('lowpass', 150, 0.8, 0);
  }
  private tone(f: number, vol: number, len: number, delay = 0, type: OscillatorType = 'sine', to = f) {
    const a = this.a; if (!a || !this.on) return;
    const t = a.currentTime + delay, o = a.createOscillator(), g = a.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g).connect(this.out); o.start(t); o.stop(t + len + 0.05);
  }
  private burst(f0: number, f1: number, vol: number, len: number, delay = 0, type: BiquadFilterType = 'bandpass') {
    const a = this.a; if (!a || !this.on) return;
    const t = a.currentTime + delay, s = a.createBufferSource(), b = a.createBiquadFilter(), g = a.createGain();
    s.buffer = this.noise; b.type = type; b.Q.value = 1.1;
    b.frequency.setValueAtTime(f0, t); b.frequency.exponentialRampToValueAtTime(f1, t + len);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    s.connect(b).connect(g).connect(this.out); s.start(t, Math.random() * 3); s.stop(t + len + 0.05);
  }
  /** Each frame: the reader's step count, and how near an escalator and a train are (0 to 1). */
  run(steps: number, escalator: number, train: number, busy: boolean) {
    const a = this.a; if (!a || !this.on) return;
    const t = a.currentTime;
    this.motor.gain.setTargetAtTime(escalator * 0.4, t, 0.3);
    this.train.gain.setTargetAtTime(train * 0.35, t, 0.4);
    this.hall.gain.setTargetAtTime(busy ? 0.16 : 0.07, t, 0.5);
    const n = Math.floor(steps);
    if (n !== this.foot) { this.foot = n; this.burst(n % 2 ? 900 : 780, 260, 0.13, 0.07); }
  }
  /** Two soft bells and the leaves of the doors. */
  doors() { [659, 880].forEach((f, i) => { this.tone(f, 0.14, 0.75, i * 0.2); this.tone(f * 2.01, 0.035, 0.6, i * 0.2); }); this.burst(500, 1300, 0.24, 0.55, 0.35); this.burst(300, 80, 0.5, 0.12, 0.95, 'lowpass'); }
  horn() { for (const f of [330, 415]) this.tone(f, 0.11, 0.7, 0, 'triangle'); }
  meow() { this.tone(520, 0.12, 0.22, 0, 'sawtooth', 820); this.tone(820, 0.13, 0.4, 0.2, 'triangle', 430); }
  beep() { this.tone(1320, 0.05, 0.13); this.tone(1760, 0.05, 0.16, 0.12); }
  /** The bag lands on the belt, the metal detector lets you pass, the fans of the gate fold away. */
  thud() { this.burst(260, 90, 0.3, 0.13, 0, 'lowpass'); this.burst(1800, 900, 0.05, 0.09); }
  pass() { this.tone(988, 0.03, 0.2); }
  fans() { this.burst(700, 1900, 0.09, 0.22); }
  clink() { [2100, 2790, 3480].forEach((f, i) => this.tone(f, 0.05, 0.35, i * 0.06)); }
  rustle() { for (const d of [0, 0.12, 0.2]) this.burst(3200, 5200, 0.11, 0.1, d, 'highpass'); }
  giggle() { [880, 990, 1110, 990].forEach((f, i) => this.tone(f, 0.07, 0.12, i * 0.11, 'triangle', f * 1.12)); }
}
