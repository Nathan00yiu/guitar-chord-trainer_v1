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
  inspectedTrainerSlotIdx: 0,
  familyFilter: "ALL",
  searchQuery: "",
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
const chordSearchEl = document.getElementById("chordSearch");
const chordNameEl = document.getElementById("chordName");
const chordSymbolEl = document.getElementById("chordSymbol");
const chordDifficultyEl = document.getElementById("chordDifficulty");
const chordNotesEl = document.getElementById("chordNotes");
const categoryVoicingsTabsEl = document.getElementById("categoryVoicingsTabs");
const categoryVoicingsHeadingEl = document.getElementById("categoryVoicingsHeading");
const activeVoicingPanelEl = document.getElementById("activeVoicingPanel");
const activeVoicingNameEl = document.getElementById("activeVoicingName");
const activeVoicingDifficultyEl = document.getElementById("activeVoicingDifficulty");
const activeVoicingActionsEl = document.getElementById("activeVoicingActions");
const activeVoicingFretboardEl = document.getElementById("activeVoicingFretboard");
const activeVoicingCaptionEl = document.getElementById("activeVoicingCaption");
const stepsCardHeadingEl = document.getElementById("stepsCardHeading");
const chordReferenceImgEl = document.getElementById("chordReferenceImg");
const chordReferenceDiagramEl = document.getElementById("chordReferenceDiagram");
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
const bpmNumberInputEl = document.getElementById("bpmNumberInput");
const bpmStepButtons = Array.from(document.querySelectorAll(".bpm-step-btn"));
const metronomeBtn = document.getElementById("metronomeBtn");
const activeSwitchPromptEl = document.getElementById("activeSwitchPrompt");
const beatDots = Array.from(document.querySelectorAll(".beat-dot"));

const mobileBottomNavEl = document.getElementById("mobileBottomNav");
const mobileNavButtons = Array.from(document.querySelectorAll("[data-mobile-nav]"));
const mobileSearchToggleBtn = document.getElementById("mobileSearchToggleBtn");
const chordSidebarEl = document.querySelector(".chord-sidebar");
const mobileModalTabButtons = Array.from(document.querySelectorAll("[data-modal-tab]"));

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
  return getAllChords().filter(matchesChordFilters);
}

const CATEGORY_LABELS = {
  C: "C Major",
  G: "G Major",
  F: "F Major",
  D: "D Major",
  A: "A Major",
  E: "E Major",
  Am: "A Minor",
  Em: "E Minor",
  Dm: "D Minor",
  CUSTOM: "Custom Chords",
};

function getCategoryKey(chord) {
  return chord?.family || "CUSTOM";
}

function getCategoryLabel(familyKey) {
  const chord = getAllChords().find((item) => getCategoryKey(item) === familyKey);
  return CATEGORY_LABELS[familyKey] || chord?.familyName || familyKey;
}

function getChordsInCategory(familyKey) {
  return getAllChords().filter((c) => getCategoryKey(c) === familyKey);
}

function getChordParentGroups() {
  const groups = new Map();
  getAllChords().forEach((chord) => {
    const key = getCategoryKey(chord);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(chord);
  });
  return groups;
}

function getChordLibraryGroup(chord) {
  if (chord.isCustom) return "CUSTOM";
  if (chord.libraryGroup) return chord.libraryGroup;
  return ["C_BARRE_A", "G_BARRE_E", "F_BARRE"].includes(chord.id)
    ? "BARRE_MOVABLE"
    : "CORE_OPEN";
}

function matchesChordFilters(chord) {
  if (state.familyFilter !== "ALL" && getChordLibraryGroup(chord) !== state.familyFilter) {
    return false;
  }

  const query = state.searchQuery.trim().toLocaleLowerCase();
  if (!query) return true;

  return [
    chord.name,
    chord.symbol,
    chord.familyName,
    chord.notes,
    getCategoryLabel(getCategoryKey(chord)),
  ].some((value) => String(value || "").toLocaleLowerCase().includes(query));
}

