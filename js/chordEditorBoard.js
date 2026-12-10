const FINGER_META = {
  1: { label: "1 Index", color: "#38bdf8" },
  2: { label: "2 Middle", color: "#a78bfa" },
  3: { label: "3 Ring", color: "#34d399" },
  4: { label: "4 Pinky", color: "#fb7185" },
};

const STRING_HEADERS = ["E", "A", "D", "G", "B", "e"]; // String 6 -> String 1

export function createChordEditorBoard({
  containerEl,
  trashBinEl,
  fingerPickerEl,
  onChange,
  onPluck,
}) {
  // frets: 6 items (-1 = muted, 0 = open, 1..5 = fretted)
  // fingers: 6 items (0 = none/open, 1..4 = finger number)
  let frets = [0, 3, 2, 0, 0, 0];
  let fingers = [0, 3, 2, 0, 0, 0];
  let activeFinger = 1;
  let draggingNote = null; // { stringIdx, fret, finger }
  let isOverTrash = false;

  function emitChange() {
    if (typeof onChange === "function") {
      onChange({
        frets: [...frets],
        fingers: [...fingers],
      });
    }
  }

  function setActiveFinger(fingerNum) {
    activeFinger = fingerNum;
    if (!fingerPickerEl) return;
    fingerPickerEl.querySelectorAll("[data-finger]").forEach((btn) => {
      btn.classList.toggle("active", Number(btn.dataset.finger) === activeFinger);
    });
  }

  function renderFingerPicker() {
    if (!fingerPickerEl) return;
    fingerPickerEl.innerHTML = "";
    [1, 2, 3, 4].forEach((num) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.dataset.finger = String(num);
      btn.className = `finger-tool-btn ${num === activeFinger ? "active" : ""}`;
      btn.style.setProperty("--finger-color", FINGER_META[num].color);
      btn.innerHTML = `<span class="finger-tool-dot"></span><span>${FINGER_META[num].label}</span>`;
      btn.addEventListener("click", () => setActiveFinger(num));
      fingerPickerEl.appendChild(btn);
    });
  }

  function removeNoteAt(stringIdx) {
    // If fretted, reset string to open (0); if already open (0), mute (-1); if muted (-1), set open (0)
    if (frets[stringIdx] > 0) {
      frets[stringIdx] = 0;
    } else if (frets[stringIdx] === 0) {
      frets[stringIdx] = -1;
    } else {
      frets[stringIdx] = 0;
    }
    fingers[stringIdx] = 0;
    render();
    emitChange();
  }

  function placeNoteAt(stringIdx, fretNum, fingerNum) {
    // Clear any other fret on the same string before placing the new note
    frets[stringIdx] = fretNum;
    fingers[stringIdx] = fingerNum;
    if (typeof onPluck === "function") {
      onPluck(stringIdx, fretNum);
    }
    render();
    emitChange();
  }

  function handlePointerMove(e) {
    if (!draggingNote || !trashBinEl) return;
    const rect = trashBinEl.getBoundingClientRect();
    const over =
      e.clientX >= rect.left &&
      e.clientX <= rect.right &&
      e.clientY >= rect.top &&
      e.clientY <= rect.bottom;
    isOverTrash = over;
    trashBinEl.classList.toggle("drag-over", over);
  }

  function handlePointerUp(e) {
    if (!draggingNote) return;

    const source = draggingNote;
    draggingNote = null;

    if (trashBinEl) {
      trashBinEl.classList.remove("drag-active", "drag-over");
    }

    // Check if dropped onto trash bin
    if (trashBinEl) {
      const rect = trashBinEl.getBoundingClientRect();
      const droppedOnTrash =
        isOverTrash ||
        (e.clientX >= rect.left &&
          e.clientX <= rect.right &&
          e.clientY >= rect.top &&
          e.clientY <= rect.bottom);

      isOverTrash = false;
      if (droppedOnTrash) {
        frets[source.stringIdx] = 0;
        fingers[source.stringIdx] = 0;
        render();
        emitChange();
        return;
      }
    }

    // Check if dropped onto a fret cell
    const target = document.elementFromPoint(e.clientX, e.clientY);
    const fretCell = target?.closest?.("[data-drop-string][data-drop-fret]");
    if (fretCell) {
      const targetString = Number(fretCell.dataset.dropString);
      const targetFret = Number(fretCell.dataset.dropFret);
      if (targetString === source.stringIdx && targetFret === source.fret) {
        // Clicking an existing note without moving it removes it (or toggles)
        frets[source.stringIdx] = 0;
        fingers[source.stringIdx] = 0;
        render();
        emitChange();
        return;
      }
      // Move note from source string to target string/fret
      frets[source.stringIdx] = 0;
      fingers[source.stringIdx] = 0;
      placeNoteAt(targetString, targetFret, source.finger || activeFinger);
      return;
    }

    render();
  }

  document.addEventListener("pointermove", handlePointerMove);
  document.addEventListener("pointerup", handlePointerUp);

  function render() {
    if (!containerEl) return;
    containerEl.innerHTML = "";

    const boardWrap = document.createElement("div");
    boardWrap.className = "editor-board";

    // Top row: Open / Mute string toggles (String 6 -> String 1)
    const nutRow = document.createElement("div");
    nutRow.className = "editor-nut-row";

    for (let s = 0; s < 6; s++) {
      const stateBtn = document.createElement("button");
      stateBtn.type = "button";
      const isMuted = frets[s] < 0;
      const isOpen = frets[s] === 0;
      stateBtn.className = `editor-string-state ${isMuted ? "muted" : isOpen ? "open" : "fretted"}`;
      stateBtn.title = `String ${6 - s} (${STRING_HEADERS[s]}): click to cycle Open / Muted`;
      stateBtn.textContent = isMuted ? "✕" : isOpen ? "○" : "•";
      stateBtn.addEventListener("click", () => {
        if (frets[s] > 0) {
          frets[s] = 0;
          fingers[s] = 0;
        } else if (frets[s] === 0) {
          frets[s] = -1;
          fingers[s] = 0;
        } else {
          frets[s] = 0;
          fingers[s] = 0;
        }
        if (frets[s] >= 0 && typeof onPluck === "function") {
          onPluck(s, frets[s]);
        }
        render();
        emitChange();
      });
      nutRow.appendChild(stateBtn);
    }
    boardWrap.appendChild(nutRow);

    // 5 Frets × 6 Strings grid
    const gridEl = document.createElement("div");
    gridEl.className = "editor-fret-grid";

    for (let fretNum = 1; fretNum <= 5; fretNum++) {
      for (let s = 0; s < 6; s++) {
        const cell = document.createElement("div");
        cell.className = "editor-fret-cell";
        cell.dataset.dropString = String(s);
        cell.dataset.dropFret = String(fretNum);

        // Clicking an empty cell places the selected finger note
        cell.addEventListener("click", (e) => {
          if (e.target.closest(".editor-note-token")) return;
          if (frets[s] === fretNum) {
            frets[s] = 0;
            fingers[s] = 0;
            render();
            emitChange();
          } else {
            placeNoteAt(s, fretNum, activeFinger);
          }
        });

        if (frets[s] === fretNum) {
          const fingerNum = fingers[s] || activeFinger;
          const token = document.createElement("button");
          token.type = "button";
          token.className = "editor-note-token";
          token.style.setProperty(
            "--note-color",
            (FINGER_META[fingerNum] || FINGER_META[1]).color
          );
          token.textContent = fingerNum > 0 ? String(fingerNum) : "•";
          token.title = "Drag to move or drop onto Trash Bin to delete";

          token.addEventListener("pointerdown", (e) => {
            e.stopPropagation();
            draggingNote = {
              stringIdx: s,
              fret: fretNum,
              finger: fingerNum,
            };
            if (trashBinEl) {
              trashBinEl.classList.add("drag-active");
            }
          });

          cell.appendChild(token);
        }

        gridEl.appendChild(cell);
      }
    }
    boardWrap.appendChild(gridEl);

    // Bottom string labels
    const labelsRow = document.createElement("div");
    labelsRow.className = "editor-labels-row";
    STRING_HEADERS.forEach((letter) => {
      const span = document.createElement("span");
      span.textContent = letter;
      labelsRow.appendChild(span);
    });
    boardWrap.appendChild(labelsRow);

    containerEl.appendChild(boardWrap);
  }

  function reset(nextFrets = [0, 3, 2, 0, 0, 0], nextFingers = [0, 3, 2, 0, 0, 0]) {
    frets = [...nextFrets];
    fingers = [...nextFingers];
    setActiveFinger(1);
    renderFingerPicker();
    render();
    emitChange();
  }

  function getValues() {
    return {
      frets: [...frets],
      fingers: [...fingers],
    };
  }

  // Initial setup
  renderFingerPicker();
  render();

  return {
    reset,
    getValues,
    removeNoteAt,
  };
}