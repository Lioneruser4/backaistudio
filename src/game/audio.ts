import { MonsterId } from '../types/game';

/**
 * 100% Procedural Web Audio API Engine for Backrooms Level 0.
 * Zero external audio files required (GitHub Pages safe, zero 404s).
 */
export class BackroomsAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private humGain: GainNode | null = null;
  private humOsc1: OscillatorNode | null = null;
  private humOsc2: OscillatorNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private volume = 0.8;
  private started = false;

  public init(): void {
    if (this.started && this.ctx) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.volume;
    this.masterGain.connect(this.ctx.destination);

    // Pre-generate 1.5s white noise buffer for footsteps, impacts, and static
    const sr = this.ctx.sampleRate;
    const length = Math.floor(sr * 1.5);
    this.noiseBuffer = this.ctx.createBuffer(1, length, sr);
    const data = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    // Continuous 60Hz Backrooms fluorescent buzz
    this.humGain = this.ctx.createGain();
    this.humGain.gain.value = 0.055;
    const humFilter = this.ctx.createBiquadFilter();
    humFilter.type = 'lowpass';
    humFilter.frequency.value = 260;

    this.humOsc1 = this.ctx.createOscillator();
    this.humOsc1.type = 'sawtooth';
    this.humOsc1.frequency.value = 60;

    this.humOsc2 = this.ctx.createOscillator();
    this.humOsc2.type = 'triangle';
    this.humOsc2.frequency.value = 120.5;

    this.humOsc1.connect(humFilter);
    this.humOsc2.connect(humFilter);
    humFilter.connect(this.humGain);
    this.humGain.connect(this.masterGain);

    this.humOsc1.start();
    this.humOsc2.start();
    this.started = true;
  }

  public setVolume(v: number): void {
    this.volume = Math.max(0, Math.min(1, v));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.04);
    }
  }

  public setHumIntensity(flickerAmount: number): void {
    if (!this.humGain || !this.ctx) return;
    const target = 0.045 + flickerAmount * 0.04;
    this.humGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.08);
  }

  public playPlayerFootstep(isSprinting: boolean): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;

    // Damp carpet soft thud
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = isSprinting ? 480 + Math.random() * 120 : 320 + Math.random() * 80;
    filter.Q.value = 1.4;

    const gain = this.ctx.createGain();
    const peak = isSprinting ? 0.28 : 0.14;
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(peak, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (isSprinting ? 0.13 : 0.1));

    // Sub carpet impact
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(isSprinting ? 105 : 80, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.09);

    const oscGain = this.ctx.createGain();
    oscGain.gain.setValueAtTime(isSprinting ? 0.22 : 0.1, now);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    osc.connect(oscGain);
    oscGain.connect(this.masterGain);

    src.start(now, Math.random() * 0.4, 0.16);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  public playMonsterFootstep(monsterId: MonsterId, distance: number, pan: number): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    if (distance > 34) return;

    const now = this.ctx.currentTime;
    const atten = Math.pow(Math.max(0, 1 - distance / 34), 1.65);
    if (atten <= 0.01) return;

    const panner = this.ctx.createStereoPanner();
    panner.pan.value = Math.max(-0.95, Math.min(0.95, pan));
    panner.connect(this.masterGain);

    // 1. Heavy low stomp
    const osc = this.ctx.createOscillator();
    const oscGain = this.ctx.createGain();

    if (monsterId === 'bacteria') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(92 + Math.random() * 16, now);
      osc.frequency.exponentialRampToValueAtTime(30, now + 0.18);
      oscGain.gain.setValueAtTime(0.45 * atten, now);
      oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    } else if (monsterId === 'skinstealer') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(70 + Math.random() * 10, now);
      osc.frequency.exponentialRampToValueAtTime(24, now + 0.24);
      oscGain.gain.setValueAtTime(0.58 * atten, now);
      oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    } else {
      // howler: sharper skitter thump
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(125 + Math.random() * 25, now);
      osc.frequency.exponentialRampToValueAtTime(42, now + 0.12);
      oscGain.gain.setValueAtTime(0.34 * atten, now);
      oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    }

    osc.connect(oscGain);
    oscGain.connect(panner);
    osc.start(now);
    osc.stop(now + 0.28);

    // 2. Monster signature texture (wire scrape / wet slap / dry claw)
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';

    if (monsterId === 'bacteria') {
      filter.frequency.value = 1400 + Math.random() * 450;
      filter.Q.value = 4.5; // metallic wire resonance
    } else if (monsterId === 'skinstealer') {
      filter.frequency.value = 520 + Math.random() * 160;
      filter.Q.value = 1.6; // wet fleshy slap
    } else {
      filter.frequency.value = 2100 + Math.random() * 600;
      filter.Q.value = 3.0; // sharp claw tap
    }

    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(0.001, now);
    nGain.gain.exponentialRampToValueAtTime(0.24 * atten, now + 0.012);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

    src.connect(filter);
    filter.connect(nGain);
    nGain.connect(panner);
    src.start(now, Math.random() * 0.5, 0.18);
  }

  public playMonsterAlert(monsterId: MonsterId, isChase: boolean): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const mod = this.ctx.createOscillator();
    const modGain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'sawtooth';
    mod.type = 'sine';
    mod.frequency.value = isChase ? 34 : 16;
    modGain.gain.value = isChase ? 95 : 35;

    const baseFreq = monsterId === 'howler' ? 390 : monsterId === 'bacteria' ? 215 : 135;
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(isChase ? baseFreq * 1.55 : baseFreq * 0.72, now + (isChase ? 0.45 : 0.32));

    filter.type = 'bandpass';
    filter.frequency.value = isChase ? 1100 : 620;
    filter.Q.value = 2.5;

    const dur = isChase ? 0.6 : 0.36;
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(isChase ? 0.36 : 0.22, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    mod.connect(modGain);
    modGain.connect(osc.frequency);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    mod.start(now);
    osc.start(now);
    mod.stop(now + dur);
    osc.stop(now + dur);
  }

  public playGrabLiftSound(): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(85, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.95);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(420, now);
    filter.frequency.exponentialRampToValueAtTime(1600, now + 0.95);

    gain.gain.setValueAtTime(0.01, now);
    gain.gain.linearRampToValueAtTime(0.32, now + 0.3);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 1.05);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 1.08);
  }

  public playStrikeImpact(heavy: boolean): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(heavy ? 130 : 165, now);
    osc.frequency.exponentialRampToValueAtTime(24, now + (heavy ? 0.42 : 0.25));

    const oGain = this.ctx.createGain();
    oGain.gain.setValueAtTime(heavy ? 0.65 : 0.45, now);
    oGain.gain.exponentialRampToValueAtTime(0.001, now + (heavy ? 0.44 : 0.26));

    osc.connect(oGain);
    oGain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.45);

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = heavy ? 950 : 1250;

    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(heavy ? 0.55 : 0.35, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);

    src.connect(filter);
    filter.connect(nGain);
    nGain.connect(this.masterGain);
    src.start(now, 0, 0.3);
  }

  public playHeartbeat(proximity01: number): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const vol = 0.14 + proximity01 * 0.28;

    const beat = (offset: number, f: number, amp: number) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + offset);
      osc.frequency.exponentialRampToValueAtTime(28, now + offset + 0.12);
      gain.gain.setValueAtTime(amp, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.13);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now + offset);
      osc.stop(now + offset + 0.14);
    };

    beat(0, 62, vol);
    beat(0.16, 54, vol * 0.72);
  }

  public playFlashlightClick(): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 1800;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.035);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(now, 0, 0.04);
  }

  public playDeathSequence(): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;

    // Static burst
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1200;
    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(0.32, now);
    nGain.gain.exponentialRampToValueAtTime(0.04, now + 1.8);
    src.connect(filter);
    filter.connect(nGain);
    nGain.connect(this.masterGain);
    src.start(now, 0, 1.4);

    // Eerie flatline tone
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, now + 0.4);
    const oGain = this.ctx.createGain();
    oGain.gain.setValueAtTime(0.001, now + 0.4);
    oGain.gain.linearRampToValueAtTime(0.11, now + 0.6);
    oGain.gain.exponentialRampToValueAtTime(0.001, now + 2.3);
    osc.connect(oGain);
    oGain.connect(this.masterGain);
    osc.start(now + 0.4);
    osc.stop(now + 2.35);
  }

  public dispose(): void {
    try {
      this.humOsc1?.stop();
      this.humOsc2?.stop();
      void this.ctx?.close();
    } catch {
      // ignore
    }
    this.ctx = null;
    this.started = false;
  }
}
