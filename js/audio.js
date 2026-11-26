// Web Audio API Synthesizer:
// Pro Race Car Engine (6-speed gear shifts, exhaust saturation, turbo whine)
// + Wolfdog Bark, SFX & 4 Urban Music Tracks (Trap, Boom Bap, Urbano/Dembow, Drill)

class AudioEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.musicGain = null;
    this.sfxGain = null;
    this.muted = false;
    this.initialized = false;

    // Mustang V8 Muscle Engine nodes
    this.engineSubOsc = null;
    this.engineOsc1 = null;
    this.engineOsc2 = null;
    this.engineLfoOsc = null;
    this.engineLfoGain = null;
    this.engineFilter = null;
    this.engineBodyFilter = null;
    this.engineShaper = null;
    this.engineGain = null;
    this.currentGear = 1;
    this.smoothedRpm = 0.15;

    // Music sequencer state (Urban styles)
    this.tracks = [
      { id: 0, name: 'Calle Nocturna', genre: 'Urban Trap', bpm: 136 },
      { id: 1, name: 'Flow en la Autopista', genre: 'Hip-Hop Boom Bap', bpm: 94 },
      { id: 2, name: 'Asfalto & Dembow', genre: 'Urbano / Reggaetón', bpm: 96 },
      { id: 3, name: 'Neon Drill', genre: 'Urban Drill', bpm: 140 }
    ];
    this.currentTrackIndex = 0;
    this.isPlayingMusic = false;
    this.currentStep = 0;
    this.nextNoteTime = 0;
    this.schedulerTimer = null;
    this.beatPulse = 0;
    this.noiseBuffer = null;
    this.distortionCurve = null;
    this.warmSaturationCurve = null;
  }

  init() {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume();
      }
      return;
    }

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.muted ? 0 : 0.75;
    this.masterGain.connect(this.ctx.destination);

    this.musicGain = this.ctx.createGain();
    this.musicGain.gain.value = 0.45;
    this.musicGain.connect(this.masterGain);

    this.sfxGain = this.ctx.createGain();
    this.sfxGain.gain.value = 0.7;
    this.sfxGain.connect(this.masterGain);

    this._createNoiseBuffer();
    this._createDistortionCurves();
    this._setupEngineSound();

    this.initialized = true;
  }

  _createNoiseBuffer() {
    const sampleRate = this.ctx.sampleRate;
    const length = sampleRate * 1.5;
    const buffer = this.ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
  }

  _createDistortionCurves() {
    const samples = 256;
    const curve = new Float32Array(samples);
    const warm = new Float32Array(samples);
    const deg = Math.PI / 180;
    for (let i = 0; i < samples; ++i) {
      const x = (i * 2) / samples - 1;
      curve[i] = ((3 + 22) * x * 20 * deg) / (Math.PI + 22 * Math.abs(x));
      warm[i] = Math.tanh(x * 4.2);
    }
    this.distortionCurve = curve;
    this.warmSaturationCurve = warm;
  }

  _setupEngineSound() {
    // Deep Mustang V8 sub-bass chestiness
    this.engineSubOsc = this.ctx.createOscillator();
    this.engineSubOsc.type = 'sine';
    this.engineSubOsc.frequency.value = 28;

    // Cross-plane V8 firing oscillators (fundamental + throaty 1.5x fifth harmonic)
    this.engineOsc1 = this.ctx.createOscillator();
    this.engineOsc2 = this.ctx.createOscillator();
    this.engineOsc1.type = 'sawtooth';
    this.engineOsc2.type = 'sawtooth';
    this.engineOsc1.frequency.value = 54;
    this.engineOsc2.frequency.value = 81;

    // Choppy V8 cam-lope LFO (gives the classic Mustang "glug-glug-glug" rumble)
    this.engineLfoOsc = this.ctx.createOscillator();
    this.engineLfoOsc.type = 'triangle';
    this.engineLfoOsc.frequency.value = 8.5;
    this.engineLfoGain = this.ctx.createGain();
    this.engineLfoGain.gain.value = 65;

    // Gritty exhaust saturation
    this.engineShaper = this.ctx.createWaveShaper();
    this.engineShaper.curve = this.warmSaturationCurve;

    // Low-mid muscle exhaust resonance
    this.engineBodyFilter = this.ctx.createBiquadFilter();
    this.engineBodyFilter.type = 'peaking';
    this.engineBodyFilter.frequency.value = 145;
    this.engineBodyFilter.Q.value = 2.2;
    this.engineBodyFilter.gain.value = 8.5;

    // Deep lowpass so it roars in the lows/mids without high buzz
    this.engineFilter = this.ctx.createBiquadFilter();
    this.engineFilter.type = 'lowpass';
    this.engineFilter.frequency.value = 210;
    this.engineFilter.Q.value = 2.0;

    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0.0;

    this.engineSubOsc.connect(this.engineBodyFilter);
    this.engineOsc1.connect(this.engineShaper);
    this.engineOsc2.connect(this.engineShaper);
    this.engineShaper.connect(this.engineBodyFilter);

    this.engineBodyFilter.connect(this.engineFilter);
    this.engineLfoOsc.connect(this.engineLfoGain);
    this.engineLfoGain.connect(this.engineFilter.frequency);

    this.engineFilter.connect(this.engineGain);
    this.engineGain.connect(this.sfxGain);

    this.engineSubOsc.start();
    this.engineOsc1.start();
    this.engineOsc2.start();
    this.engineLfoOsc.start();
  }

  updateEngine(speedRatio, isGrounded, isNitro, isActive) {
    if (!this.initialized || !this.engineGain) return;
    const now = this.ctx.currentTime;
    if (!isActive) {
      this.engineGain.gain.setTargetAtTime(0, now, 0.08);
      return;
    }

    // 6-speed Mustang GT gearbox RPM curve
    const clamped = Math.max(0, Math.min(1.45, speedRatio));
    const gearThresholds = [0, 0.19, 0.38, 0.58, 0.80, 1.04, 1.5];
    let gear = 1;
    for (let g = 1; g <= 6; g++) {
      if (clamped >= gearThresholds[g - 1]) gear = g;
    }

    if (gear > this.currentGear && clamped > 0.15) {
      this._playGearShiftPop();
    }
    this.currentGear = gear;

    const gMin = gearThresholds[gear - 1];
    const gMax = gearThresholds[gear];
    const gearProgress = Math.max(0, Math.min(1, (clamped - gMin) / (gMax - gMin || 0.2)));

    const targetRpm = clamped < 0.03 ? 0.14 : 0.34 + gearProgress * 0.66 + (isNitro ? 0.14 : 0) + (isGrounded ? 0 : 0.07);
    this.smoothedRpm += (targetRpm - this.smoothedRpm) * 0.22;

    // Deep V8 firing frequency (26Hz idle rumble -> ~115Hz roaring redline)
    const firingFreq = 26 + this.smoothedRpm * 88;
    this.engineSubOsc.frequency.setTargetAtTime(firingFreq * 0.5, now, 0.04);
    this.engineOsc1.frequency.setTargetAtTime(firingFreq, now, 0.04);
    this.engineOsc2.frequency.setTargetAtTime(firingFreq * 1.495, now, 0.04); // Classic cross-plane V8 growl

    // LFO chops faster & deeper at low RPM (idle lope), smooths out at high RPM
    const lfoRate = 7.5 + this.smoothedRpm * 18;
    const lfoDepth = 85 - this.smoothedRpm * 40;
    this.engineLfoOsc.frequency.setTargetAtTime(lfoRate, now, 0.05);
    this.engineLfoGain.gain.setTargetAtTime(lfoDepth, now, 0.05);

    // Muscular low-mid filter sweep
    const cutoff = 185 + this.smoothedRpm * 640 + (isNitro ? 340 : 0);
    this.engineFilter.frequency.setTargetAtTime(cutoff, now, 0.05);
    this.engineBodyFilter.frequency.setTargetAtTime(115 + this.smoothedRpm * 120, now, 0.06);

    const masterVol = 0.08 + this.smoothedRpm * 0.075 + (isNitro ? 0.035 : 0);
    this.engineGain.gain.setTargetAtTime(masterVol, now, 0.06);
  }

  _playGearShiftPop() {
    if (!this.initialized) return;
    const now = this.ctx.currentTime;
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(260, now);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    noise.start(now);
    noise.stop(now + 0.1);
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.initialized && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 0.75, this.ctx.currentTime, 0.03);
    }
    return this.muted;
  }

  // --- SFX ---
  playJump() {
    if (!this.initialized) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(110, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.18);
    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.23);
  }

  playLanding(intensity = 0.5) {
    if (!this.initialized) return;
    const now = this.ctx.currentTime;
    const vol = Math.min(0.35, 0.1 + intensity * 0.22);
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(125, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.16);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.19);
  }

  playImpact(intensity = 0.7) {
    if (!this.initialized) return;
    const now = this.ctx.currentTime;
    const vol = Math.min(0.48, 0.18 + intensity * 0.3);

    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(650, now);
    filter.Q.value = 1.1;
    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(vol, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(this.sfxGain);
    noise.start(now);
    noise.stop(now + 0.3);

    const osc = this.ctx.createOscillator();
    const oGain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(32, now + 0.22);
    oGain.gain.setValueAtTime(vol * 0.85, now);
    oGain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(oGain);
    oGain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.25);
  }

  playBrake() {
    if (!this.initialized) return;
    const now = this.ctx.currentTime;
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1900, now);
    filter.Q.value = 5.5;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.07, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    noise.start(now);
    noise.stop(now + 0.15);
  }

  playNitro() {
    if (!this.initialized) return;
    const now = this.ctx.currentTime;
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(420, now);
    filter.frequency.exponentialRampToValueAtTime(2200, now + 0.25);
    filter.Q.value = 1.6;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    noise.start(now);
    noise.stop(now + 0.34);
  }

  playCassettePickup() {
    if (!this.initialized) return;
    const now = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      const t = now + i * 0.055;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.18, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.22);
    });
  }

  playNitroPickup() {
    if (!this.initialized) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(380, now);
    osc.frequency.exponentialRampToValueAtTime(980, now + 0.18);
    gain.gain.setValueAtTime(0.2, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.23);
  }

  playBark() {
    if (!this.initialized) return;
    const now = this.ctx.currentTime;
    [0, 0.17].forEach((offset, idx) => {
      const t = now + offset;
      const osc = this.ctx.createOscillator();
      const formant = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();

      osc.type = 'sawtooth';
      const startF = idx === 0 ? 430 : 490;
      osc.frequency.setValueAtTime(startF * 0.72, t);
      osc.frequency.exponentialRampToValueAtTime(startF, t + 0.035);
      osc.frequency.exponentialRampToValueAtTime(165, t + 0.13);

      formant.type = 'bandpass';
      formant.frequency.setValueAtTime(760, t);
      formant.frequency.exponentialRampToValueAtTime(420, t + 0.12);
      formant.Q.value = 2.6;

      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.36, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);

      osc.connect(formant);
      formant.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.15);
    });
  }

  playVictory() {
    if (!this.initialized) return;
    const now = this.ctx.currentTime;
    const chord = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    chord.forEach((f, i) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      const t = now + i * 0.09;
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.14, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.58);
    });
  }

  playGameOver() {
    if (!this.initialized) return;
    const now = this.ctx.currentTime;
    const notes = [330, 293.66, 246.94, 196];
    notes.forEach((f, i) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      const t = now + i * 0.16;
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.15, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.36);
    });
  }

  // --- PROCEDURAL URBAN MUSIC SEQUENCER ---
  startMusic(trackIndex = 0) {
    this.init();
    this.currentTrackIndex = trackIndex % this.tracks.length;
    if (this.isPlayingMusic) return;
    this.isPlayingMusic = true;
    this.currentStep = 0;
    this.nextNoteTime = this.ctx.currentTime + 0.05;
    this.schedulerTimer = setInterval(() => this._scheduleLoop(), 25);
  }

  stopMusic() {
    this.isPlayingMusic = false;
    if (this.schedulerTimer) {
      clearInterval(this.schedulerTimer);
      this.schedulerTimer = null;
    }
  }

  setTrack(trackIndex) {
    this.currentTrackIndex = ((trackIndex % this.tracks.length) + this.tracks.length) % this.tracks.length;
    return this.tracks[this.currentTrackIndex];
  }

  getCurrentTrack() {
    return this.tracks[this.currentTrackIndex];
  }

  _scheduleLoop() {
    if (!this.initialized || !this.isPlayingMusic) return;
    const track = this.tracks[this.currentTrackIndex];
    const secondsPer16th = 60 / track.bpm / 4;
    while (this.nextNoteTime < this.ctx.currentTime + 0.12) {
      this._scheduleStep(this.currentStep, this.nextNoteTime, this.currentTrackIndex);
      this.nextNoteTime += secondsPer16th;
      this.currentStep = (this.currentStep + 1) % 32;
    }
  }

  _scheduleStep(step, time, trackId) {
    if (step % 4 === 0) {
      this.beatPulse = 1.0;
    }

    if (trackId === 0) this._playUrbanTrapStep(step, time);
    else if (trackId === 1) this._playBoomBapStep(step, time);
    else if (trackId === 2) this._playDembowStep(step, time);
    else this._playUrbanDrillStep(step, time);
  }

  _kick(time, punch = 140, len = 0.22, vol = 0.58) {
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(punch, time);
    osc.frequency.exponentialRampToValueAtTime(38, time + len * 0.72);
    gain.gain.setValueAtTime(vol, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + len);
    osc.connect(gain);
    gain.connect(this.musicGain);
    osc.start(time);
    osc.stop(time + len + 0.02);
  }

  _808Bass(freq, time, dur = 0.45, slideTo = null) {
    const osc = this.ctx.createOscillator();
    const shaper = this.ctx.createWaveShaper();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, time);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(slideTo, time + dur * 0.5);
    }
    shaper.curve = this.warmSaturationCurve;
    gain.gain.setValueAtTime(0.45, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + dur);
    osc.connect(shaper);
    shaper.connect(gain);
    gain.connect(this.musicGain);
    osc.start(time);
    osc.stop(time + dur + 0.02);
  }

  _clapSnare(time, vol = 0.28) {
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1650;
    filter.Q.value = 1.1;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.14);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicGain);
    noise.start(time);
    noise.stop(time + 0.15);
  }

  _hat(time, vol = 0.08, open = false) {
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 7200;
    const gain = this.ctx.createGain();
    const dur = open ? 0.15 : 0.035;
    gain.gain.setValueAtTime(vol, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + dur);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicGain);
    noise.start(time);
    noise.stop(time + dur + 0.01);
  }

  _synthNote(freq, time, dur, type = 'triangle', vol = 0.12, cutoff = 1800) {
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, time);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoff, time);
    filter.frequency.exponentialRampToValueAtTime(Math.max(240, cutoff * 0.35), time + dur);

    gain.gain.setValueAtTime(vol, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + dur);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicGain);
    osc.start(time);
    osc.stop(time + dur + 0.02);
  }

  // Track 0: Urban Trap (136 BPM half-time feel, 808s + rolling hats + dark bell)
  _playUrbanTrapStep(step, time) {
    const kickSteps = [0, 6, 10, 16, 22, 28];
    if (kickSteps.includes(step)) {
      this._kick(time, 130, 0.22, 0.56);
      const subFreq = step < 16 ? 55 : 49; // A1 -> G1
      this._808Bass(subFreq, time, 0.52);
    }
    if (step % 16 === 8) this._clapSnare(time, 0.32);

    // Trap hi-hat rolls
    if (step % 2 === 0 || step === 13 || step === 14 || step === 15 || step === 29 || step === 30) {
      this._hat(time, step % 4 === 0 ? 0.09 : 0.055, step === 14);
    }

    // Dark urban bell melody (A minor)
    const bells = [440, 0, 523.25, 0, 659.25, 0, 587.33, 0, 392, 0, 440, 0, 523.25, 0, 493.88, 0];
    const b = bells[step % 16];
    if (b > 0 && step % 2 === 0) {
      this._synthNote(b, time, 0.32, 'sine', 0.13, 2800);
    }
  }

  // Track 1: Hip-Hop Boom Bap (94 BPM, groovy chords + deep bass)
  _playBoomBapStep(step, time) {
    const swing = (step % 2 === 1) ? 0.022 : 0;
    const t = time + swing;

    if (step === 0 || step === 3 || step === 10 || step === 16 || step === 21 || step === 26) {
      this._kick(t, 125, 0.2, 0.58);
    }
    if (step % 8 === 4) this._clapSnare(t, 0.3);
    if (step % 2 === 0) this._hat(t, 0.065, step % 16 === 14);

    // Warm electric piano minor 7th chords
    if (step === 0 || step === 16) {
      const chord = step === 0 ? [220, 261.63, 329.63, 392] : [174.61, 220, 261.63, 329.63];
      chord.forEach(f => this._synthNote(f, t, 0.55, 'triangle', 0.075, 1300));
    }

    // Groovy urban bassline
    const bass = [110, 0, 0, 110, 0, 130.81, 0, 146.83, 87.31, 0, 0, 87.31, 0, 98, 0, 110];
    const bn = bass[step % 16];
    if (bn > 0) this._808Bass(bn * 0.65, t, 0.28);
  }

  // Track 2: Urbano / Reggaetón Dembow (96 BPM)
  _playDembowStep(step, time) {
    // Classic Dembow kick on every beat (0, 4, 8, 12...)
    if (step % 4 === 0) {
      this._kick(time, 145, 0.2, 0.62);
      const root = step < 16 ? 73.42 : 65.41; // D2 -> C2
      this._808Bass(root, time, 0.32);
    }
    // Syncopated Dembow snare (3, 6, 11, 14...)
    if (step % 8 === 3 || step % 8 === 6) {
      this._clapSnare(time, 0.32);
    }
    if (step % 2 === 1) this._hat(time, 0.055, false);

    // Catchy urban synth pluck
    const pluck = [293.66, 0, 349.23, 440, 0, 349.23, 293.66, 0, 261.63, 0, 329.63, 392, 0, 329.63, 261.63, 0];
    const p = pluck[step % 16];
    if (p > 0) {
      this._synthNote(p, time, 0.18, 'sawtooth', 0.095, 1900);
    }
  }

  // Track 3: Urban Drill (140 BPM, sliding 808s & syncopated snares)
  _playUrbanDrillStep(step, time) {
    if (step === 0 || step === 10 || step === 16 || step === 26) {
      this._kick(time, 140, 0.22, 0.6);
    }
    // Drill snare on beat 3 (8) and offset beat 4.5 (14)
    if (step % 16 === 8 || step % 16 === 14) {
      this._clapSnare(time, 0.32);
    }
    // Syncopated drill hi-hat pattern
    if ([0, 2, 3, 6, 8, 11, 12, 14].includes(step % 16)) {
      this._hat(time, 0.075, step % 16 === 11);
    }

    // Sliding 808 bass
    if (step === 0) this._808Bass(55, time, 0.65);
    if (step === 10) this._808Bass(55, time, 0.42, 82.41);
    if (step === 16) this._808Bass(49, time, 0.65);
    if (step === 26) this._808Bass(65.41, time, 0.42, 49);

    // Moody dark piano motif
    const keys = [440, 0, 0, 415.3, 0, 0, 349.23, 0, 329.63, 0, 0, 349.23, 0, 0, 392, 0];
    const k = keys[step % 16];
    if (k > 0) this._synthNote(k, time, 0.26, 'triangle', 0.11, 1500);
  }
}
