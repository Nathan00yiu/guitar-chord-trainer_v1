import { FINGER_COLORS } from "../data/chords.js";

const SVG_NS = "http://www.w3.org/2000/svg";
let boardSequence = 0;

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
  const frettedPositions = chord.stringNotes?.flatMap((notes) => notes.map((note) => note.fret))
    .filter((fret) => fret > 0) || chord.frets.filter((fret) => fret > 0);
  const highestFret = frettedPositions.length ? Math.max(...frettedPositions) : 0;
  const lowestFret = frettedPositions.length ? Math.min(...frettedPositions) : 1;
  const fretSpan = highestFret - lowestFret + 1;
  const fretOffset = highestFret > numFrets
    ? fretSpan <= numFrets ? lowestFret - 1 : highestFret - numFrets
    : 0;

  const stringGap = boardWidth / (numStrings - 1);
  const fretGap = boardHeight / numFrets;

  const svg = el("svg", {
    viewBox: `0 0 ${width} ${height}`,
    width: "100%",
    height,
    style: "display: block; flex: 0 0 auto; width: 100%; max-width: 280px; height: auto; aspect-ratio: 270 / 290; user-select: none;",
    role: "img",
    "aria-label": `${chord.name} fretboard diagram`,
  }, container);

  const woodGradientId = `fretboard-wood-${++boardSequence}`;
  const defs = el("defs", {}, svg);
  const woodGradient = el("linearGradient", {
    id: woodGradientId,
    x1: "0%",
    y1: "0%",
    x2: "100%",
    y2: "0%",
  }, defs);
  el("stop", { offset: "0%", "stop-color": "#28140f" }, woodGradient);
  el("stop", { offset: "48%", "stop-color": "#543020" }, woodGradient);
  el("stop", { offset: "100%", "stop-color": "#301910" }, woodGradient);

  el("rect", {
    x: padLeft,
    y: padTop,
    width: boardWidth,
    height: boardHeight,
    rx: 4,
    fill: `url(#${woodGradientId})`,
    stroke: "#8a5b38",
    "stroke-width": 1.5,
  }, svg);

  for (let i = 0; i < 5; i++) {
    const x = padLeft + 18 + i * 38;
    el("path", {
      d: `M ${x} ${padTop + 2} C ${x - 3} ${padTop + 48}, ${x + 4} ${padTop + 112}, ${x - 1} ${padTop + boardHeight - 2}`,
      fill: "none",
      stroke: i % 2 ? "#c27c49" : "#d69a60",
      "stroke-width": 1,
      opacity: 0.13,
    }, svg);
  }

  for (const fret of [3, 5].filter((value) => value > fretOffset && value <= fretOffset + numFrets)) {
    const cy = padTop + (fret - fretOffset - 0.5) * fretGap;
    const offsets = fret === 3 ? [0] : [-13, 13];
    offsets.forEach((offset) => {
      el("circle", {
        cx: padLeft + boardWidth / 2 + offset,
        cy,
        r: 5.5,
        fill: "#e7d2ab",
        opacity: 0.24,
      }, svg);
    });
  }

  // Warm ivory nut and brass-toned fret wires.
  if (fretOffset === 0) {
    el("rect", {
      x: padLeft,
      y: padTop - 5,
      width: boardWidth,
      height: 7,
      rx: 2,
      fill: "#e6d3ad",
      stroke: "#aa8659",
      "stroke-width": 1,
    }, svg);
  } else {
    el("line", {
      x1: padLeft,
      y1: padTop,
      x2: padLeft + boardWidth,
      y2: padTop,
      stroke: "#c59b67",
      "stroke-width": 2.4,
      "stroke-linecap": "round",
    }, svg);
  }

  // Fret wires
  for (let f = 1; f <= numFrets; f++) {
    const y = padTop + f * fretGap;
    el("line", {
      x1: padLeft,
      y1: y,
      x2: padLeft + boardWidth,
      y2: y,
      stroke: "#c59b67",
      "stroke-width": 2.4,
      "stroke-linecap": "round",
    }, svg);
    el("line", {
      x1: padLeft,
      y1: y + 1.2,
      x2: padLeft + boardWidth,
      y2: y + 1.2,
      stroke: "#f2d2a0",
      "stroke-width": 0.6,
      opacity: 0.55,
    }, svg);

    // Fret number on left
    const fretLabel = el("text", {
      x: padLeft - 14,
      y: y - fretGap / 2 + 4,
      fill: "#e0c39b",
      "font-size": 11,
      "text-anchor": "middle",
    }, svg);
    fretLabel.textContent = String(fretOffset + f);
  }

  // Strings (vertical lines, thicker on bass strings)
  for (let s = 0; s < numStrings; s++) {
    const x = padLeft + s * stringGap;
    const strokeWidth = 1.1 + (numStrings - 1 - s) * 0.35;

    el("line", {
      x1: x,
      y1: padTop,
      x2: x,
      y2: padTop + boardHeight,
      stroke: s < 3 ? "#e4cda6" : "#f1dfbf",
      "stroke-width": strokeWidth,
      opacity: 0.9,
    }, svg);

    // Top marker: X (muted) or O (open) when string has no fretted notes
    const stringNotes = Array.isArray(chord.stringNotes?.[s]) ? chord.stringNotes[s] : null;
    const hasFrettedNotes = stringNotes ? stringNotes.length > 0 : chord.frets[s] > 0;
    const fretVal = chord.frets[s];
    if (!hasFrettedNotes && fretVal === -1) {
      const xMarker = el("text", {
        x,
        y: padTop - 15,
        fill: "#f28a69",
        "font-size": 13,
        "font-weight": 700,
        "text-anchor": "middle",
      }, svg);
      xMarker.textContent = "X";
    } else if (!hasFrettedNotes && fretVal === 0) {
      const openMarker = el("text", {
        x,
        y: padTop - 15,
        fill: "#a6d6a0",
        "font-size": 13,
        "font-weight": 700,
        "text-anchor": "middle",
      }, svg);
      openMarker.textContent = "O";
    }

    // Bottom string name label
    const strLabel = el("text", {
      x,
      y: padTop + boardHeight + 18,
      fill: "#e4cba7",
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
      if (fretVal > fretOffset && fretVal <= fretOffset + numFrets) {
        const cx = padLeft + s * stringGap;
        const cy = padTop + (fretVal - fretOffset - 0.5) * fretGap;
        const color = FINGER_COLORS[fingerNum] || "#f59e0b";

        el("circle", {
          cx,
          cy,
          r: 12,
          fill: color,
          stroke: "#28160f",
          "stroke-width": 2.5,
        }, svg);

        const txt = el("text", {
          x: cx,
          y: cy + 4,
          fill: "#2b190f",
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