function getFilteredCategories() {
  return Array.from(getChordParentGroups().entries())
    .map(([key, chords]) => ({
      key,
      label: getCategoryLabel(key),
      chords,
      visibleChords: chords.filter(matchesChordFilters),
    }))
    .filter((category) => category.visibleChords.length > 0);
}

function getSelectedChord() {
  return getChordById(state.selectedChordId);
}

function getTrainerChords() {
  return state.trainerChordIds.map(getChordById);
}

function formatProgressionReady(chords) {
  return `Ready: ${chords.map((chord) => chord.name || chord.symbol).join(" → ")}`;
}

function highlightActiveSlot(activeIdx) {
  if (!progressionSlotsEl) return;
  const cards = progressionSlotsEl.querySelectorAll(".slot-card");
  cards.forEach((card, idx) => {
    card.classList.toggle("current-chord", idx === activeIdx);
  });
}

function highlightInspectedSlot(inspectedIdx) {
  const cards = progressionSlotsEl.querySelectorAll(".slot-card");
  cards.forEach((card, idx) => {
    const isInspected = idx === inspectedIdx;
    card.classList.toggle("inspected-slot", isInspected);
    card.querySelector(".slot-preview-btn")?.setAttribute("aria-pressed", String(isInspected));
  });
}

function inspectTrainerSlot(idx) {
  const chordId = state.trainerChordIds[idx];
  if (!chordId) return;

  state.inspectedTrainerSlotIdx = idx;
  state.practiceChordId = chordId;
  renderPracticeFretboard();
  highlightInspectedSlot(idx);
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
    activeSwitchPromptEl.textContent = `Playing ${chord.name} → Next: ${nextChord.name}`;
  },
  onStateChange(running) {
    metronomeBtn.textContent = running ? "Pause Loop" : "Start Loop";
    if (!running) {
      beatDots.forEach((dot) => dot.classList.remove("active"));
      highlightActiveSlot(-1);
      activeSwitchPromptEl.textContent = formatProgressionReady(getTrainerChords());
    }
  },
});

function syncMobileNavActive(activeTab) {
  mobileNavButtons.forEach((btn) => {
    const isMatch = btn.dataset.mobileNav === activeTab;
    btn.classList.toggle("active", isMatch);
    btn.setAttribute("aria-pressed", String(isMatch));
  });
}

function setMobileHomeTab(tabName) {
  const normalized = tabName === "guide" ? "guide" : "chords";
  document.body.dataset.mobileTab = normalized;
  if (practiceViewEl.classList.contains("hidden")) {
    syncMobileNavActive(normalized);
  }
}

function setMobileModalTab(tabName) {
  if (!customChordModalEl) return;
  const normalized = tabName === "details" ? "details" : "fretboard";
  customChordModalEl.dataset.mobileTab = normalized;
  mobileModalTabButtons.forEach((btn) => {
    const isMatch = btn.dataset.modalTab === normalized;
    btn.classList.toggle("active", isMatch);
    btn.setAttribute("aria-selected", String(isMatch));
  });
}

function openPracticeSubpage() {
  homeViewEl.classList.add("hidden");
  practiceViewEl.classList.remove("hidden");
  syncMobileNavActive("trainer");
  window.scrollTo({ top: 0, behavior: "instant" });

  state.practiceChordId = state.trainerChordIds[0] || CHORDS[0].id;
  state.inspectedTrainerSlotIdx = 0;
  renderPracticeFretboard();
  highlightInspectedSlot(0);
  syncTrainerProgression();
  trainer.stop();
}

function closePracticeSubpage() {
  trainer.stop();
  practiceViewEl.classList.add("hidden");
  homeViewEl.classList.remove("hidden");
  syncMobileNavActive(document.body.dataset.mobileTab || "chords");
  window.scrollTo({ top: 0, behavior: "instant" });
  updateTopbarScrollVisibility();
  renderAll();
}

function deleteCustomChordById(chordId) {
  customChords = customChords.filter((c) => c.id !== chordId);
  saveCustomChords(customChords);

  if (state.selectedChordId === chordId) {
    state.selectedChordId = CHORDS[0].id;
  }
  state.trainerChordIds = state.trainerChordIds.map((id) =>
    id === chordId ? CHORDS[0].id : id
  );
  state.practiceChordId = state.trainerChordIds[state.inspectedTrainerSlotIdx] || CHORDS[0].id;

  renderTrainerSlots();
  syncTrainerProgression();
  renderAll();
}

