import { FINGER_COLORS } from "../data/chords.js";

const SVG_NS = "http://www.w3.org/2000/svg";

function el(tag, attrs = {}, parent = null) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    node.setAttribute(k, String(v));
  }
  if (parent) parent.appendChild(node);
  return node;
}

/**
 * Renders an interactive vertical chord box diagram (6 strings, 5 frets).
 * Clicking any string invokes onStringClick(stringIndex, fret).
 */
export function renderFretboard(container, chord, openStrings, { showNotes = false, onStringClick } = {}) {
  container.innerHTML = "";

  const width = 270;
  const height = 290;
  const padLeft = 36;
  const padTop = 44;
  const boardWidth = 190;
  const boardHeight = 215;
  const numStrings = 6;
  const numFrets = 5;

  const stringGap = boardWidth / (numStrings - 1);
  const fretGap = boardHeight / numFrets;

  const svg = el("svg", {
    viewBox: `0 0 ${width} ${height}`,
    width: "100%",
    style: "max-width: 280px; user-select: none;",
    role: "img",
    "aria-label": `${chord.name} fretboard diagram`,
  }, container);

  // Nut (thick top bar)
  el("rect", {
    x: padLeft,
    y: padTop - 5,
    width: boardWidth,
    height: 6,
    rx: 2,
    fill: "#f3f5f8",
  }, svg);

  // Frets (horizontal lines)
  for (let f = 1; f <= numFrets; f++) {
    const y = padTop + f * fretGap;
    el("line", {
      x1: padLeft,
      y1: y,
      x2: padLeft + boardWidth,
      y2: y,
      stroke: "#525b6e",
      "stroke-width": 2,
    }, svg);

    // Fret number on left
    const fretLabel = el("text", {
      x: padLeft - 14,
      y: y - fretGap / 2 + 4,
      fill: "#8b95a7",
      "font-size": 11,
      "text-anchor": "middle",
    }, svg);
    fretLabel.textContent = String(f);
  }

  // Strings (vertical lines, thicker on bass strings)
  for (let s = 0; s < numStrings; s++) {
    const x = padLeft + s * stringGap;
    const strokeWidth = 1.1 + s * 0.35;

    el("line", {
      x1: x,
      y1: padTop,
      x2: x,
      y2: padTop + boardHeight,
      stroke: "#b8c1d1",
      "stroke-width": strokeWidth,
    }, svg);

    // Top marker: X (muted) or O (open) when string has no fretted notes
    const stringNotes = Array.isArray(chord.stringNotes?.[s]) ? chord.stringNotes[s] : null;
    const hasFrettedNotes = stringNotes ? stringNotes.length > 0 : chord.frets[s] > 0;
    const fretVal = chord.frets[s];
    if (!hasFrettedNotes && fretVal === -1) {
      const xMarker = el("text", {
        x,
        y: padTop - 15,
        fill: "#ef4444",
        "font-size": 13,
        "font-weight": 700,
        "text-anchor": "middle",
      }, svg);
      xMarker.textContent = "✕";
    } else if (!hasFrettedNotes && fretVal === 0) {
      el("circle", {
        cx: x,
        cy: padTop - 19,
        r: 5.5,
        fill: "none",
        stroke: "#34d399",
        "stroke-width": 2,
      }, svg);
    }

    // Bottom string name label
    const strLabel = el("text", {
      x,
      y: padTop + boardHeight + 18,
      fill: "#9aa3b2",
      "font-size": 11,
      "text-anchor": "middle",
    }, svg);
    strLabel.textContent = openStrings[s].label.replace(/[0-9]/g, "");

    // Invisible clickable hit area along each string
    const hitArea = el("rect", {
      x: x - stringGap / 2,
      y: padTop - 28,
      width: stringGap,
      height: boardHeight + 36,
      fill: "transparent",
      style: "cursor: pointer;",
    }, svg);

    hitArea.addEventListener("click", () => {
      if (typeof onStringClick === "function") {
        onStringClick(s, fretVal);
      }
    });
  }

  // Finger dots on fretted positions (supports multiple notes per string)
  const noteNames = ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"];
  for (let s = 0; s < numStrings; s++) {
    const notesOnString =
      Array.isArray(chord.stringNotes?.[s]) && chord.stringNotes[s].length > 0
        ? chord.stringNotes[s]
        : chord.frets[s] > 0
        ? [{ fret: chord.frets[s], finger: chord.fingers[s] }]
        : [];

    for (const { fret: fretVal, finger: fingerNum } of notesOnString) {
      if (fretVal > 0 && fretVal <= numFrets) {
        const cx = padLeft + s * stringGap;
        const cy = padTop + (fretVal - 0.5) * fretGap;
        const color = FINGER_COLORS[fingerNum] || "#f59e0b";

        el("circle", {
          cx,
          cy,
          r: 12,
          fill: color,
          stroke: "#0f1115",
          "stroke-width": 2,
        }, svg);

        const txt = el("text", {
          x: cx,
          y: cy + 4,
          fill: "#0f1115",
          "font-size": 11.5,
          "font-weight": 800,
          "text-anchor": "middle",
        }, svg);

        if (showNotes) {
          const midi = openStrings[s].midi + fretVal;
          txt.textContent = noteNames[midi % 12];
        } else {
          txt.textContent = fingerNum > 0 ? String(fingerNum) : "";
        }
      }
    }
  }
}

