import { MUSIC_TRACKS, TrackId } from './types';

interface TrackPattern {
  bpm: number;
  rootMidi: number;
  kick: number[];
  snare: number[];
  hat: number[];
  bassOffsets: (number | null)[];
  arpOffsets: (number | null)[];
  chordProgression: number[];
  bassFilterBase: number;
}

const TRACK_PATTERNS: Record<TrackId, TrackPattern> = {
  // 128 BPM Cyberpunk Dark-Electro (D minor)
  pulse: {
    bpm: 128,
    rootMidi: 38, // D2
    kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0],
    snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1],
    hat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 0, 1, 1],
    bassOffsets: [0, 0, 12, 0, 0, 10, 0, 12, 0, 0, 12, 0, 3, 5, 7, 10],
    arpOffsets: [12, 15, 19, 24, 19, 15, 22, 19, 12, 15, 19, 27, 24, 22, 19, 15],
    chordProgression: [0, 0, -4, -2], // Dm, Dm, Bb, C
    bassFilterBase: 540,
  },
  // 134 BPM Outrun / Dark Synthwave (F minor)
  synth: {
    bpm: 134,
    rootMidi: 41, // F2
    kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
    snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    hat: [1, 0, 1, 1, 1, 0, 1, 0, 1, 0, 1, 1, 1, 1, 1, 0],
    bassOffsets: [0, 0, 0, 12, 0, 0, 7, 0, 0, 0, 12, 0, 10, 0, 7, 3],
    arpOffsets: [12, null, 19, 15, 24, null, 19, 22, 12, 15, 19, null, 24, 27, 24, 19],
    chordProgression: [0, -4, -2, -5], // Fm, Db, Eb, Cm
    bassFilterBase: 680,
  },
  // 146 BPM Cyber Drum & Bass / Neurofunk (E minor)
  hyper: {
    bpm: 146,
    rootMidi: 40, // E2
    kick: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0],
    snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    hat: [1, 1, 1, 0, 1, 1, 1, 1, 1, 0, 1, 1, 1, 1, 1, 1],
    bassOffsets: [0, null, 0, 7, 12, null, 10, 7, 0, null, 12, 15, 14, 12, 7, 5],
    arpOffsets: [12, 19, 24, 19, 15, 22, 27, 22, 12, 19, 24, 31, 27, 24, 22, 19],
    chordProgression: [0, 3, -2, -4], // Em, G, D, C
    bassFilterBase: 760,
  },
};

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export class CyberAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private sidechainGain: GainNode | null = null;
  private delayNode: DelayNode | null = null;
  private delayFeedback: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private isPlayingMusic = false;
  private muted = false;
  private trackId: TrackId = 'pulse';
  private intensity = 0.25; // 0..1 scales layers & filter cutoff
  private overdriveMode = false;

  private stepIndex = 0;
  private barIndex = 0;
  private nextStepTime = 0;
  private schedulerTimer: number | null = null;

  // Real-time beat pulse (0..1) read by 3D visuals
  private beatPulseValue = 0;
  private lastKickVisualTime = 0;
  private snarePulseValue = 0;

  public unlock(): void {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.78;

      const compressor = this.ctx.createDynamicsCompressor();
      compressor.threshold.value = -10;
      compressor.knee.value = 14;
      compressor.ratio.value = 6;
      compressor.attack.value = 0.004;
      compressor.release.value = 0.14;

      this.musicBus = this.ctx.createGain();
      this.musicBus.gain.value = 0.72;

      this.sidechainGain = this.ctx.createGain();
      this.sidechainGain.gain.value = 1.0;

      this.sfxBus = this.ctx.createGain();
      this.sfxBus.gain.value = 0.88;

      // Stereo rhythmic delay for cyber arpeggios
      this.delayNode = this.ctx.createDelay(1.0);
      this.delayNode.delayTime.value = 0.234;
      this.delayFeedback = this.ctx.createGain();
      this.delayFeedback.gain.value = 0.34;

      const delayFilter = this.ctx.createBiquadFilter();
      delayFilter.type = 'bandpass';
      delayFilter.frequency.value = 1800;
      delayFilter.Q.value = 0.7;

      this.delayNode.connect(delayFilter);
      delayFilter.connect(this.delayFeedback);
      this.delayFeedback.connect(this.delayNode);
      delayFilter.connect(this.sidechainGain);

      this.sidechainGain.connect(this.musicBus);
      this.musicBus.connect(compressor);
      this.sfxBus.connect(compressor);
      compressor.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      this.createNoiseBuffer();
    }

    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  private createNoiseBuffer(): void {
    if (!this.ctx) return;
    const sampleRate = this.ctx.sampleRate;
    const length = sampleRate * 1.0;
    const buffer = this.ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
  }

  public setTrack(trackId: TrackId): void {
    this.trackId = trackId;
    if (this.ctx && this.delayNode) {
      const bpm = TRACK_PATTERNS[trackId].bpm;
      const dottedEighth = (60 / bpm) * 0.75;
      this.delayNode.delayTime.setTargetAtTime(dottedEighth, this.ctx.currentTime, 0.05);
    }
  }

  public getTrack(): TrackId {
    return this.trackId;
  }

  public getTrackBpm(): number {
    return MUSIC_TRACKS.find((t) => t.id === this.trackId)?.bpm ?? 128;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.78, this.ctx.currentTime, 0.02);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  public setIntensity(intensity: number, overdrive: boolean): void {
    this.intensity = Math.max(0.15, Math.min(1, intensity));
    this.overdriveMode = overdrive;
  }

  public startMusic(): void {
    this.unlock();
    if (!this.ctx || this.isPlayingMusic) return;
    this.isPlayingMusic = true;
    this.stepIndex = 0;
    this.barIndex = 0;
    this.nextStepTime = this.ctx.currentTime + 0.04;

    const pattern = TRACK_PATTERNS[this.trackId];
    if (this.delayNode) {
      this.delayNode.delayTime.value = (60 / pattern.bpm) * 0.75;
    }

    this.schedulerTimer = window.setInterval(() => this.scheduleLoop(), 25);
  }

  public pauseMusic(paused: boolean): void {
    if (!this.ctx || !this.musicBus) return;
    this.musicBus.gain.setTargetAtTime(paused ? 0.16 : 0.72, this.ctx.currentTime, 0.08);
  }

  public stopMusic(): void {
    this.isPlayingMusic = false;
    if (this.schedulerTimer !== null) {
      clearInterval(this.schedulerTimer);
      this.schedulerTimer = null;
    }
  }

  public updateVisualBeat(dt: number): number {
    if (this.ctx && this.isPlayingMusic && !this.muted) {
      const now = this.ctx.currentTime;
      if (now >= this.lastKickVisualTime && now - this.lastKickVisualTime < 0.07) {
        this.beatPulseValue = 1.0;
      } else {
        this.beatPulseValue = Math.max(0, this.beatPulseValue - dt * 3.8);
      }
      this.snarePulseValue = Math.max(0, this.snarePulseValue - dt * 4.5);
    } else {
      // Subtle synthetic tempo pulse even when muted or before audio unlock so visuals stay alive
      const bpm = TRACK_PATTERNS[this.trackId].bpm;
      const beatPeriod = 60 / bpm;
      const phase = ((performance.now() * 0.001) % beatPeriod) / beatPeriod;
      this.beatPulseValue = Math.pow(Math.max(0, 1 - phase * 2.4), 2) * 0.65;
    }
    return this.beatPulseValue;
  }

  public getBeatPulse(): number {
    return this.beatPulseValue;
  }

  private scheduleLoop(): void {
    if (!this.ctx || !this.isPlayingMusic) return;
    const lookahead = 0.11;
    const pattern = TRACK_PATTERNS[this.trackId];
    const effectiveBpm = this.overdriveMode ? pattern.bpm + 6 : pattern.bpm;
    const stepDuration = 60 / effectiveBpm / 4; // 16th note

    while (this.nextStepTime < this.ctx.currentTime + lookahead) {
      this.scheduleStep(this.stepIndex, this.barIndex, this.nextStepTime, stepDuration, pattern);
      this.nextStepTime += stepDuration;
      this.stepIndex++;
      if (this.stepIndex >= 16) {
        this.stepIndex = 0;
        this.barIndex = (this.barIndex + 1) % 8;
      }
    }
  }

  private scheduleStep(
    step: number,
    bar: number,
    time: number,
    stepDur: number,
    pattern: TrackPattern,
  ): void {
    if (!this.ctx || !this.musicBus || !this.sidechainGain) return;

    const chordShift = pattern.chordProgression[bar % pattern.chordProgression.length];

    // 1. Punchy Kick + Sidechain ducking
    if (pattern.kick[step]) {
      this.triggerKick(time);
      this.lastKickVisualTime = time;
      // Sidechain pump on bass/synths
      this.sidechainGain.gain.cancelScheduledValues(time);
      this.sidechainGain.gain.setValueAtTime(0.32, time);
      this.sidechainGain.gain.exponentialRampToValueAtTime(1.0, time + stepDur * 2.4);
    }

    // 2. Crisp Cyber Snare
    if (pattern.snare[step]) {
      this.triggerSnare(time, step === 15 ? 0.45 : 0.85);
      this.snarePulseValue = 1.0;
    }

    // 3. Driving 16th Hi-Hats
    if (pattern.hat[step]) {
      const openHat = step === 2 || step === 10;
      this.triggerHat(time, openHat ? 0.1 : 0.045, openHat ? 0.28 : 0.18);
    }

    // 4. Rolling Cyber Saw Bassline
    const bassOffset = pattern.bassOffsets[step];
    if (bassOffset !== null) {
      const midi = pattern.rootMidi + chordShift + bassOffset;
      this.triggerBass(time, midiToFreq(midi), stepDur * 0.92, pattern.bassFilterBase);
    }

    // 5. Cyber Synth Lead Arpeggio (scales with gameplay intensity)
    const arpOffset = pattern.arpOffsets[step];
    if (arpOffset !== null && (this.intensity > 0.3 || step % 2 === 0)) {
      const octaveBoost = this.overdriveMode && step % 4 === 0 ? 12 : 0;
      const midi = pattern.rootMidi + 12 + chordShift + arpOffset + octaveBoost;
      const vol = 0.06 + this.intensity * 0.09;
      this.triggerArp(time, midiToFreq(midi), stepDur * 0.85, vol);
    }

    // 6. Atmospheric Cyber Pad Stab on bar start
    if (step === 0 && bar % 2 === 0) {
      this.triggerPadChord(time, pattern.rootMidi + 12 + chordShift, stepDur * 14);
    }
  }

  private triggerKick(time: number): void {
    if (!this.ctx || !this.musicBus) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(155, time);
    osc.frequency.exponentialRampToValueAtTime(42, time + 0.085);
    osc.frequency.exponentialRampToValueAtTime(30, time + 0.24);

    gain.gain.setValueAtTime(0.95, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.28);

    osc.connect(gain);
    gain.connect(this.musicBus);
    osc.start(time);
    osc.stop(time + 0.29);

    // Subtle punch click
    const clickOsc = this.ctx.createOscillator();
    const clickGain = this.ctx.createGain();
    clickOsc.type = 'triangle';
    clickOsc.frequency.setValueAtTime(950, time);
    clickOsc.frequency.exponentialRampToValueAtTime(120, time + 0.018);
    clickGain.gain.setValueAtTime(0.32, time);
    clickGain.gain.exponentialRampToValueAtTime(0.001, time + 0.02);
    clickOsc.connect(clickGain);
    clickGain.connect(this.musicBus);
    clickOsc.start(time);
    clickOsc.stop(time + 0.025);
  }

  private triggerSnare(time: number, velocity: number): void {
    if (!this.ctx || !this.musicBus || !this.noiseBuffer) return;

    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(1100, time);

    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(0.45 * velocity, time);
    nGain.gain.exponentialRampToValueAtTime(0.001, time + 0.16);

    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(this.musicBus);
    noise.start(time);
    noise.stop(time + 0.17);

    // Snare tonal punch
    const osc = this.ctx.createOscillator();
    const oGain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(220, time);
    osc.frequency.exponentialRampToValueAtTime(105, time + 0.07);
    oGain.gain.setValueAtTime(0.36 * velocity, time);
    oGain.gain.exponentialRampToValueAtTime(0.001, time + 0.09);

    osc.connect(oGain);
    oGain.connect(this.musicBus);
    osc.start(time);
    osc.stop(time + 0.1);
  }

  private triggerHat(time: number, duration: number, volume: number): void {
    if (!this.ctx || !this.musicBus || !this.noiseBuffer) return;
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(6800, time);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume * (0.65 + this.intensity * 0.45), time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicBus);
    noise.start(time);
    noise.stop(time + duration + 0.01);
  }

  private triggerBass(time: number, freq: number, dur: number, baseCutoff: number): void {
    if (!this.ctx || !this.sidechainGain) return;
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    osc1.type = 'sawtooth';
    osc2.type = 'square';
    osc1.frequency.setValueAtTime(freq, time);
    osc2.frequency.setValueAtTime(freq * 0.501, time);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    const peakCutoff = baseCutoff + this.intensity * 1300 + (this.overdriveMode ? 750 : 0);
    filter.frequency.setValueAtTime(peakCutoff, time);
    filter.frequency.exponentialRampToValueAtTime(baseCutoff * 0.45, time + dur);
    filter.Q.value = 4.2;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.24, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + dur);

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(this.sidechainGain);

    osc1.start(time);
    osc2.start(time);
    osc1.stop(time + dur + 0.01);
    osc2.stop(time + dur + 0.01);
  }

  private triggerArp(time: number, freq: number, dur: number, volume: number): void {
    if (!this.ctx || !this.sidechainGain || !this.delayNode) return;
    const osc = this.ctx.createOscillator();
    osc.type = this.overdriveMode ? 'sawtooth' : 'square';
    osc.frequency.setValueAtTime(freq, time);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2400 + this.intensity * 2600, time);
    filter.frequency.exponentialRampToValueAtTime(700, time + dur);
    filter.Q.value = 2.0;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(volume, time + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, time + dur);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.sidechainGain);
    gain.connect(this.delayNode);

    osc.start(time);
    osc.stop(time + dur + 0.02);
  }

  private triggerPadChord(time: number, rootMidi: number, dur: number): void {
    if (!this.ctx || !this.sidechainGain) return;
    const intervals = [0, 3, 7, 10];
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(880 + this.intensity * 900, time);
    filter.Q.value = 1.2;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(0.055 + this.intensity * 0.04, time + 0.22);
    gain.gain.exponentialRampToValueAtTime(0.001, time + dur);

    filter.connect(gain);
    gain.connect(this.sidechainGain);

    for (const iv of intervals) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(midiToFreq(rootMidi + iv), time);
      osc.detune.value = (Math.random() - 0.5) * 14;
      osc.connect(filter);
      osc.start(time);
      osc.stop(time + dur + 0.05);
    }
  }

  // ===================== PARKOUR SFX =====================

  public playLaneSwitch(): void {
    if (!this.ctx || !this.sfxBus || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(280, now);
    osc.frequency.exponentialRampToValueAtTime(640, now + 0.065);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
    osc.connect(gain);
    gain.connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  public playJump(isDouble: boolean): void {
    if (!this.ctx || !this.sfxBus || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = isDouble ? 'sawtooth' : 'sine';
    const startFreq = isDouble ? 360 : 210;
    const endFreq = isDouble ? 960 : 580;
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(endFreq, now + 0.14);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2400, now);

    gain.gain.setValueAtTime(isDouble ? 0.2 : 0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  public playSlide(): void {
    if (!this.ctx || !this.sfxBus || !this.noiseBuffer || this.muted) return;
    const now = this.ctx.currentTime;
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1900, now);
    filter.frequency.exponentialRampToValueAtTime(520, now + 0.22);
    filter.Q.value = 2.4;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxBus);
    noise.start(now);
    noise.stop(now + 0.25);
  }

  public playShardPickup(combo: number): void {
    if (!this.ctx || !this.sfxBus || this.muted) return;
    const now = this.ctx.currentTime;
    const pentatonic = [0, 3, 5, 7, 10, 12, 15, 17, 19, 24];
    const baseMidi = TRACK_PATTERNS[this.trackId].rootMidi + 24;
    const note = baseMidi + pentatonic[Math.min(combo, pentatonic.length - 1)];

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(midiToFreq(note), now);
    osc.frequency.exponentialRampToValueAtTime(midiToFreq(note + 12), now + 0.08);

    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);

    osc.connect(gain);
    gain.connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 0.14);
  }

  public playNearMiss(): void {
    if (!this.ctx || !this.sfxBus || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(1240, now + 0.09);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1600;

    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  public playPowerup(): void {
    if (!this.ctx || !this.sfxBus || this.muted) return;
    const now = this.ctx.currentTime;
    const notes = [62, 67, 74, 79];
    notes.forEach((m, idx) => {
      if (!this.ctx || !this.sfxBus) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      const t = now + idx * 0.045;
      osc.frequency.setValueAtTime(midiToFreq(m), t);
      gain.gain.setValueAtTime(0.2, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      osc.connect(gain);
      gain.connect(this.sfxBus);
      osc.start(t);
      osc.stop(t + 0.2);
    });
  }

  public playOverdrive(): void {
    if (!this.ctx || !this.sfxBus || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(110, now);
    osc.frequency.exponentialRampToValueAtTime(880, now + 0.35);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(300, now);
    filter.frequency.exponentialRampToValueAtTime(4200, now + 0.35);

    gain.gain.setValueAtTime(0.32, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 0.48);
  }

  public playHit(shielded: boolean): void {
    if (!this.ctx || !this.sfxBus || !this.noiseBuffer || this.muted) return;
    const now = this.ctx.currentTime;

    // Sub impact
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(shielded ? 320 : 150, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.28);
    gain.gain.setValueAtTime(0.45, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
    osc.connect(gain);
    gain.connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 0.34);

    // Metallic crunch noise
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(shielded ? 3200 : 1400, now);
    filter.frequency.exponentialRampToValueAtTime(220, now + 0.24);
    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(0.38, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(this.sfxBus);
    noise.start(now);
    noise.stop(now + 0.28);
  }

  public playMissionComplete(): void {
    if (!this.ctx || !this.sfxBus || this.muted) return;
    const now = this.ctx.currentTime;
    const notes = [62, 66, 69, 74, 78];
    notes.forEach((midi, idx) => {
      if (!this.ctx || !this.sfxBus) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      const t = now + idx * 0.065;
      osc.frequency.setValueAtTime(midiToFreq(midi), t);
      gain.gain.setValueAtTime(0.22, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(gain);
      gain.connect(this.sfxBus);
      osc.start(t);
      osc.stop(t + 0.3);
    });
  }

  public playRewardClaim(leveledUp: boolean): void {
    if (!this.ctx || !this.sfxBus || this.muted) return;
    const now = this.ctx.currentTime;
    const notes = leveledUp ? [62, 69, 74, 81, 86] : [69, 74, 81];
    notes.forEach((midi, idx) => {
      if (!this.ctx || !this.sfxBus) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'square';
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 2400;
      const t = now + idx * 0.055;
      osc.frequency.setValueAtTime(midiToFreq(midi), t);
      gain.gain.setValueAtTime(0.14, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.sfxBus);
      osc.start(t);
      osc.stop(t + 0.24);
    });
  }

  public dispose(): void {
    this.stopMusic();
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