function renderChordSidebar() {
  const categories = getFilteredCategories();
  const selectedChord = getSelectedChord();
  const activeCategoryKey = getCategoryKey(selectedChord);

  chordCountEl.textContent = String(categories.length);
  chordListEl.innerHTML = "";

  categories.forEach((cat) => {
    const isActive = cat.key === activeCategoryKey;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `chord-item ${isActive ? "active" : ""}`;

    const countLabel = cat.visibleChords.length < cat.chords.length
      ? `${cat.visibleChords.length} of ${cat.chords.length} ways`
      : cat.chords.length === 1 ? "1 way" : `${cat.chords.length} ways`;
    btn.innerHTML = `
      <span class="chord-item-symbol">${cat.key === "CUSTOM" ? "★" : cat.key}</span>
      <span class="chord-item-actions">
        <span class="chord-item-name">${cat.label}</span>
        <span class="chord-way-count">${countLabel}</span>
      </span>
    `;

    btn.addEventListener("click", () => {
      pendingDeleteChordId = null;
      const firstChord = cat.visibleChords[0];
      if (!firstChord) return;
      state.selectedChordId = firstChord.id;
      renderAll();
      guitarAudio.strumChord(OPEN_STRINGS, firstChord.frets, { stringNotes: firstChord.stringNotes });
    });

    chordListEl.appendChild(btn);
  });
}

