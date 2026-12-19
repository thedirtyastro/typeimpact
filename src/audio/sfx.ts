
type MusicTheme = 'clean' | 'volcano' | 'forest' | 'moon' | 'factory';

interface MusicPreset {
  chords: number[][]; // MIDI notes
  cutoff: number;
  wave: OscillatorType;
  arp: boolean;
  tick: boolean;
  rumble: boolean;
  chordSeconds: number;
}

const MUSIC_PRESETS: Record<MusicTheme, MusicPreset> = {
  clean: { chords: [[48, 55, 62, 64], [45, 52, 59, 60], [41, 48, 55, 57], [43, 50, 57, 59]], cutoff: 1300, wave: 'triangle', arp: true, tick: false, rumble: false, chordSeconds: 4 },
  volcano: { chords: [[38, 45, 53, 60], [34, 41, 50, 57], [36, 43, 52, 58], [33, 40, 49, 55]], cutoff: 650, wave: 'sawtooth', arp: false, tick: false, rumble: true, chordSeconds: 5 },
  forest: { chords: [[43, 50, 59, 64], [40, 47, 55, 62], [48, 55, 64, 71], [50, 57, 66, 72]], cutoff: 1700, wave: 'triangle', arp: true, tick: false, rumble: false, chordSeconds: 4.5 },
  moon: { chords: [[45, 52, 59, 67], [41, 48, 55, 64], [50, 57, 64, 72], [40, 47, 54, 62]], cutoff: 2400, wave: 'sine', arp: true, tick: false, rumble: false, chordSeconds: 6 },
  factory: { chords: [[40, 47, 55, 62], [36, 43, 52, 59], [33, 40, 48, 55], [35, 42, 50, 57]], cutoff: 900, wave: 'sawtooth', arp: false, tick: true, rumble: false, chordSeconds: 4 },
};

