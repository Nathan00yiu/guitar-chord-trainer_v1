const STORAGE_KEY = "fretboard_studio_custom_chords_v1";

const NOTE_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
const STRING_NAMES = [
  "high E (1st string)",
  "B string (2nd string)",
  "G string (3rd string)",
  "D string (4th string)",
  "A string (5th string)",
  "low E (6th string)",
];

export function loadCustomChords() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCustomChords(chords) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(chords));
    return true;
  } catch {
    return false;
  }
}

export function deriveNotesFromFrets(frets, openStrings) {
  const notes = [];
  frets.forEach((fretVal, idx) => {
    if (fretVal < 0) return;
    const baseMidi = openStrings[idx]?.midi ?? 60;
    const pitchClass = (baseMidi + fretVal) % 12;
    notes.push(NOTE_NAMES[pitchClass]);
  });
  return notes.length ? notes.join(" – ") : "Muted";
}

function buildDefaultSteps(frets, fingers) {
  const steps = [];
  // frets and fingers are ordered string 6 -> string 1 (indices 0 -> 5)
  for (let i = 0; i < frets.length; i++) {
    const fret = frets[i];
    const finger = fingers[i] || 0;
    const stringLabel = STRING_NAMES[5 - i] || `string ${6 - i}`;
    if (fret > 0) {
      const fingerText = finger > 0 ? `<strong>Finger ${finger}</strong>` : "<strong>Finger</strong>";
      steps.push(`Place ${fingerText} on <strong>fret ${fret}</strong> of the ${stringLabel}.`);
    }
  }
  if (!steps.length) {
    steps.push("Check your string fretting and strum across the open or fretted strings evenly.");
  }
  return steps;
}

export function createCustomChord({
  name,
  symbol,
  family,
  difficulty,
  notes,
  frets,
  fingers,
  caption,
  mistake,
  openStrings,
  imageDataUrl = "",
}) {
  const cleanSymbol = (symbol || name || "Custom").trim();
  const cleanName = (name || cleanSymbol).trim();
  const safeFrets = frets.map((n) => {
    const num = Number(n);
    if (Number.isNaN(num)) return 0;
    return Math.max(-1, Math.min(24, num));
  });
  const safeFingers = fingers.map((n) => {
    const num = Number(n);
    if (Number.isNaN(num)) return 0;
    return Math.max(0, Math.min(4, num));
  });

  const derivedNotes =
    notes && notes.trim() ? notes.trim() : deriveNotesFromFrets(safeFrets, openStrings);

  const id = `custom_${cleanSymbol.toLowerCase().replace(/[^a-z0-9]+/g, "_")}_${Date.now().toString(36)}`;

  return {
    id,
    name: cleanName,
    symbol: cleanSymbol,
    family: family || "CUSTOM",
    difficulty: difficulty || "Custom",
    notes: derivedNotes,
    frets: safeFrets,
    fingers: safeFingers,
    imageUrl: imageDataUrl || "",
    caption:
      (caption && caption.trim()) ||
      `Custom voicing for ${cleanName} (${cleanSymbol}).`,
    steps: buildDefaultSteps(safeFrets, safeFingers),
    mistake:
      (mistake && mistake.trim()) ||
      "Make sure fretted fingers sit just behind the fret wire without muting adjacent strings.",
    isCustom: true,
  };
}