function renderChordDetails() {
  const chord = getSelectedChord();
  const categoryKey = getCategoryKey(chord);
  const categoryLabel = getCategoryLabel(categoryKey);
  const categoryChords = getChordsInCategory(categoryKey);

  chordNameEl.textContent = chord.name;
  chordSymbolEl.textContent = categoryKey === "CUSTOM" ? chord.symbol : categoryKey;
  chordDifficultyEl.textContent =
    categoryChords.length === 1 ? "1 way to play" : `${categoryChords.length} ways to play`;
  chordNotesEl.textContent = `Active voicing: ${chord.name} · Notes: ${chord.notes}`;

  if (categoryVoicingsHeadingEl) {
    categoryVoicingsHeadingEl.textContent =
      categoryChords.length > 1
        ? `Ways to Play ${categoryLabel}`
        : `How to Play ${categoryLabel}`;
  }

  if (stepsCardHeadingEl) {
    stepsCardHeadingEl.textContent = `Step-by-Step: ${chord.name}`;
  }

  categoryVoicingsTabsEl.innerHTML = "";
  const activeTabIndex = categoryChords.findIndex((voicing) => voicing.id === chord.id);
  categoryChords.forEach((voicing, index) => {
    const tab = document.createElement("button");
    const isActive = voicing.id === chord.id;
    const tabId = `voicing-tab-${index}`;
    tab.type = "button";
    tab.id = tabId;
    tab.className = `voicing-tab ${isActive ? "active" : ""}`;
    tab.setAttribute("role", "tab");
    tab.setAttribute("aria-selected", String(isActive));
    tab.setAttribute("aria-controls", "activeVoicingPanel");
    tab.tabIndex = isActive ? 0 : -1;

    const name = document.createElement("span");
    name.className = "voicing-tab-name";
    name.textContent = voicing.name;
    const difficulty = document.createElement("span");
    difficulty.className = "voicing-tab-difficulty";
    difficulty.textContent = voicing.difficulty || "Custom";
    tab.append(name, difficulty);

    tab.addEventListener("click", () => {
      pendingDeleteChordId = null;
      state.selectedChordId = voicing.id;
      renderAll();
    });
    tab.addEventListener("keydown", (event) => {
      let nextIndex = index;
      if (event.key === "ArrowRight") nextIndex = (index + 1) % categoryChords.length;
      else if (event.key === "ArrowLeft") nextIndex = (index - 1 + categoryChords.length) % categoryChords.length;
      else if (event.key === "Home") nextIndex = 0;
      else if (event.key === "End") nextIndex = categoryChords.length - 1;
      else return;

      event.preventDefault();
      const nextVoicing = categoryChords[nextIndex];
      state.selectedChordId = nextVoicing.id;
      renderAll();
      document.getElementById(`voicing-tab-${nextIndex}`)?.focus();
    });

    categoryVoicingsTabsEl.appendChild(tab);
  });

  activeVoicingPanelEl.setAttribute("aria-labelledby", `voicing-tab-${activeTabIndex}`);
  activeVoicingNameEl.textContent = chord.name;
  activeVoicingDifficultyEl.textContent = chord.difficulty || "Custom";
  activeVoicingCaptionEl.textContent = chord.caption || "";
  renderFretboard(activeVoicingFretboardEl, chord, OPEN_STRINGS, {
    showNotes: state.showNotes,
    onStringClick(stringIdx, fretVal) {
      pluckChordString(chord, stringIdx, fretVal);
    },
  });

  activeVoicingActionsEl.innerHTML = "";
  if (chord.isCustom) {
    const isConfirming = pendingDeleteChordId === chord.id;
    const deleteBtn = document.createElement("button");
    deleteBtn.type = "button";
    deleteBtn.className = `delete-custom-btn ${isConfirming ? "confirming" : ""}`;
    deleteBtn.textContent = isConfirming ? "Confirm delete" : "Delete custom";
    deleteBtn.setAttribute("aria-label", isConfirming ? `Confirm delete ${chord.symbol}` : `Delete ${chord.symbol}`);
    deleteBtn.addEventListener("click", () => {
      if (!isConfirming) {
        pendingDeleteChordId = chord.id;
        renderChordDetails();
        return;
      }
      pendingDeleteChordId = null;
      deleteCustomChordById(chord.id);
    });
    activeVoicingActionsEl.appendChild(deleteBtn);
  }

  if (chord.imageUrl) {
    chordReferenceImgEl.dataset.chordId = chord.id;
    chordReferenceImgEl.dataset.sourceUrl = chord.imageUrl;
    imageFallbackEl.classList.add("hidden");
    chordReferenceDiagramEl.classList.add("hidden");
    chordReferenceImgEl.classList.remove("hidden");
    chordReferenceImgEl.alt = `${chord.name} hand and chord reference`;
    chordReferenceImgEl.src = chord.imageUrl;
  } else {
    chordReferenceImgEl.classList.add("hidden");
    chordReferenceImgEl.removeAttribute("src");
    imageFallbackEl.classList.add("hidden");
    chordReferenceDiagramEl.classList.remove("hidden");
    renderFretboard(chordReferenceDiagramEl, chord, OPEN_STRINGS);
  }

  chordCaptionEl.textContent = chord.caption || "";
  fingerStepsEl.innerHTML = chord.steps.map((step) => `<li>${step}</li>`).join("");
  commonMistakeSpanEl.textContent = chord.mistake;
}

