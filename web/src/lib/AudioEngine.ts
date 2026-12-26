/**
 * Procedural Web Audio API sound synthesizer for tactile fine-press paper physics.
 * Zero external audio assets required; all rustles, cover thumps, and folio clicks
 * are synthesized in real time and modulated by page-turn velocity.
 */
class AudioEngineImpl {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (!this.noiseBuffer && this.ctx) {
      // Create 2 seconds of warm pink-ish cotton paper noise
      const length = this.ctx.sampleRate * 2;
      const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.09;
        b6 = white * 0.115926;
      }
      this.noiseBuffer = buffer;
    }
    return this.ctx;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(next: boolean): void {
    this.muted = next;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    if (!this.muted) {
      this.ensureContext();
      this.playFolioClick();
    }
    return this.muted;
  }

  /**
   * Procedural cotton-rag page rustle synced to page-turn velocity (0.2 -> 1.8).
   */
  public playPageRustle(velocity = 1.0): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;

    const v = Math.max(0.25, Math.min(1.8, velocity));
    const now = ctx.currentTime;
    const duration = Math.max(0.26, 0.56 / Math.sqrt(v));

    // Layer 1: Crisp cotton paper slide (swept high bandpass)
    const src1 = ctx.createBufferSource();
    src1.buffer = this.noiseBuffer;
    src1.loop = true;

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 1.4;
    bp.frequency.setValueAtTime(950 * v, now);
    bp.frequency.exponentialRampToValueAtTime(2400 * Math.min(1.3, v), now + duration * 0.45);
    bp.frequency.exponentialRampToValueAtTime(720, now + duration);

    const gain1 = ctx.createGain();
    gain1.gain.setValueAtTime(0.0001, now);
    gain1.gain.linearRampToValueAtTime(0.22 * Math.min(1.25, v), now + duration * 0.22);
    gain1.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src1.connect(bp).connect(gain1).connect(ctx.destination);
    src1.start(now, Math.random() * 0.8);
    src1.stop(now + duration + 0.04);

    // Layer 2: Soft settling puff as the page lands on the spread below
    const src2 = ctx.createBufferSource();
    src2.buffer = this.noiseBuffer;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(340, now + duration * 0.65);

    const gain2 = ctx.createGain();
    gain2.gain.setValueAtTime(0.0001, now + duration * 0.58);
    gain2.gain.linearRampToValueAtTime(0.14, now + duration * 0.78);
    gain2.gain.exponentialRampToValueAtTime(0.0001, now + duration + 0.12);

    src2.connect(lp).connect(gain2).connect(ctx.destination);
    src2.start(now + duration * 0.58, Math.random() * 0.5);
    src2.stop(now + duration + 0.16);
  }

  /**
   * Tactile hardcover linen-board open / close resonance.
   */
  public playCoverToggle(opening: boolean): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(opening ? 88 : 112, now);
    osc.frequency.exponentialRampToValueAtTime(opening ? 48 : 42, now + 0.18);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.18, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.2);

    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.22);

    this.playPageRustle(opening ? 0.85 : 0.65);
  }

  /**
   * Subtle dry paper tap for buttons and folio tabs.
   */
  public playFolioClick(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1850;
    bp.Q.value = 3.2;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.045);

    src.connect(bp).connect(gain).connect(ctx.destination);
    src.start(now, Math.random());
    src.stop(now + 0.05);
  }
}

export const AudioEngine = new AudioEngineImpl();
