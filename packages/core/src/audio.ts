import { load, save } from './storage';

export type SfxName = 'click' | 'pickup' | 'hit' | 'jump' | 'boost' | 'win' | 'lose' | 'shoot' | 'switch' | 'step' | 'deny';

export interface MusicSpec {
  /** semitones above the root, -1 for a rest */
  notes: number[];
  root: number;
  bpm: number;
  wave: OscillatorType;
}

type Tone = [freq: number, endFreq: number, duration: number, wave: OscillatorType, gain: number];

const SFX: Record<SfxName, Tone[]> = {
  click: [[600, 800, 0.06, 'square', 0.08]],
  pickup: [[700, 1400, 0.12, 'triangle', 0.16]],
  hit: [[220, 40, 0.4, 'sawtooth', 0.22]],
  jump: [[260, 520, 0.14, 'square', 0.08]],
  boost: [[180, 900, 0.35, 'sawtooth', 0.12]],
  win: [[523, 523, 0.14, 'triangle', 0.18], [659, 659, 0.14, 'triangle', 0.18], [784, 784, 0.3, 'triangle', 0.18]],
  lose: [[330, 300, 0.2, 'triangle', 0.18], [220, 110, 0.4, 'triangle', 0.18]],
  shoot: [[900, 300, 0.05, 'square', 0.03]],
  switch: [[440, 880, 0.1, 'sine', 0.18]],
  step: [[180, 120, 0.05, 'sine', 0.12]],
  deny: [[160, 120, 0.15, 'square', 0.1]],
};

/** Everything is synthesised, so there are no audio files to load or licence. */
export class Audio {
  muted = load('muted', false);
  private ctx: AudioContext | null = null;
  private timer = 0;
  private nextNote = 0;
  private step = 0;
  private lastShot = 0;

  /** browsers only allow audio after a user gesture, so call this from a click or key press */
  unlock(): void {
    try {
      this.ctx ??= new AudioContext();
      void this.ctx.resume();
    } catch {
      this.ctx = null;
    }
  }

  toggle(): boolean {
    this.muted = !this.muted;
    save('muted', this.muted);
    return this.muted;
  }

  play(name: SfxName): void {
    const ctx = this.ctx;
    if (!ctx || this.muted) return;
    if (name === 'shoot') {
      if (ctx.currentTime - this.lastShot < 0.08) return;
      this.lastShot = ctx.currentTime;
    }
    let at = ctx.currentTime;
    for (const [from, to, duration, wave, gain] of SFX[name]) {
      this.tone(from, to, at, duration, wave, gain);
      at += duration * 0.9;
    }
  }

  startMusic(spec: MusicSpec): void {
    this.stopMusic();
    const beat = 60 / spec.bpm / 2;
    this.step = 0;
    this.nextNote = 0;
    this.timer = window.setInterval(() => {
      const ctx = this.ctx;
      if (!ctx || this.muted || ctx.state !== 'running') return;
      this.nextNote = Math.max(this.nextNote, ctx.currentTime);
      while (this.nextNote < ctx.currentTime + 0.2) {
        const n = spec.notes[this.step % spec.notes.length]!;
        const freq = spec.root * 2 ** (n / 12);
        if (n >= 0) this.tone(freq, freq, this.nextNote, beat * 0.9, spec.wave, 0.045);
        if (this.step % 4 === 0) this.tone(spec.root / 2, spec.root / 4, this.nextNote, beat, 'sine', 0.12);
        this.nextNote += beat;
        this.step++;
      }
    }, 50);
  }

  stopMusic(): void {
    clearInterval(this.timer);
  }

  private tone(from: number, to: number, at: number, duration: number, wave: OscillatorType, gain: number): void {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(from, at);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), at + duration);
    amp.gain.setValueAtTime(gain, at);
    amp.gain.exponentialRampToValueAtTime(0.001, at + duration);
    osc.connect(amp).connect(ctx.destination);
    osc.start(at);
    osc.stop(at + duration + 0.02);
  }
}