const midiToHz = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private volume = 0.8;
  private noiseBuffer: AudioBuffer | null = null;

  // ambient music
  private musicEnabled = true;
  private musicVolume = 0.45;
  private musicTheme: MusicTheme = 'clean';
  private musicNodes: {
    master: GainNode;
    filter: BiquadFilterNode;
    oscs: OscillatorNode[];
    extra: AudioNode[];
    timer: number;
    step: number;
  } | null = null;

  public setMuted(muted: boolean) {
    this.muted = muted;
    this.refreshMusic();
  }

  /* ---------------- ambient music ---------------- */
  public setMusicEnabled(enabled: boolean) {
    this.musicEnabled = enabled;
    this.refreshMusic();
  }

  public setMusicVolume(vol: number) {
    this.musicVolume = Math.max(0, Math.min(1, vol));
    if (this.musicNodes && this.ctx) {
      this.musicNodes.master.gain.setTargetAtTime(this.musicVolume * 0.16, this.ctx.currentTime, 0.2);
    }
  }

  public setMusicTheme(theme: MusicTheme) {
    if (theme === this.musicTheme) return;
    this.musicTheme = theme;
    if (this.musicNodes) {
      this.stopMusic();
      this.refreshMusic();
    }
  }

  /** Call from a user gesture: browsers only allow audio after one. */
  public kickMusic() {
    this.refreshMusic();
  }

  private refreshMusic() {
    const shouldPlay = this.musicEnabled && !this.muted && this.musicVolume > 0;
    if (!shouldPlay) {
      this.stopMusic();
      return;
    }
    if (this.musicNodes) return;
    const ctx = this.ensureContext();
    if (!ctx || ctx.state === 'closed') return;
    this.startMusic(ctx);
  }

  private startMusic(ctx: AudioContext) {
    const preset = MUSIC_PRESETS[this.musicTheme];
    const master = ctx.createGain();
    master.gain.value = 0;
    master.gain.setTargetAtTime(this.musicVolume * 0.16, ctx.currentTime, 1.2);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = preset.cutoff;
    filter.Q.value = 0.7;
    filter.connect(master);
    master.connect(ctx.destination);

    // slow filter sweep for movement
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.value = 0.07;
    lfoGain.gain.value = preset.cutoff * 0.35;
    lfo.connect(lfoGain).connect(filter.frequency);
    lfo.start();

    const oscs: OscillatorNode[] = [];
    const first = preset.chords[0];
    for (let n = 0; n < 4; n++) {
      for (const detune of [-7, 7]) {
        const o = ctx.createOscillator();
        o.type = preset.wave;
        o.frequency.value = midiToHz(first[n]);
        o.detune.value = detune;
        const g = ctx.createGain();
        g.gain.value = n === 0 ? 0.32 : 0.2;
        o.connect(g).connect(filter);
        o.start();
        oscs.push(o);
      }
    }
    const extra: AudioNode[] = [lfo, lfoGain];
    if (preset.rumble) {
      const r = ctx.createOscillator();
      r.type = 'sine';
      r.frequency.value = 41;
      const rg = ctx.createGain();
      rg.gain.value = 0.35;
      r.connect(rg).connect(master);
      r.start();
      extra.push(r, rg);
    }

    const nodes = { master, filter, oscs, extra, timer: 0, step: 0 };
    const beat = 0.5;
    let chordIndex = 0;
    let beatsInChord = 0;
    const beatsPerChord = Math.round(preset.chordSeconds / beat);
    const tick = () => {
      if (!this.ctx || this.musicNodes !== nodes) return;
      const now = this.ctx.currentTime;
      if (beatsInChord >= beatsPerChord) {
        beatsInChord = 0;
        chordIndex = (chordIndex + 1) % preset.chords.length;
        const chord = preset.chords[chordIndex];
        oscs.forEach((o, i) => o.frequency.setTargetAtTime(midiToHz(chord[Math.floor(i / 2)]), now, 0.6));
      }
      const chord = preset.chords[chordIndex];
      if (preset.arp && (nodes.step % 2 === 0 || this.musicTheme === 'clean')) {
        const note = chord[(nodes.step * 3) % 4] + 24;
        const o = this.ctx.createOscillator();
        o.type = 'sine';
        o.frequency.value = midiToHz(note);
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0, now);
        g.gain.linearRampToValueAtTime(0.09, now + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, now + (this.musicTheme === 'moon' ? 2.2 : 1.1));
        o.connect(g).connect(master);
        o.start(now);
        o.stop(now + 2.4);
      }
      if (preset.tick && this.noiseBuffer) {
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const hp = this.ctx.createBiquadFilter();
        hp.type = 'bandpass';
        hp.frequency.value = nodes.step % 4 === 0 ? 900 : 3200;
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(nodes.step % 4 === 0 ? 0.5 : 0.18, now);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);
        src.connect(hp).connect(g).connect(master);
        src.start(now);
        src.stop(now + 0.12);
      }
      nodes.step++;
      beatsInChord++;
    };
    nodes.timer = window.setInterval(tick, beat * 1000);
    this.musicNodes = nodes;
  }

  private stopMusic() {
    const n = this.musicNodes;
    if (!n || !this.ctx) {
      this.musicNodes = null;
      return;
    }
    this.musicNodes = null;
    window.clearInterval(n.timer);
    const now = this.ctx.currentTime;
    n.master.gain.cancelScheduledValues(now);
    n.master.gain.setTargetAtTime(0, now, 0.25);
    window.setTimeout(() => {
      for (const o of n.oscs) {
        try { o.stop(); } catch { /* already stopped */ }
      }
      for (const x of n.extra) {
        if (x instanceof OscillatorNode) {
          try { x.stop(); } catch { /* already stopped */ }
        }
        x.disconnect();
      }
      n.master.disconnect();
    }, 1200);
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setVolume(vol: number) {
    this.volume = Math.max(0, Math.min(1, vol));
  }

  public getVolume(): number {
    return this.volume;
  }

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (!this.noiseBuffer && this.ctx) {
      const length = Math.floor(this.ctx.sampleRate * 0.25);
      const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buffer;
    }
    return this.ctx;
  }

  public playKeyHit(combo: number) {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const jitter = 0.94 + Math.random() * 0.12;
    const comboBoost = Math.min(combo, 50) * 4;

    // Mechanical switch thock
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime((175 + comboBoost * 0.5) * jitter, now);
    osc.frequency.exponentialRampToValueAtTime(58, now + 0.065);

    gain.gain.setValueAtTime(0.24 * this.volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.075);

    // Crisp keycap clack transient
    if (this.noiseBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(2400 * jitter, now);
      filter.Q.setValueAtTime(2.2, now);

      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.18 * this.volume, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.035);

      src.connect(filter);
      filter.connect(nGain);
      nGain.connect(ctx.destination);
      src.start(now);
      src.stop(now + 0.04);
    }
  }

  public playWordClear(combo: number) {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;

    // Deep arcade punch
    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(140, now);
    sub.frequency.exponentialRampToValueAtTime(38, now + 0.22);
    subGain.gain.setValueAtTime(0.32 * this.volume, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    sub.connect(subGain);
    subGain.connect(ctx.destination);
    sub.start(now);
    sub.stop(now + 0.25);

    // Shatter noise burst
    if (this.noiseBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const filter = ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.setValueAtTime(900, now);

      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.18 * this.volume, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

      src.connect(filter);
      filter.connect(nGain);
      nGain.connect(ctx.destination);
      src.start(now);
      src.stop(now + 0.17);
    }

    // Harmonic chime
    const baseFreq = combo >= 24 ? 659.25 : 523.25;
    const notes = [baseFreq, baseFreq * 1.25];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.045);
      gain.gain.setValueAtTime(0.1 * this.volume, now + idx * 0.045);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.045 + 0.22);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.045);
      osc.stop(now + idx * 0.045 + 0.24);
    });
  }

  public playError() {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(115, now);
    osc.frequency.exponentialRampToValueAtTime(68, now + 0.11);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(480, now);

    gain.gain.setValueAtTime(0.16 * this.volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  public playLevelCleared() {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const chord = [523.25, 659.25, 783.99, 1046.5];
    chord.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t = now + idx * 0.07;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.14 * this.volume, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.48);
    });
  }
}

export const soundEngine = new SoundEngine();
