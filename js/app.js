import { CHORDS, OPEN_STRINGS } from "../data/chords.js";
import { guitarAudio } from "./audio.js";
import { renderFretboard } from "./fretboard.js";
import { TransitionTrainer } from "./trainer.js";

const MIN_TRAINER_CHORDS = 2;
const MAX_TRAINER_CHORDS = 4;

const state = {
  selectedChordId: CHORDS[0].id,
  familyFilter: "ALL",
  showNotes: false,
  trainerChordIds: [
    CHORDS[0].id,
    (CHORDS[1] || CHORDS[0]).id,
  ],
};

// DOM references
const chordListEl = document.getElementById("chordList");
const chordCountEl = document.getElementById("chordCount");
const keyFilterEl = document.getElementById("keyFilter");
const chordNameEl = document.getElementById("chordName");
const chordSymbolEl = document.getElementById("chordSymbol");
const chordDifficultyEl = document.getElementById("chordDifficulty");
const chordNotesEl = document.getElementById("chordNotes");
const fretboardContainerEl = document.getElementById("fretboardContainer");
const chordReferenceImgEl = document.getElementById("chordReferenceImg");
const imageFallbackEl = document.getElementById("imageFallback");
const chordCaptionEl = document.getElementById("chordCaption");
const fingerStepsEl = document.getElementById("fingerSteps");
const commonMistakeSpanEl = document.querySelector("#commonMistake span");

const strumBtn = document.getElementById("strumBtn");
const arpeggioBtn = document.getElementById("arpeggioBtn");
const toggleLabelsBtn = document.getElementById("toggleLabelsBtn");

const progressionSlotsEl = document.getElementById("progressionSlots");
const addChordSlotBtn = document.getElementById("addChordSlotBtn");
const removeChordSlotBtn = document.getElementById("removeChordSlotBtn");
const progressionCountLabelEl = document.getElementById("progressionCountLabel");
const bpmSlider = document.getElementById("bpmSlider");
const bpmValueEl = document.getElementById("bpmValue");
const metronomeBtn = document.getElementById("metronomeBtn");
const activeSwitchPromptEl = document.getElementById("activeSwitchPrompt");
const beatDots = Array.from(document.querySelectorAll(".beat-dot"));

const fretboardCardEl = document.querySelector(".fretboard-card");
const SCROLL_HIDE_THRESHOLD = 140;

function getChordById(id) {
  return CHORDS.find((c) => c.id === id) || CHORDS[0];
}

function getTrainerChords() {
  return state.trainerChordIds.map(getChordById);
}

function formatProgressionReady(chords) {
  return `Ready: ${chords.map((c) => `<strong>${c.symbol}</strong>`).join(" → ")}`;
}

function highlightActiveSlot(activeIdx) {
  if (!progressionSlotsEl) return;
  const cards = progressionSlotsEl.querySelectorAll(".slot-card");
  cards.forEach((card, idx) => {
    card.classList.toggle("current-chord", idx === activeIdx);
  });
}

const trainer = new TransitionTrainer({
  onBeat(beatIndex, isAccent) {
    guitarAudio.playMetronomeTick(isAccent);
    beatDots.forEach((dot, idx) => {
      dot.classList.toggle("active", idx === beatIndex);
    });
  },
  onSwitchChord(chord, nextChord, chordIdx) {
    if (!chord) return;
    state.selectedChordId = chord.id;
    renderAll();
    highlightActiveSlot(chordIdx);
    guitarAudio.strumChord(OPEN_STRINGS, chord.frets);
    activeSwitchPromptEl.innerHTML = `Playing <strong>${chord.symbol}</strong> → Next: <strong>${nextChord.symbol}</strong>`;
  },
  onStateChange(running) {
    metronomeBtn.textContent = running ? "Stop Practice Loop" : "Start Practice Loop";
    if (!running) {
      beatDots.forEach((dot) => dot.classList.remove("active"));
      highlightActiveSlot(-1);
      activeSwitchPromptEl.innerHTML = formatProgressionReady(getTrainerChords());
    }
  },
});

function getFilteredChords() {
  if (state.familyFilter === "ALL") return CHORDS;
  return CHORDS.filter((c) => c.family === state.familyFilter);
}

function getSelectedChord() {
  return getChordById(state.selectedChordId);
}

function renderChordSidebar() {
  const list = getFilteredChords();
  chordCountEl.textContent = String(list.length);
  chordListEl.innerHTML = "";

  list.forEach((chord) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `chord-item ${chord.id === state.selectedChordId ? "active" : ""}`;
    btn.innerHTML = `
      <span class="chord-item-symbol">${chord.symbol}</span>
      <span class="chord-item-name">${chord.name}</span>
    `;
    btn.addEventListener("click", () => {
      state.selectedChordId = chord.id;
      renderAll();
      guitarAudio.strumChord(OPEN_STRINGS, chord.frets);
    });
    chordListEl.appendChild(btn);
  });
}

