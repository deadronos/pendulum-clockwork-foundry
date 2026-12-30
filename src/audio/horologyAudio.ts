import type { SimEvent } from '../sim/types';

class HorologyAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;
  private volume = 0.55;
  private lastTickTime = 0;

  public unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : this.volume;
      this.masterGain.connect(this.ctx.destination);
      this.noiseBuffer = this.createNoiseBuffer(this.ctx);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : this.volume, this.ctx.currentTime, 0.02);
    }
  }

  public setVolume(vol: number): void {
    this.volume = Math.max(0, Math.min(1, vol));
    if (this.masterGain && this.ctx && !this.muted) {
      this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.02);
    }
  }

  private createNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * 0.06);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) {
      const env = Math.exp(-i / (ctx.sampleRate * 0.008));
      data[i] = (Math.random() * 2 - 1) * env;
    }
    return buffer;
  }

  public playEvents(events: SimEvent[]): void {
    if (this.muted || !this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
    for (const ev of events) {
      switch (ev.type) {
        case 'tick':
        case 'tock':
          this.playEscapementTick(ev.type === 'tick', ev.intensity, ev.pitch ?? 1);
          break;
        case 'stamp':
          this.playPressStamp(ev.intensity, ev.pitch ?? 1);
          break;
        case 'unstick':
          this.playUnstickClank();
          break;
        case 'resonance':
          this.playResonanceChime(ev.intensity, ev.pitch ?? 1);
          break;
        case 'wind':
          this.playWindRatchet(ev.intensity);
          break;
      }
    }
  }

  public playGearSnap(): void {
    this.unlock();
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(980, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.055);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.065);
  }

  private playEscapementTick(isTick: boolean, intensity: number, pitch: number): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    if (now - this.lastTickTime < 0.045) return;
    this.lastTickTime = now;

    // 1. Crisp metallic pallet click via filtered noise burst
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    const baseFreq = (isTick ? 2450 : 1920) * Math.max(0.55, Math.min(1.6, pitch));
    filter.frequency.setValueAtTime(baseFreq, now);
    filter.Q.setValueAtTime(6.5, now);

    const nGain = this.ctx.createGain();
    const vol = 0.24 * Math.max(0.2, Math.min(1, intensity));
    nGain.gain.setValueAtTime(vol, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.028);

    src.connect(filter);
    filter.connect(nGain);
    nGain.connect(this.masterGain);
    src.start(now);

    // 2. Subtle brass case resonance ping
    const ping = this.ctx.createOscillator();
    const pGain = this.ctx.createGain();
    ping.type = 'sine';
    ping.frequency.setValueAtTime((isTick ? 620 : 510) * pitch, now);
    pGain.gain.setValueAtTime(vol * 0.28, now);
    pGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.045);
    ping.connect(pGain);
    pGain.connect(this.masterGain);
    ping.start(now);
    ping.stop(now + 0.05);
  }

  private playPressStamp(intensity: number, pitch: number): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;

    // Deep brass anvil thump
    const sub = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(145 * pitch, now);
    sub.frequency.exponentialRampToValueAtTime(42, now + 0.14);
    subGain.gain.setValueAtTime(0.35 * intensity, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    sub.connect(subGain);
    subGain.connect(this.masterGain);
    sub.start(now);
    sub.stop(now + 0.17);

    // Metallic coin blank ring
    const ring = this.ctx.createOscillator();
    const ringGain = this.ctx.createGain();
    ring.type = 'triangle';
    ring.frequency.setValueAtTime(1640 * pitch, now);
    ringGain.gain.setValueAtTime(0.09 * intensity, now);
    ringGain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    ring.connect(ringGain);
    ringGain.connect(this.masterGain);
    ring.start(now);
    ring.stop(now + 0.23);
  }

  private playUnstickClank(): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const freqs = [220, 330, 660, 1180];
    for (let i = 0; i < freqs.length; i += 1) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = i === 0 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(freqs[i]!, now);
      osc.frequency.exponentialRampToValueAtTime(freqs[i]! * 1.12, now + 0.18);
      gain.gain.setValueAtTime(0.14 / (i + 1), now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.36);
    }
  }

  private playResonanceChime(intensity: number, pitch: number): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const root = 392 * pitch; // Warm G4 brass bell
    const harmonics = intensity >= 0.8 ? [1, 1.5, 2, 2.5] : intensity >= 0.5 ? [1, 1.5] : [0.75];

    for (let i = 0; i < harmonics.length; i += 1) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(root * harmonics[i]!, now);
      const amp = (0.2 * intensity) / (i * 0.7 + 1);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(amp, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.65 - i * 0.08);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.7);
    }
  }

  private playWindRatchet(intensity: number): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    for (let i = 0; i < 4; i += 1) {
      const t = now + i * 0.032;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(740 + i * 95, t);
      gain.gain.setValueAtTime(0.07 * intensity, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.02);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.025);
    }
  }
}

export const horologyAudio = new HorologyAudioEngine();
