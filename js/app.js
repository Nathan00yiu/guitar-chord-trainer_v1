import { CHORDS, OPEN_STRINGS } from "../data/chords.js";
import { guitarAudio } from "./audio.js";
import { renderFretboard } from "./fretboard.js";
import { TransitionTrainer } from "./trainer.js";
import {
  loadCustomChords,
  saveCustomChords,
  createCustomChord,
  normalizeStringNotes,
  deriveNotesFromStringNotes,
} from "./customChords.js";

const MIN_TRAINER_CHORDS = 2;
const MAX_TRAINER_CHORDS = 4;
const DEFAULT_FRETS = [0, 3, 2, 0, 0, 0];
const DEFAULT_FINGERS = [0, 3, 2, 0, 0, 0];

let customChords = loadCustomChords();

const state = {
  selectedChordId: CHORDS[0].id,
  practiceChordId: CHORDS[0].id,
  familyFilter: "ALL",
  showNotes: false,
  trainerChordIds: [
    CHORDS[0].id,
    (CHORDS[1] || CHORDS[0]).id,
  ],
};

// Views & Navigation
const homeViewEl = document.getElementById("homeView");
const practiceViewEl = document.getElementById("practiceView");
const openPracticeBtn = document.getElementById("openPracticeBtn");
const backToHomeBtn = document.getElementById("backToHomeBtn");

// Home DOM references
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

// Practice Subpage DOM references
const practiceChordTitleEl = document.getElementById("practiceChordTitle");
const practiceFretboardHeadingEl = document.getElementById("practiceFretboardHeading");
const practiceFretboardContainerEl = document.getElementById("practiceFretboardContainer");
const practiceToggleLabelsBtn = document.getElementById("practiceToggleLabelsBtn");

const progressionSlotsEl = document.getElementById("progressionSlots");
const addChordSlotBtn = document.getElementById("addChordSlotBtn");
const removeChordSlotBtn = document.getElementById("removeChordSlotBtn");
const progressionCountLabelEl = document.getElementById("progressionCountLabel");
const bpmSlider = document.getElementById("bpmSlider");
const bpmValueEl = document.getElementById("bpmValue");
const metronomeBtn = document.getElementById("metronomeBtn");
const activeSwitchPromptEl = document.getElementById("activeSwitchPrompt");
const beatDots = Array.from(document.querySelectorAll(".beat-dot"));

const topbarEl = document.querySelector(".topbar");
const SCROLL_HIDE_THRESHOLD = 90;

// Custom Chord Modal DOM references
const openCustomChordBtn = document.getElementById("openCustomChordBtn");
const customChordModalEl = document.getElementById("customChordModal");
const closeCustomChordBtn = document.getElementById("closeCustomChordBtn");
const cancelCustomChordBtn = document.getElementById("cancelCustomChordBtn");
const customChordFormEl = document.getElementById("customChordForm");
const customSymbolInput = document.getElementById("customSymbolInput");
const customNameInput = document.getElementById("customNameInput");
const customFamilyInput = document.getElementById("customFamilyInput");
const customDifficultyInput = document.getElementById("customDifficultyInput");
const customNotesInput = document.getElementById("customNotesInput");
const customMistakeInput = document.getElementById("customMistakeInput");
const customPhotoInput = document.getElementById("customPhotoInput");
const clearCustomPhotoBtn = document.getElementById("clearCustomPhotoBtn");
const customChordPreviewFretboardEl = document.getElementById("customChordPreviewFretboard");
const customPreviewFingerLegendEl = document.getElementById("customPreviewFingerLegend");
const customPreviewTrashBinEl = document.getElementById("customPreviewTrashBin");

const clearAllFretsBtn = document.getElementById("clearAllFretsBtn");
const resetStarterFretsBtn = document.getElementById("resetStarterFretsBtn");
const customStringSummaryEl = document.getElementById("customStringSummary");

