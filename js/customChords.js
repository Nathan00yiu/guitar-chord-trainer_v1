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

/**
 * Converts legacy single-value frets/fingers arrays into:
 * stringNotes: Array<Array<{ fret: number, finger: number }>> (length 6)
 */
export function normalizeStringNotes(frets = [], fingers = [], existingStringNotes = null) {
  if (Array.isArray(existingStringNotes) && existingStringNotes.length === 6) {
    return existingStringNotes.map((notesOnString) =>
      Array.isArray(notesOnString)
        ? notesOnString
            .filter((n) => n && Number(n.fret) > 0)
            .map((n) => ({
              fret: Math.max(1, Math.min(24, Number(n.fret))),
              finger: Math.max(0, Math.min(4, Number(n.finger) || 0)),
            }))
        : []
    );
  }

  return Array.from({ length: 6 }, (_, s) => {
    const f = Number(frets[s]);
    const fg = Number(fingers[s]) || 0;
    return f > 0 ? [{ fret: Math.max(1, Math.min(24, f)), finger: Math.max(0, Math.min(4, fg)) }] : [];
  });
}

export function deriveNotesFromStringNotes(frets, stringNotes, openStrings) {
  const notes = [];
  for (let s = 0; s < 6; s++) {
    const baseMidi = openStrings[s]?.midi ?? 60;
    const onString = stringNotes?.[s] || [];

    if (onString.length > 0) {
      for (const item of onString) {
        const midi = baseMidi + item.fret;
        notes.push(NOTE_NAMES[midi % 12]);
      }
    } else if (frets[s] >= 0) {
      const midi = baseMidi + frets[s];
      notes.push(NOTE_NAMES[midi % 12]);
    }
  }
  return notes.length ? notes.join(" – ") : "Muted";
}

function buildDefaultSteps(frets, fingers, stringNotes = null) {
  const steps = [];
  // frets and fingers are ordered string 6 -> string 1 (indices 0 -> 5)
  for (let i = 0; i < 6; i++) {
    const stringLabel = STRING_NAMES[5 - i] || `string ${6 - i}`;
    const notesOnString = stringNotes?.[i];

    if (Array.isArray(notesOnString) && notesOnString.length > 0) {
      const sorted = [...notesOnString].sort((a, b) => a.fret - b.fret);
      sorted.forEach((n) => {
        const fingerText = n.finger > 0 ? `<strong>Finger ${n.finger}</strong>` : "<strong>Finger</strong>";
        steps.push(`Place ${fingerText} on <strong>fret ${n.fret}</strong> of the ${stringLabel}.`);
      });
      continue;
    }

    const fret = frets[i];
    const finger = fingers[i] || 0;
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
  stringNotes = null,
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

  const normalizedStringNotes = normalizeStringNotes(safeFrets, safeFingers, stringNotes);
  for (let s = 0; s < 6; s++) {
    if (normalizedStringNotes[s].length > 0) {
      const topNote = normalizedStringNotes[s][normalizedStringNotes[s].length - 1];
      safeFrets[s] = topNote.fret;
      safeFingers[s] = topNote.finger;
    } else if (safeFrets[s] > 0) {
      safeFrets[s] = 0;
      safeFingers[s] = 0;
    }
  }

  const derivedNotes =
    notes && notes.trim()
      ? notes.trim()
      : deriveNotesFromStringNotes(safeFrets, normalizedStringNotes, openStrings);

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
    stringNotes: normalizedStringNotes,
    imageUrl: imageDataUrl || "",
    caption:
      (caption && caption.trim()) ||
      `Custom voicing for ${cleanName} (${cleanSymbol}).`,
    steps: buildDefaultSteps(safeFrets, safeFingers, normalizedStringNotes),
    mistake:
      (mistake && mistake.trim()) ||
      "Make sure fretted fingers sit just behind the fret wire without muting adjacent strings.",
    isCustom: true,
  };
}