function renderTrainerSlots() {
  const parentGroups = getChordParentGroups();
  progressionSlotsEl.innerHTML = "";

  state.trainerChordIds.forEach((chordId, idx) => {
    const card = document.createElement("div");
    card.className = `slot-card ${idx === state.inspectedTrainerSlotIdx ? "inspected-slot" : ""}`;
    card.tabIndex = 0;
    card.setAttribute("role", "group");
    card.setAttribute("aria-label", `Chord slot ${idx + 1}; select to preview on fretboard`);

    const label = document.createElement("button");
    label.type = "button";
    label.className = "slot-label slot-preview-btn";
    label.textContent = `#${idx + 1}`;
    label.setAttribute("aria-label", `Preview chord slot ${idx + 1} on fretboard`);
    label.setAttribute("aria-pressed", String(idx === state.inspectedTrainerSlotIdx));
    label.addEventListener("click", () => inspectTrainerSlot(idx));

    const selectedChord = getChordById(chordId);
    const parentSelect = document.createElement("select");
    parentSelect.setAttribute("aria-label", `Parent chord for slot ${idx + 1}`);
    for (const key of parentGroups.keys()) {
      parentSelect.add(new Option(getCategoryLabel(key), key, key === getCategoryKey(selectedChord), key === getCategoryKey(selectedChord)));
    }

    const voicingSelect = document.createElement("select");
    voicingSelect.setAttribute("aria-label", `Voicing for chord slot ${idx + 1}`);

    const parentField = document.createElement("label");
    parentField.className = "slot-select-label";
    const parentFieldTitle = document.createElement("span");
    parentFieldTitle.textContent = "Parent chord";
    parentField.append(parentFieldTitle, parentSelect);

    const voicingField = document.createElement("label");
    voicingField.className = "slot-select-label";
    const voicingFieldTitle = document.createElement("span");
    voicingFieldTitle.textContent = "Way to play";
    voicingField.append(voicingFieldTitle, voicingSelect);

    const populateVoicings = (selectedId) => {
      const voicings = parentGroups.get(parentSelect.value) || [];
      voicingSelect.innerHTML = "";
      voicings.forEach((voicing) => {
        voicingSelect.add(new Option(voicing.name || voicing.symbol, voicing.id, voicing.id === selectedId, voicing.id === selectedId));
      });
      voicingSelect.disabled = voicings.length <= 1;
      return voicings.find((voicing) => voicing.id === selectedId) || voicings[0];
    };

    const updateSlotChord = (chord) => {
      if (!chord) return;
      state.trainerChordIds[idx] = chord.id;
      if (idx === state.inspectedTrainerSlotIdx) {
        state.practiceChordId = chord.id;
        renderPracticeFretboard();
      }
      syncTrainerProgression();
    };

    populateVoicings(chordId);
    parentSelect.addEventListener("change", () => {
      const nextVoicing = (parentGroups.get(parentSelect.value) || [])[0];
      const selectedVoicing = populateVoicings(nextVoicing?.id);
      updateSlotChord(selectedVoicing);
    });

    voicingSelect.addEventListener("change", () => {
      updateSlotChord(getChordById(voicingSelect.value));
    });

    const selectors = document.createElement("div");
    selectors.className = "slot-selectors";
    selectors.append(parentField, voicingField);

    card.append(label, selectors);
    card.addEventListener("click", (event) => {
      if (event.target.closest("select, button, label")) return;
      inspectTrainerSlot(idx);
    });
    card.addEventListener("keydown", (event) => {
      if (event.target !== card || !["Enter", " "].includes(event.key)) return;
      event.preventDefault();
      inspectTrainerSlot(idx);
    });
    progressionSlotsEl.appendChild(card);
  });

  progressionCountLabelEl.textContent = `${state.trainerChordIds.length} of ${MAX_TRAINER_CHORDS} chords`;
  addChordSlotBtn.disabled = state.trainerChordIds.length >= MAX_TRAINER_CHORDS;
  removeChordSlotBtn.disabled = state.trainerChordIds.length <= MIN_TRAINER_CHORDS;
}