let pendingDeleteChordId = null;
let draftImageDataUrl = "";
let draftFrets = [...DEFAULT_FRETS];
let draftFingers = [...DEFAULT_FINGERS];
let draftStringNotes = normalizeStringNotes(DEFAULT_FRETS, DEFAULT_FINGERS);
let selectedEditorFinger = 1;
let draggedNote = null;
let pointerDownPos = null;
let didDragNote = false;

function getAllChords() {
  return [...CHORDS, ...customChords];
}

function getChordById(id) {
  const all = getAllChords();
  return all.find((c) => c.id === id) || all[0];
}

function getFilteredChords() {
  const all = getAllChords();
  if (state.familyFilter === "ALL") return all;
  if (state.familyFilter === "CUSTOM") return all.filter((c) => c.isCustom);
  return all.filter((c) => c.family === state.familyFilter);
}

function getSelectedChord() {
  return getChordById(state.selectedChordId);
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

function pluckChordString(chord, stringIdx, fretVal) {
  const notesOnString = Array.isArray(chord.stringNotes?.[stringIdx]) && chord.stringNotes[stringIdx].length > 0
    ? [...chord.stringNotes[stringIdx]].sort((a, b) => a.fret - b.fret)
    : null;

  if (notesOnString) {
    notesOnString.forEach((n, idx) => {
      const midi = OPEN_STRINGS[stringIdx].midi + n.fret;
      guitarAudio.pluckMidi(midi, idx * 0.08, 1.3, 0.25);
    });
    return;
  }

  if (fretVal < 0) return;
  const midi = OPEN_STRINGS[stringIdx].midi + fretVal;
  guitarAudio.pluckMidi(midi, 0, 1.3, 0.25);
}

function renderPracticeFretboard() {
  const chord = getChordById(state.practiceChordId);
  practiceChordTitleEl.textContent = chord.symbol;
  practiceFretboardHeadingEl.textContent = chord.name;

  renderFretboard(practiceFretboardContainerEl, chord, OPEN_STRINGS, {
    showNotes: state.showNotes,
    onStringClick(stringIdx, fretVal) {
      pluckChordString(chord, stringIdx, fretVal);
    },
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
    state.practiceChordId = chord.id;
    renderPracticeFretboard();
    highlightActiveSlot(chordIdx);
    guitarAudio.strumChord(OPEN_STRINGS, chord.frets, { stringNotes: chord.stringNotes });
    activeSwitchPromptEl.innerHTML = `Playing <strong>${chord.symbol}</strong> → Next: <strong>${nextChord.symbol}</strong>`;
  },
  onStateChange(running) {
    metronomeBtn.textContent = running ? "Pause Loop" : "Resume Loop";
    if (!running) {
      beatDots.forEach((dot) => dot.classList.remove("active"));
      highlightActiveSlot(-1);
      activeSwitchPromptEl.innerHTML = formatProgressionReady(getTrainerChords());
    }
  },
});

function openPracticeSubpage() {
  homeViewEl.classList.add("hidden");
  practiceViewEl.classList.remove("hidden");
  window.scrollTo({ top: 0, behavior: "instant" });

  state.practiceChordId = state.trainerChordIds[0] || CHORDS[0].id;
  renderPracticeFretboard();
  syncTrainerProgression();
  trainer.start();
}

function closePracticeSubpage() {
  trainer.stop();
  practiceViewEl.classList.add("hidden");
  homeViewEl.classList.remove("hidden");
  window.scrollTo({ top: 0, behavior: "instant" });
  renderAll();
}

function renderChordSidebar() {
  const list = getFilteredChords();
  chordCountEl.textContent = String(list.length);
  chordListEl.innerHTML = "";

  list.forEach((chord) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `chord-item ${chord.id === state.selectedChordId ? "active" : ""}`;

    const isConfirming = chord.isCustom && pendingDeleteChordId === chord.id;
    const deleteBtnHtml = chord.isCustom
      ? `<button type="button" class="delete-custom-btn ${isConfirming ? "confirming" : ""}" title="${isConfirming ? "Click again to confirm delete" : "Delete custom chord"}" aria-label="${isConfirming ? `Confirm delete ${chord.symbol}` : `Delete ${chord.symbol}`}">${isConfirming ? "Confirm?" : "×"}</button>`
      : "";

    btn.innerHTML = `
      <span class="chord-item-symbol">${chord.symbol}</span>
      <span class="chord-item-actions">
        <span class="chord-item-name">${chord.name}</span>
        ${deleteBtnHtml}
      </span>
    `;

    btn.addEventListener("click", () => {
      if (pendingDeleteChordId !== null) {
        pendingDeleteChordId = null;
      }
      state.selectedChordId = chord.id;
      renderAll();
      guitarAudio.strumChord(OPEN_STRINGS, chord.frets, { stringNotes: chord.stringNotes });
    });

    const deleteBtn = btn.querySelector(".delete-custom-btn");
    if (deleteBtn) {
      deleteBtn.addEventListener("click", (ev) => {
        ev.stopPropagation();

        if (pendingDeleteChordId !== chord.id) {
          pendingDeleteChordId = chord.id;
          renderChordSidebar();
          return;
        }

        pendingDeleteChordId = null;
        customChords = customChords.filter((c) => c.id !== chord.id);
        saveCustomChords(customChords);

        if (state.selectedChordId === chord.id) {
          state.selectedChordId = CHORDS[0].id;
        }
        state.trainerChordIds = state.trainerChordIds.map((id) =>
          id === chord.id ? CHORDS[0].id : id
        );

        renderTrainerSlots();
        syncTrainerProgression();
        renderAll();
      });
    }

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
      pluckChordString(chord, stringIdx, fretVal);
    },
  });

  if (chord.imageUrl) {
    imageFallbackEl.classList.add("hidden");
    chordReferenceImgEl.classList.remove("hidden");
    chordReferenceImgEl.alt = `${chord.name} guitar visual reference`;
    chordReferenceImgEl.src = chord.imageUrl;
  } else {
    chordReferenceImgEl.classList.add("hidden");
    chordReferenceImgEl.removeAttribute("src");
    imageFallbackEl.classList.remove("hidden");
  }

  chordCaptionEl.textContent = chord.caption;
  fingerStepsEl.innerHTML = chord.steps.map((step) => `<li>${step}</li>`).join("");
  commonMistakeSpanEl.textContent = chord.mistake;
}

