/**
 * Procedural 100% offline Web Audio API synthesizer for Purr & Logic.
 * No external audio files required; lazily unlocks on first user gesture.
 */
class SoundEngine {
  private ctx: AudioContext | null = null;
  private enabled = true;

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  private ensureContext(): AudioContext | null {
    if (!this.enabled || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public unlock(): void {
    this.ensureContext();
  }

  private tone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    gainPeak = 0.08,
    delay = 0,
    endFreq?: number
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public tap(): void {
    this.tone(520, 0.06, 'triangle', 0.045, 0, 620);
  }

  public swap(): void {
    this.tone(360, 0.09, 'sine', 0.055, 0, 540);
  }

  public invalid(): void {
    this.tone(210, 0.14, 'triangle', 0.055, 0, 155);
  }

  public match(comboIndex = 1): void {
    const scale = [523.25, 587.33, 659.25, 783.99, 880, 1046.5];
    const base = scale[Math.min(scale.length - 1, Math.max(0, comboIndex - 1))];
    this.tone(base, 0.16, 'sine', 0.075, 0);
    this.tone(base * 1.25, 0.2, 'triangle', 0.055, 0.05);
  }

  public powerUp(): void {
    this.tone(320, 0.24, 'sawtooth', 0.04, 0, 920);
    this.tone(640, 0.26, 'sine', 0.06, 0.06, 1280);
  }

  public purr(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    const outGain = ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(52, now);

    // Subtle 24Hz cat purr modulation
    lfo.frequency.setValueAtTime(24, now);
    lfoGain.gain.setValueAtTime(0.025, now);

    outGain.gain.setValueAtTime(0.0001, now);
    outGain.gain.linearRampToValueAtTime(0.035, now + 0.12);
    outGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.55);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(210, now);

    lfo.connect(lfoGain);
    lfoGain.connect(outGain.gain);
    osc.connect(filter);
    filter.connect(outGain);
    outGain.connect(ctx.destination);

    osc.start(now);
    lfo.start(now);
    osc.stop(now + 0.58);
    lfo.stop(now + 0.58);
  }

  public pencil(): void {
    this.tone(920, 0.04, 'sine', 0.03, 0, 760);
  }

  public hint(): void {
    this.tone(659.25, 0.18, 'sine', 0.06, 0);
    this.tone(987.77, 0.28, 'triangle', 0.05, 0.09);
  }

  public shuffle(): void {
    this.tone(420, 0.1, 'triangle', 0.05, 0, 620);
    this.tone(520, 0.1, 'triangle', 0.05, 0.08, 720);
    this.tone(620, 0.14, 'sine', 0.05, 0.16, 840);
  }

  public victory(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, i) => {
      this.tone(f, 0.34, 'triangle', 0.075, i * 0.095);
    });
    this.purr();
  }
}

export const soundEngine = new SoundEngine();