function syncTrainerProgression() {
  const progressionChords = getTrainerChords();
  trainer.setProgression(progressionChords);
  if (trainer.isRunning) {
    const nextChord = trainer.getNextChord();
    const currentChord = getChordById(state.practiceChordId);
    activeSwitchPromptEl.textContent = nextChord
      ? `Playing ${currentChord.name} → Next: ${nextChord.name}`
      : `Playing ${currentChord.name}`;
  } else {
    activeSwitchPromptEl.textContent = formatProgressionReady(progressionChords);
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
  setMobileModalTab("fretboard");
  renderChordSidebar();
  customChordModalEl.classList.remove("hidden");
  renderCustomChordPreview();
  if (window.matchMedia("(min-width: 721px)").matches) {
    customSymbolInput.focus();
  }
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

chordSearchEl.addEventListener("input", (e) => {
  state.searchQuery = e.target.value;
  renderChordSidebar();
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
  const chord = getSelectedChord();
  if (
    chordReferenceImgEl.dataset.chordId !== chord.id ||
    chordReferenceImgEl.dataset.sourceUrl !== chord.imageUrl
  ) return;

  chordReferenceImgEl.classList.add("hidden");
  chordReferenceDiagramEl.classList.remove("hidden");
  imageFallbackEl.classList.add("hidden");
  renderFretboard(chordReferenceDiagramEl, chord, OPEN_STRINGS);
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
  if (state.inspectedTrainerSlotIdx >= state.trainerChordIds.length) {
    state.inspectedTrainerSlotIdx = state.trainerChordIds.length - 1;
    state.practiceChordId = state.trainerChordIds[state.inspectedTrainerSlotIdx];
    renderPracticeFretboard();
  }
  renderTrainerSlots();
  highlightInspectedSlot(state.inspectedTrainerSlotIdx);
  syncTrainerProgression();
});

function setTrainerBpm(rawBpm) {
  const minBpm = Number(bpmSlider.min) || 10;
  const maxBpm = Number(bpmSlider.max) || 140;
  const parsed = Number(rawBpm);
  if (!Number.isFinite(parsed)) return;
  const clamped = Math.max(minBpm, Math.min(maxBpm, Math.round(parsed)));

  bpmSlider.value = String(clamped);
  bpmValueEl.textContent = String(clamped);
  if (bpmNumberInputEl && document.activeElement !== bpmNumberInputEl) {
    bpmNumberInputEl.value = String(clamped);
  }
  trainer.setBpm(clamped);
}

bpmSlider.addEventListener("input", (e) => {
  setTrainerBpm(e.target.value);
});

bpmStepButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    const delta = Number(btn.dataset.bpmDelta) || 0;
    const current = Number(bpmSlider.value) || 70;
    setTrainerBpm(current + delta);
  });
});

if (bpmNumberInputEl) {
  bpmNumberInputEl.addEventListener("input", (e) => {
    const val = Number(e.target.value);
    const minBpm = Number(bpmSlider.min) || 10;
    const maxBpm = Number(bpmSlider.max) || 140;
    if (Number.isFinite(val) && val >= minBpm && val <= maxBpm) {
      setTrainerBpm(val);
    }
  });

  const commitBpmInput = () => {
    const raw = Number(bpmNumberInputEl.value);
    if (!Number.isFinite(raw) || !bpmNumberInputEl.value.trim()) {
      bpmNumberInputEl.value = bpmSlider.value;
      return;
    }
    const minBpm = Number(bpmSlider.min) || 10;
    const maxBpm = Number(bpmSlider.max) || 140;
    const clamped = Math.max(minBpm, Math.min(maxBpm, Math.round(raw)));
    bpmNumberInputEl.value = String(clamped);
    setTrainerBpm(clamped);
  };

  bpmNumberInputEl.addEventListener("change", commitBpmInput);
  bpmNumberInputEl.addEventListener("blur", commitBpmInput);
}

if (mobileBottomNavEl) {
  mobileBottomNavEl.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-mobile-nav]");
    if (!btn) return;
    const targetTab = btn.dataset.mobileNav;
    if (targetTab === "trainer") {
      if (practiceViewEl.classList.contains("hidden")) {
        openPracticeSubpage();
      }
      return;
    }
    setMobileHomeTab(targetTab);
    if (!practiceViewEl.classList.contains("hidden")) {
      closePracticeSubpage();
    } else {
      window.scrollTo({ top: 0, behavior: "instant" });
    }
  });
}

if (mobileSearchToggleBtn && chordSidebarEl) {
  mobileSearchToggleBtn.addEventListener("click", () => {
    const isOpen = chordSidebarEl.classList.toggle("search-open");
    mobileSearchToggleBtn.setAttribute("aria-expanded", String(isOpen));
    mobileSearchToggleBtn.textContent = isOpen ? "Done" : "Search";
    if (isOpen) {
      chordSearchEl.focus();
    }
  });
}

mobileModalTabButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    setMobileModalTab(btn.dataset.modalTab);
    if (btn.dataset.modalTab === "details" && window.matchMedia("(max-width: 720px)").matches) {
      customSymbolInput.focus();
    }
  });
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
setMobileHomeTab("chords");
setMobileModalTab("fretboard");
syncEditorFingerButtons();
syncLabelToggleButtons();
renderTrainerSlots();
syncTrainerProgression();
renderAll();