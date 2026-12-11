// Web Audio API synthesizer for plucked strings and metronome clicks

class GuitarAudioEngine {
  constructor() {
    this.ctx = null;
    this.unlocked = false;
  }

  ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume();
    }
    return this.ctx;
  }

  unlock() {
    if (this.unlocked) return;
    try {
      const ctx = this.ensureContext();
      const buffer = ctx.createBuffer(1, 1, 22050);
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(ctx.destination);
      source.start(0);
      this.unlocked = true;
    } catch {
      // Ignore unlock errors before user gesture
    }
  }

  midiToFreq(midi) {
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  pluckMidi(midi, startTimeOffset = 0, duration = 1.4, gainPeak = 0.22) {
    const ctx = this.ensureContext();
    const now = ctx.currentTime + startTimeOffset;
    const freq = this.midiToFreq(midi);

    // Fundamental + warm harmonic overtone for a plucked string timbre
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc1.type = "triangle";
    osc1.frequency.setValueAtTime(freq, now);

    osc2.type = "sine";
    osc2.frequency.setValueAtTime(freq * 2, now);

    const osc2Gain = ctx.createGain();
    osc2Gain.gain.setValueAtTime(0.18, now);

    filter.type = "lowpass";
    filter.frequency.setValueAtTime(Math.min(freq * 6, 4200), now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(freq * 1.4, 220), now + duration);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc1.connect(filter);
    osc2.connect(osc2Gain);
    osc2Gain.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + duration + 0.05);
    osc2.stop(now + duration + 0.05);
  }

  strumChord(openStrings, frets, { arpeggio = false, stepDelay = 0.055, stringNotes = null } = {}) {
    this.ensureContext();
    let activeIdx = 0;

    openStrings.forEach((s, i) => {
      const notesOnString = Array.isArray(stringNotes?.[i]) && stringNotes[i].length > 0
        ? [...stringNotes[i]].sort((a, b) => a.fret - b.fret)
        : null;

      if (notesOnString) {
        notesOnString.forEach((n) => {
          const delay = arpeggio ? activeIdx * 0.16 : activeIdx * stepDelay;
          this.pluckMidi(s.midi + n.fret, delay, arpeggio ? 1.5 : 1.7, 0.18);
          activeIdx += 1;
        });
        return;
      }

      const fret = frets[i];
      if (fret < 0) return; // muted string
      const delay = arpeggio ? activeIdx * 0.16 : activeIdx * stepDelay;
      this.pluckMidi(s.midi + fret, delay, arpeggio ? 1.5 : 1.7, 0.18);
      activeIdx += 1;
    });
  }

  playMetronomeTick(isAccent = false) {
    const ctx = this.ensureContext();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = "sine";
    osc.frequency.setValueAtTime(isAccent ? 1050 : 760, now);
    osc.frequency.exponentialRampToValueAtTime(280, now + 0.045);

    gain.gain.setValueAtTime(isAccent ? 0.16 : 0.1, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.05);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + 0.06);
  }
}

export const guitarAudio = new GuitarAudioEngine();

if (typeof window !== "undefined") {
  const unlockOnce = () => {
    guitarAudio.unlock();
    window.removeEventListener("touchstart", unlockOnce);
    window.removeEventListener("pointerdown", unlockOnce);
  };
  window.addEventListener("touchstart", unlockOnce, { passive: true });
  window.addEventListener("pointerdown", unlockOnce, { passive: true });
}