function renderTrainerSlots() {
  const allChords = getAllChords();
  progressionSlotsEl.innerHTML = "";

  state.trainerChordIds.forEach((chordId, idx) => {
    const card = document.createElement("div");
    card.className = "slot-card";

    const label = document.createElement("span");
    label.className = "slot-label";
    label.textContent = `#${idx + 1}`;

    const select = document.createElement("select");
    select.setAttribute("aria-label", `Chord slot ${idx + 1}`);

    allChords.forEach((chord) => {
      const opt = new Option(chord.symbol, chord.id, chord.id === chordId, chord.id === chordId);
      select.add(opt);
    });

    select.addEventListener("change", (e) => {
      state.trainerChordIds[idx] = e.target.value;
      if (!trainer.isRunning && idx === 0) {
        state.practiceChordId = e.target.value;
        renderPracticeFretboard();
      }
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

function syncLabelToggleButtons() {
  const labelText = state.showNotes ? "Show: Notes" : "Show: Fingers";
  toggleLabelsBtn.textContent = labelText;
  practiceToggleLabelsBtn.textContent = labelText;
}

function renderAll() {
  renderChordSidebar();
  renderChordDetails();
  renderPracticeFretboard();
}

function syncEditorFingerButtons() {
  if (!customPreviewFingerLegendEl) return;
  customPreviewFingerLegendEl.querySelectorAll("[data-editor-finger]").forEach((btn) => {
    const num = Number(btn.dataset.editorFinger);
    btn.classList.toggle("active", num === selectedEditorFinger);
  });
}

customPreviewFingerLegendEl?.addEventListener("click", (e) => {
  const btn = e.target.closest("[data-editor-finger]");
  if (!btn) return;
  selectedEditorFinger = Number(btn.dataset.editorFinger) || 1;
  syncEditorFingerButtons();
});

function syncDraftArraysFromStringNotes() {
  for (let s = 0; s < 6; s++) {
    const notes = draftStringNotes[s];
    if (notes.length > 0) {
      notes.sort((a, b) => a.fret - b.fret);
      const top = notes[notes.length - 1];
      draftFrets[s] = top.fret;
      draftFingers[s] = top.finger;
    } else if (draftFrets[s] > 0) {
      draftFrets[s] = 0;
      draftFingers[s] = 0;
    }
  }
}

function addOrUpdateDraftNote(stringIdx, fret, finger) {
  const existingIdx = draftStringNotes[stringIdx].findIndex((n) => n.fret === fret);
  if (existingIdx >= 0) {
    draftStringNotes[stringIdx][existingIdx].finger = finger;
  } else {
    draftStringNotes[stringIdx].push({ fret, finger });
  }
  syncDraftArraysFromStringNotes();
}

function removeDraftNote(stringIdx, fret) {
  if (stringIdx === null || stringIdx === undefined) return;
  draftStringNotes[stringIdx] = draftStringNotes[stringIdx].filter((n) => n.fret !== fret);
  if (draftStringNotes[stringIdx].length === 0) {
    draftFrets[stringIdx] = 0;
    draftFingers[stringIdx] = 0;
  } else {
    syncDraftArraysFromStringNotes();
  }
  renderCustomChordPreview();
}

function renderNutToggleStrip() {
  if (!customChordPreviewFretboardEl) return;
  const existing = customChordPreviewFretboardEl.querySelector(".nut-toggle-strip");
  if (existing) existing.remove();

  const strip = document.createElement("div");
  strip.className = "nut-toggle-strip";
  strip.setAttribute("aria-label", "Toggle open or muted strings at nut");

  for (let s = 0; s < 6; s++) {
    const btn = document.createElement("button");
    btn.type = "button";
    const hasNotes = draftStringNotes[s].length > 0;
    const isMuted = !hasNotes && draftFrets[s] < 0;
    const isOpen = !hasNotes && draftFrets[s] === 0;
    btn.className = `nut-toggle-btn ${isMuted ? "is-muted" : isOpen ? "is-open" : ""}`;
    btn.textContent = isMuted ? "X" : isOpen ? "O" : "●";
    btn.title = isMuted
      ? "Muted (X) — click for Open (O)"
      : isOpen
      ? "Open (O) — click for Muted (X)"
      : "Fretted — click to clear notes and set Open (O)";

    btn.addEventListener("click", (ev) => {
      ev.stopPropagation();
      if (draftStringNotes[s].length > 0) {
        draftStringNotes[s] = [];
        draftFrets[s] = 0;
        draftFingers[s] = 0;
      } else if (draftFrets[s] === 0) {
        draftFrets[s] = -1;
        draftFingers[s] = 0;
      } else {
        draftFrets[s] = 0;
        draftFingers[s] = 0;
      }
      renderCustomChordPreview();
      if (draftFrets[s] === 0) {
        guitarAudio.pluckMidi(OPEN_STRINGS[s].midi, 0, 1.1, 0.2);
      }
    });

    strip.appendChild(btn);
  }

  customChordPreviewFretboardEl.prepend(strip);
}

function renderStringSummary() {
  if (!customStringSummaryEl) return;
  customStringSummaryEl.innerHTML = "";

  for (let s = 0; s < 6; s++) {
    const notesOnString = draftStringNotes[s];
    const fret = draftFrets[s];
    const stringLabel = (OPEN_STRINGS[s]?.label || "").replace(/[0-9]/g, "") || `S${6 - s}`;
    const hasNotes = notesOnString.length > 0;
    const isMuted = !hasNotes && fret < 0;
    const isOpen = !hasNotes && fret === 0;

    const cell = document.createElement("div");
    cell.className = "string-summary-cell";

    const nameEl = document.createElement("span");
    nameEl.className = "string-summary-name";
    nameEl.textContent = stringLabel;

    const valEl = document.createElement("span");
    valEl.className = `string-summary-val ${
      isMuted ? "is-muted" : isOpen ? "is-open" : "is-fretted"
    }`;
    valEl.textContent = hasNotes
      ? notesOnString.map((n) => n.fret).join(",")
      : isMuted
      ? "X"
      : "O";

    cell.append(nameEl, valEl);
    customStringSummaryEl.appendChild(cell);
  }
}

function readCustomFormDraft() {
  const symbol = (customSymbolInput.value || "Custom").trim() || "Custom";
  const name = (customNameInput.value || symbol).trim() || symbol;
  const notes =
    customNotesInput.value && customNotesInput.value.trim()
      ? customNotesInput.value.trim()
      : deriveNotesFromStringNotes(draftFrets, draftStringNotes, OPEN_STRINGS);

  return {
    id: "preview_custom_chord",
    name,
    symbol,
    notes,
    frets: [...draftFrets],
    fingers: [...draftFingers],
    stringNotes: draftStringNotes.map((arr) => arr.map((n) => ({ ...n }))),
  };
}

function renderCustomChordPreview() {
  if (!customChordPreviewFretboardEl) return;
  const draftChord = readCustomFormDraft();
  renderFretboard(customChordPreviewFretboardEl, draftChord, OPEN_STRINGS, {
    showNotes: state.showNotes,
    onStringClick() {
      // Handled by pointerdown/pointerup so click vs. drag doesn't double-fire
    },
  });
  renderNutToggleStrip();
  renderStringSummary();
}


function pointToStringAndFret(clientX, clientY) {
  const svg = customChordPreviewFretboardEl?.querySelector("svg");
  if (!svg) return null;

  const rect = svg.getBoundingClientRect();
  if (!rect.width || !rect.height) return null;

  const width = 270;
  const height = 290;
  const padLeft = 36;
  const padTop = 44;
  const boardWidth = 190;
  const boardHeight = 215;
  const numStrings = 6;
  const numFrets = 5;

  const vx = ((clientX - rect.left) / rect.width) * width;
  const vy = ((clientY - rect.top) / rect.height) * height;

  const stringGap = boardWidth / (numStrings - 1);
  const fretGap = boardHeight / numFrets;

  if (vx < padLeft - stringGap / 2 || vx > padLeft + boardWidth + stringGap / 2) return null;
  if (vy < padTop || vy > padTop + boardHeight) return null;

  const rawString = Math.round((vx - padLeft) / stringGap);
  const stringIdx = Math.max(0, Math.min(numStrings - 1, rawString));

  const rawFret = Math.floor((vy - padTop) / fretGap) + 1;
  const fret = Math.max(1, Math.min(numFrets, rawFret));

  return { stringIdx, fret };
}

function isPointOverTrashBin(clientX, clientY) {
  if (!customPreviewTrashBinEl) return false;
  const rect = customPreviewTrashBinEl.getBoundingClientRect();
  return (
    clientX >= rect.left &&
    clientX <= rect.right &&
    clientY >= rect.top &&
    clientY <= rect.bottom
  );
}

function updateHoverHighlight(targetCell) {
  customChordPreviewFretboardEl
    ?.querySelectorAll(".editor-hover-cell")
    .forEach((el) => el.remove());

  if (!targetCell) return;
  const svg = customChordPreviewFretboardEl?.querySelector("svg");
  if (!svg) return;

  const padLeft = 36;
  const padTop = 44;
  const boardWidth = 190;
  const boardHeight = 215;
  const stringGap = boardWidth / 5;
  const fretGap = boardHeight / 5;

  const cx = padLeft + targetCell.stringIdx * stringGap;
  const cy = padTop + (targetCell.fret - 0.5) * fretGap;

  const ring = document.createElementNS("http://www.w3.org/2000/svg", "circle");
  ring.setAttribute("class", "editor-hover-cell");
  ring.setAttribute("cx", String(cx));
  ring.setAttribute("cy", String(cy));
  ring.setAttribute("r", "14");
  ring.setAttribute("fill", "rgba(245, 158, 11, 0.2)");
  ring.setAttribute("stroke", "#f59e0b");
  ring.setAttribute("stroke-width", "1.75");
  ring.setAttribute("stroke-dasharray", "3 2");
  svg.appendChild(ring);
}

function clearEditorDragState() {
  draggedNote = null;
  pointerDownPos = null;
  didDragNote = false;
  customChordPreviewFretboardEl?.classList.remove("is-dragging-note");
  customPreviewTrashBinEl?.classList.remove("drag-active", "drag-over");
  updateHoverHighlight(null);
}

customChordPreviewFretboardEl?.addEventListener("pointerdown", (e) => {
  if (e.target.closest(".nut-toggle-btn")) return;

  pointerDownPos = { x: e.clientX, y: e.clientY };
  didDragNote = false;

  const hit = pointToStringAndFret(e.clientX, e.clientY);
  if (!hit) return;

  const existing = draftStringNotes[hit.stringIdx].find((n) => n.fret === hit.fret);

  if (!existing) {
    addOrUpdateDraftNote(hit.stringIdx, hit.fret, selectedEditorFinger);
    renderCustomChordPreview();
    const midi = OPEN_STRINGS[hit.stringIdx].midi + hit.fret;
    guitarAudio.pluckMidi(midi, 0, 1.2, 0.22);
  } else {
    draggedNote = {
      stringIdx: hit.stringIdx,
      fret: hit.fret,
      finger: existing.finger,
    };
    customPreviewTrashBinEl?.classList.add("drag-active");
    customChordPreviewFretboardEl?.classList.add("is-dragging-note");
  }
});

document.addEventListener("pointermove", (e) => {
  if (!draggedNote || !pointerDownPos) return;
  const dx = e.clientX - pointerDownPos.x;
  const dy = e.clientY - pointerDownPos.y;
  if (!didDragNote && Math.hypot(dx, dy) > 5) {
    didDragNote = true;
  }
  if (!didDragNote) return;

  const overTrash = isPointOverTrashBin(e.clientX, e.clientY);
  customPreviewTrashBinEl?.classList.toggle("drag-over", overTrash);
  updateHoverHighlight(overTrash ? null : pointToStringAndFret(e.clientX, e.clientY));
});

document.addEventListener("pointerup", (e) => {
  if (!draggedNote) return;

  const source = draggedNote;
  const wasDragging = didDragNote;
  const overTrash = isPointOverTrashBin(e.clientX, e.clientY);

  clearEditorDragState();

  if (!wasDragging) {
    const hit = pointToStringAndFret(e.clientX, e.clientY);
    if (hit && hit.stringIdx === source.stringIdx && hit.fret === source.fret) {
      if (source.finger === selectedEditorFinger) {
        removeDraftNote(source.stringIdx, source.fret);
      } else {
        addOrUpdateDraftNote(source.stringIdx, source.fret, selectedEditorFinger);
        renderCustomChordPreview();
        const midi = OPEN_STRINGS[source.stringIdx].midi + source.fret;
        guitarAudio.pluckMidi(midi, 0, 1.2, 0.22);
      }
    }
    return;
  }

  if (overTrash) {
    removeDraftNote(source.stringIdx, source.fret);
    return;
  }

  const target = pointToStringAndFret(e.clientX, e.clientY);
  if (target) {
    const movingFinger = source.finger || selectedEditorFinger;
    removeDraftNote(source.stringIdx, source.fret);
    addOrUpdateDraftNote(target.stringIdx, target.fret, movingFinger);
    renderCustomChordPreview();

    const midi = OPEN_STRINGS[target.stringIdx].midi + target.fret;
    guitarAudio.pluckMidi(midi, 0, 1.2, 0.22);
  }
});

clearAllFretsBtn?.addEventListener("click", () => {
  draftFrets = [0, 0, 0, 0, 0, 0];
  draftFingers = [0, 0, 0, 0, 0, 0];
  draftStringNotes = Array.from({ length: 6 }, () => []);
  renderCustomChordPreview();
});

resetStarterFretsBtn?.addEventListener("click", () => {
  draftFrets = [...DEFAULT_FRETS];
  draftFingers = [...DEFAULT_FINGERS];
  draftStringNotes = normalizeStringNotes(DEFAULT_FRETS, DEFAULT_FINGERS);
  renderCustomChordPreview();
});

document.addEventListener("keydown", (e) => {
  if (customChordModalEl.classList.contains("hidden")) return;
  const tag = document.activeElement?.tagName?.toLowerCase();
  const isTyping = tag === "input" || tag === "select" || tag === "textarea";

  if (e.key === "Escape") {
    closeCustomChordModal();
    return;
  }

  if (!isTyping && ["1", "2", "3", "4"].includes(e.key)) {
    selectedEditorFinger = Number(e.key);
    syncEditorFingerButtons();
  }
});

function compressImageFileToDataUrl(file, maxWidth = 480, quality = 0.72) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Failed to read image file."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Invalid image file."));
      img.onload = () => {
        const scale = Math.min(1, maxWidth / img.width);
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

function resetCustomPhotoDraft() {
  draftImageDataUrl = "";
  if (customPhotoInput) customPhotoInput.value = "";
  if (clearCustomPhotoBtn) clearCustomPhotoBtn.classList.add("hidden");
}

function resetCustomEditorDraft() {
  draftFrets = [...DEFAULT_FRETS];
  draftFingers = [...DEFAULT_FINGERS];
  draftStringNotes = normalizeStringNotes(DEFAULT_FRETS, DEFAULT_FINGERS);
  selectedEditorFinger = 1;
  clearEditorDragState();
  syncEditorFingerButtons();
}

// Custom chord modal listeners
function openCustomChordModal() {
  pendingDeleteChordId = null;
  selectedEditorFinger = 1;
  syncEditorFingerButtons();
  renderChordSidebar();
  customChordModalEl.classList.remove("hidden");
  renderCustomChordPreview();
  customSymbolInput.focus();
}

function closeCustomChordModal() {
  pendingDeleteChordId = null;
  clearEditorDragState();
  customChordModalEl.classList.add("hidden");
}

openCustomChordBtn.addEventListener("click", openCustomChordModal);
closeCustomChordBtn.addEventListener("click", closeCustomChordModal);
cancelCustomChordBtn.addEventListener("click", closeCustomChordModal);

customChordModalEl.addEventListener("click", (e) => {
  if (e.target === customChordModalEl) closeCustomChordModal();
});

if (customPhotoInput) {
  customPhotoInput.addEventListener("change", async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      draftImageDataUrl = await compressImageFileToDataUrl(file);
      if (clearCustomPhotoBtn) clearCustomPhotoBtn.classList.remove("hidden");
    } catch {
      draftImageDataUrl = "";
    }
  });
}

if (clearCustomPhotoBtn) {
  clearCustomPhotoBtn.addEventListener("click", resetCustomPhotoDraft);
}

customChordFormEl.addEventListener("input", renderCustomChordPreview);
customChordFormEl.addEventListener("change", renderCustomChordPreview);

customChordFormEl.addEventListener("submit", (e) => {
  e.preventDefault();

  const newChord = createCustomChord({
    symbol: customSymbolInput.value,
    name: customNameInput.value,
    family: customFamilyInput.value,
    difficulty: customDifficultyInput.value,
    notes: customNotesInput.value,
    mistake: customMistakeInput.value,
    frets: draftFrets,
    fingers: draftFingers,
    stringNotes: draftStringNotes,
    openStrings: OPEN_STRINGS,
    imageDataUrl: draftImageDataUrl,
  });

  customChords = [...customChords, newChord];
  const saved = saveCustomChords(customChords);
  if (!saved) {
    customChords = customChords.filter((c) => c.id !== newChord.id);
    alert("Could not save custom chord because browser storage is full. Try a smaller photo.");
    return;
  }

  state.selectedChordId = newChord.id;
  resetCustomPhotoDraft();
  resetCustomEditorDraft();
  customChordFormEl.reset();
  closeCustomChordModal();

  renderTrainerSlots();
  syncTrainerProgression();
  renderAll();
  guitarAudio.strumChord(OPEN_STRINGS, newChord.frets, { stringNotes: newChord.stringNotes });
});

// Event listeners
openPracticeBtn.addEventListener("click", openPracticeSubpage);
backToHomeBtn.addEventListener("click", closePracticeSubpage);

keyFilterEl.addEventListener("change", (e) => {
  pendingDeleteChordId = null;
  state.familyFilter = e.target.value;
  const filtered = getFilteredChords();
  if (filtered.length && !filtered.some((c) => c.id === state.selectedChordId)) {
    state.selectedChordId = filtered[0].id;
  }
  renderAll();
});

strumBtn.addEventListener("click", () => {
  const chord = getSelectedChord();
  guitarAudio.strumChord(OPEN_STRINGS, chord.frets, { arpeggio: false, stringNotes: chord.stringNotes });
});

arpeggioBtn.addEventListener("click", () => {
  const chord = getSelectedChord();
  guitarAudio.strumChord(OPEN_STRINGS, chord.frets, { arpeggio: true, stringNotes: chord.stringNotes });
});

function handleToggleLabels() {
  state.showNotes = !state.showNotes;
  syncLabelToggleButtons();
  renderChordDetails();
  renderPracticeFretboard();
  if (!customChordModalEl.classList.contains("hidden")) {
    renderCustomChordPreview();
  }
}

toggleLabelsBtn.addEventListener("click", handleToggleLabels);
practiceToggleLabelsBtn.addEventListener("click", handleToggleLabels);

chordReferenceImgEl.addEventListener("error", () => {
  chordReferenceImgEl.classList.add("hidden");
  imageFallbackEl.classList.remove("hidden");
});

addChordSlotBtn.addEventListener("click", () => {
  if (state.trainerChordIds.length >= MAX_TRAINER_CHORDS) return;
  const allChords = getAllChords();
  const nextChord = allChords[state.trainerChordIds.length % allChords.length] || allChords[0];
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

function updateTopbarScrollVisibility() {
  if (!topbarEl || homeViewEl.classList.contains("hidden")) return;
  const isMobile = window.matchMedia("(max-width: 820px)").matches;
  const shouldHide = isMobile && getScrollPosition() > SCROLL_HIDE_THRESHOLD;
  topbarEl.classList.toggle("scrolled-hidden", shouldHide);
}

window.addEventListener("scroll", updateTopbarScrollVisibility, { passive: true });
document.addEventListener("scroll", updateTopbarScrollVisibility, { passive: true });
window.addEventListener("resize", updateTopbarScrollVisibility);

// Initial render
syncEditorFingerButtons();
syncLabelToggleButtons();
renderTrainerSlots();
syncTrainerProgression();
renderAll();