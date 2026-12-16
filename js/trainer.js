export class TransitionTrainer {
  constructor({ onBeat, onSwitchChord, onStateChange } = {}) {
    this.onBeat = onBeat;
    this.onSwitchChord = onSwitchChord;
    this.onStateChange = onStateChange;

    this.chords = [];
    this.bpm = 70;
    this.beatsPerChord = 4;
    this.isRunning = false;
    this.timerId = null;
    this.beatIndex = 0;
    this.chordIndex = 0;
  }

  setProgression(chords) {
    this.chords = Array.isArray(chords) && chords.length ? chords : [];
    if (this.chordIndex >= this.chords.length) {
      this.chordIndex = 0;
    }
  }

  getNextChord() {
    if (!this.chords.length) return null;
    return this.chords[this.chordIndex] || this.chords[0];
  }

  setBpm(bpm) {
    const parsed = Number(bpm);
    if (!Number.isFinite(parsed) || parsed <= 0) return;
    this.bpm = parsed;
    if (this.isRunning) {
      this._restartTimer();
    }
  }

  _restartTimer() {
    clearInterval(this.timerId);
    const intervalMs = (60 / this.bpm) * 1000;
    this.timerId = setInterval(() => this._tick(), intervalMs);
  }

  _tick() {
    if (!this.chords.length) return;

    const isAccent = this.beatIndex === 0;
    if (typeof this.onBeat === "function") {
      this.onBeat(this.beatIndex, isAccent);
    }

    if (isAccent) {
      const currentChord = this.chords[this.chordIndex];
      const nextChord = this.chords[(this.chordIndex + 1) % this.chords.length];
      if (typeof this.onSwitchChord === "function") {
        this.onSwitchChord(currentChord, nextChord, this.chordIndex);
      }
      this.chordIndex = (this.chordIndex + 1) % this.chords.length;
    }

    this.beatIndex = (this.beatIndex + 1) % this.beatsPerChord;
  }

  start() {
    if (this.isRunning || !this.chords.length) return;
    this.isRunning = true;
    this.beatIndex = 0;
    this.chordIndex = 0;
    if (typeof this.onStateChange === "function") {
      this.onStateChange(true);
    }
    this._tick();
    this._restartTimer();
  }

  stop() {
    this.isRunning = false;
    clearInterval(this.timerId);
    this.timerId = null;
    this.beatIndex = 0;
    this.chordIndex = 0;
    if (typeof this.onStateChange === "function") {
      this.onStateChange(false);
    }
  }

  toggle() {
    if (this.isRunning) this.stop();
    else this.start();
  }
}