function renderChordDetails() {
  const chord = getSelectedChord();

  chordNameEl.textContent = chord.name;
  chordSymbolEl.textContent = chord.symbol;
  chordDifficultyEl.textContent = chord.difficulty;
  chordNotesEl.textContent = `Notes: ${chord.notes}`;

  renderFretboard(fretboardContainerEl, chord, OPEN_STRINGS, {
    showNotes: state.showNotes,
    onStringClick(stringIdx, fretVal) {
      if (fretVal < 0) return;
      const midi = OPEN_STRINGS[stringIdx].midi + fretVal;
      guitarAudio.pluckMidi(midi, 0, 1.3, 0.25);
    },
  });

  imageFallbackEl.classList.add("hidden");
  chordReferenceImgEl.classList.remove("hidden");
  if (chordReferenceImgEl.src !== chord.imageUrl) {
    chordReferenceImgEl.src = chord.imageUrl;
  }
  chordReferenceImgEl.alt = `${chord.name} guitar visual reference`;
  chordCaptionEl.textContent = chord.caption;

  fingerStepsEl.innerHTML = chord.steps.map((step) => `<li>${step}</li>`).join("");
  commonMistakeSpanEl.textContent = chord.mistake;
}

function renderTrainerSlots() {
  progressionSlotsEl.innerHTML = "";

  state.trainerChordIds.forEach((chordId, idx) => {
    const card = document.createElement("div");
    card.className = "slot-card";

    const label = document.createElement("span");
    label.className = "slot-label";
    label.textContent = `#${idx + 1}`;

    const select = document.createElement("select");
    select.setAttribute("aria-label", `Chord slot ${idx + 1}`);

    CHORDS.forEach((chord) => {
      const opt = new Option(chord.symbol, chord.id, chord.id === chordId, chord.id === chordId);
      select.add(opt);
    });

    select.addEventListener("change", (e) => {
      state.trainerChordIds[idx] = e.target.value;
      syncTrainerProgression();
    });

    card.append(label, select);
    progressionSlotsEl.appendChild(card);
  });

  progressionCountLabelEl.textContent = `${state.trainerChordIds.length} of ${MAX_TRAINER_CHORDS} chords`;
  addChordSlotBtn.disabled = state.trainerChordIds.length >= MAX_TRAINER_CHORDS;
  removeChordSlotBtn.disabled = state.trainerChordIds.length <= MIN_TRAINER_CHORDS;
}

function syncTrainerProgression() {
  const progressionChords = getTrainerChords();
  trainer.setProgression(progressionChords);
  if (!trainer.isRunning) {
    activeSwitchPromptEl.innerHTML = formatProgressionReady(progressionChords);
  }
}

function renderAll() {
  renderChordSidebar();
  renderChordDetails();
}

// Event listeners
keyFilterEl.addEventListener("change", (e) => {
  state.familyFilter = e.target.value;
  const filtered = getFilteredChords();
  if (filtered.length && !filtered.some((c) => c.id === state.selectedChordId)) {
    state.selectedChordId = filtered[0].id;
  }
  renderAll();
});

strumBtn.addEventListener("click", () => {
  const chord = getSelectedChord();
  guitarAudio.strumChord(OPEN_STRINGS, chord.frets, { arpeggio: false });
});

arpeggioBtn.addEventListener("click", () => {
  const chord = getSelectedChord();
  guitarAudio.strumChord(OPEN_STRINGS, chord.frets, { arpeggio: true });
});

toggleLabelsBtn.addEventListener("click", () => {
  state.showNotes = !state.showNotes;
  toggleLabelsBtn.textContent = state.showNotes ? "Show: Notes" : "Show: Fingers";
  renderChordDetails();
});

chordReferenceImgEl.addEventListener("error", () => {
  chordReferenceImgEl.classList.add("hidden");
  imageFallbackEl.classList.remove("hidden");
});

addChordSlotBtn.addEventListener("click", () => {
  if (state.trainerChordIds.length >= MAX_TRAINER_CHORDS) return;
  const nextChord = CHORDS[state.trainerChordIds.length % CHORDS.length] || CHORDS[0];
  state.trainerChordIds.push(nextChord.id);
  renderTrainerSlots();
  syncTrainerProgression();
});

removeChordSlotBtn.addEventListener("click", () => {
  if (state.trainerChordIds.length <= MIN_TRAINER_CHORDS) return;
  state.trainerChordIds.pop();
  renderTrainerSlots();
  syncTrainerProgression();
});

bpmSlider.addEventListener("input", (e) => {
  bpmValueEl.textContent = e.target.value;
  trainer.setBpm(e.target.value);
});

metronomeBtn.addEventListener("click", () => {
  trainer.toggle();
});

function getScrollPosition() {
  return Math.max(
    window.scrollY || 0,
    window.pageYOffset || 0,
    document.documentElement.scrollTop || 0,
    document.body.scrollTop || 0
  );
}

function updateFretboardScrollVisibility() {
  if (!fretboardCardEl) return;
  const isMobile = window.matchMedia("(max-width: 820px)").matches;
  const shouldHide = isMobile && getScrollPosition() > SCROLL_HIDE_THRESHOLD;
  fretboardCardEl.classList.toggle("scrolled-hidden", shouldHide);
}

window.addEventListener("scroll", updateFretboardScrollVisibility, { passive: true });
document.addEventListener("scroll", updateFretboardScrollVisibility, { passive: true });
window.addEventListener("resize", updateFretboardScrollVisibility);

// Initial render
renderTrainerSlots();
syncTrainerProgression();
renderAll();