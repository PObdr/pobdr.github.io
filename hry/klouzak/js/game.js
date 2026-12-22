const SYMBOLS = {
  a: "●",
  b: "▲",
  c: "■"
};
const STORAGE_KEY = "klouzak-progress-v1";
const SOLUTION_PASSWORD = "klouzak-reseni";
const SOLUTION_DELAY = 800;
const DIRECTIONS = {
  up: [-1, 0],
  down: [1, 0],
  left: [0, -1],
  right: [0, 1]
};
const DIRECTION_BY_LETTER = {
  U: "up",
  D: "down",
  L: "left",
  R: "right"
};
const ARROW_BY_LETTER = {
  U: "↑",
  D: "↓",
  L: "←",
  R: "→"
};

const boardEl = document.getElementById("board");
const overlayEl = document.getElementById("overlay");
const levelLabel = document.getElementById("level-label");
const movesLabel = document.getElementById("moves-label");
const parLabel = document.getElementById("par-label");
const starsEl = document.getElementById("stars");
const overlayText = document.getElementById("overlay-text");
const levelSelectEl = document.getElementById("level-select");

let progress = loadProgress();
let levelIndex = Math.min(progress.unlocked, LEVELS.length - 1);
let width = 0;
let height = 0;
let walls = new Set();
let goals = [];
let stones = [];
let history = [];
let moves = 0;
let solved = false;
let playing = false;
let assisted = false;
let solutionTimer = null;
let solutionTextEl = null;

function loadProgress() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved && typeof saved.unlocked === "number") {
      return saved;
    }
  } catch (error) {
    // Poškozená data ignorujeme.
  }
  return { unlocked: 0, best: {} };
}

function saveProgress() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch (error) {
    // Ukládání může být zakázané.
  }
}

function key(row, col) {
  return row + "," + col;
}

function loadLevel(index) {
  const level = LEVELS[index];
  stopSolution();
  levelIndex = index;
  height = level.map.length;
  width = level.map[0].length;
  walls = new Set();
  goals = [];
  stones = [];
  history = [];
  moves = 0;
  solved = false;
  assisted = false;

  level.map.forEach(function (line, row) {
    line.split("").forEach(function (ch, col) {
      if (ch === "#") {
        walls.add(key(row, col));
      } else if (ch >= "a" && ch <= "z") {
        stones.push({ id: stones.length, color: ch, row: row, col: col });
      } else if (ch >= "A" && ch <= "Z") {
        goals.push({ color: ch.toLowerCase(), row: row, col: col });
      }
    });
  });

  overlayEl.classList.add("hidden");
  buildBoard();
  updateStatus();
  updateSolutionText();
  buildLevelSelect();
}

function fitCellSize() {
  const available = Math.min(window.innerWidth - 24, 520);
  const size = Math.floor(available / width);
  document.documentElement.style.setProperty("--cell", Math.min(64, size) + "px");
}

function buildBoard() {
  fitCellSize();
  boardEl.innerHTML = "";
  boardEl.style.gridTemplateColumns = "repeat(" + width + ", var(--cell))";

  for (let row = 0; row < height; row++) {
    for (let col = 0; col < width; col++) {
      const cell = document.createElement("div");
      cell.className = "cell";

      if (walls.has(key(row, col))) {
        cell.classList.add("wall");
      }

      const goal = goals.find(function (g) {
        return g.row === row && g.col === col;
      });
      if (goal) {
        cell.classList.add("goal", "color-" + goal.color);
        cell.innerHTML = "<span>" + SYMBOLS[goal.color] + "</span>";
      }

      boardEl.appendChild(cell);
    }
  }

  stones.forEach(function (stone) {
    const el = document.createElement("div");
    el.className = "stone color-" + stone.color;
    el.innerHTML = "<div class=\"stone-inner\">" + SYMBOLS[stone.color] + "</div>";
    stone.el = el;
    boardEl.appendChild(el);
    placeStone(stone, 0);
  });

  updateDone();
}

function placeStone(stone, distance) {
  const duration = distance ? 0.08 + 0.05 * distance : 0;
  stone.el.style.transitionDuration = duration + "s";
  stone.el.style.transform =
    "translate(calc(" + stone.col + " * var(--cell)), calc(" + stone.row + " * var(--cell)))";
}

function isFree(row, col, occupied) {
  if (row < 0 || col < 0 || row >= height || col >= width) {
    return false;
  }
  return !walls.has(key(row, col)) && !occupied.has(key(row, col));
}

function slide(direction) {
  const dr = DIRECTIONS[direction][0];
  const dc = DIRECTIONS[direction][1];
  const occupied = new Set(stones.map(function (s) {
    return key(s.row, s.col);
  }));
  const order = stones.slice().sort(function (a, b) {
    return (b.row * dr + b.col * dc) - (a.row * dr + a.col * dc);
  });
  const result = [];
  let changed = false;

  order.forEach(function (stone) {
    occupied.delete(key(stone.row, stone.col));
    let row = stone.row;
    let col = stone.col;

    while (isFree(row + dr, col + dc, occupied)) {
      row += dr;
      col += dc;
    }

    occupied.add(key(row, col));
    result.push({ stone: stone, row: row, col: col });
    if (row !== stone.row || col !== stone.col) {
      changed = true;
    }
  });

  return changed ? result : null;
}

function snapshot() {
  return stones.map(function (s) {
    return { row: s.row, col: s.col };
  });
}

function move(direction, fromSolution) {
  if (solved || (playing && !fromSolution)) {
    return;
  }

  const result = slide(direction);
  if (!result) {
    return;
  }

  history.push(snapshot());
  result.forEach(function (item) {
    const distance = Math.abs(item.row - item.stone.row) + Math.abs(item.col - item.stone.col);
    item.stone.row = item.row;
    item.stone.col = item.col;
    placeStone(item.stone, distance);
  });

  moves++;
  updateDone();
  updateStatus();

  if (isSolved()) {
    solved = true;
    setTimeout(showWin, 450);
  }
}

function undo() {
  if (solved || playing || history.length === 0) {
    return;
  }

  const previous = history.pop();
  stones.forEach(function (stone, index) {
    const distance = Math.abs(previous[index].row - stone.row) + Math.abs(previous[index].col - stone.col);
    stone.row = previous[index].row;
    stone.col = previous[index].col;
    placeStone(stone, distance);
  });

  moves--;
  updateDone();
  updateStatus();
}

function isSolved() {
  return goals.every(function (goal) {
    return stones.some(function (s) {
      return s.row === goal.row && s.col === goal.col && s.color === goal.color;
    });
  });
}

function updateDone() {
  stones.forEach(function (stone) {
    const onGoal = goals.some(function (g) {
      return g.row === stone.row && g.col === stone.col && g.color === stone.color;
    });
    stone.el.classList.toggle("done", onGoal);
  });
}

function updateStatus() {
  levelLabel.textContent = "Úroveň " + (levelIndex + 1) + " / " + LEVELS.length;
  movesLabel.textContent = "Tahy: " + moves;
  parLabel.textContent = "Cíl: " + LEVELS[levelIndex].par;
}

function countStars(count, par) {
  if (count <= par) {
    return 3;
  }
  return count <= par + 2 ? 2 : 1;
}

function showWin() {
  const par = LEVELS[levelIndex].par;

  if (assisted) {
    starsEl.textContent = "";
    overlayText.textContent = "Ukázka řešení dokončena (" + moves + " tahů)";
  } else {
    const stars = countStars(moves, par);
    const best = progress.best[levelIndex];

    if (!best || moves < best) {
      progress.best[levelIndex] = moves;
    }
    progress.unlocked = Math.max(progress.unlocked, Math.min(levelIndex + 1, LEVELS.length - 1));
    saveProgress();

    starsEl.textContent = "★".repeat(stars) + "☆".repeat(3 - stars);
    overlayText.textContent = "Tahy: " + moves + " (cíl " + par + ")";
  }

  document.getElementById("next-btn").style.display =
    levelIndex < LEVELS.length - 1 ? "" : "none";
  overlayEl.classList.remove("hidden");
  buildLevelSelect();
}

function buildLevelSelect() {
  levelSelectEl.innerHTML = "";

  LEVELS.forEach(function (level, index) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = index + 1;
    button.disabled = index > progress.unlocked;
    button.classList.toggle("current", index === levelIndex);
    button.classList.toggle("solved", progress.best[index] !== undefined);
    button.addEventListener("click", function () {
      loadLevel(index);
    });
    levelSelectEl.appendChild(button);
  });
}

function isSolutionEnabled() {
  const params = new URLSearchParams(window.location.search);
  return params.get("reseni") === SOLUTION_PASSWORD;
}

function stopSolution() {
  clearInterval(solutionTimer);
  solutionTimer = null;
  playing = false;
}

function playSolution() {
  const letters = LEVELS[levelIndex].solution.split("");
  let step = 0;

  loadLevel(levelIndex);
  assisted = true;
  playing = true;

  solutionTimer = setInterval(function () {
    if (step >= letters.length) {
      stopSolution();
      return;
    }

    move(DIRECTION_BY_LETTER[letters[step]], true);
    step++;
  }, SOLUTION_DELAY);
}

function updateSolutionText() {
  if (!solutionTextEl) {
    return;
  }

  solutionTextEl.textContent = LEVELS[levelIndex].solution
    .split("")
    .map(function (letter) {
      return ARROW_BY_LETTER[letter];
    })
    .join(" ");
}

function setupSolutionTools() {
  if (!isSolutionEnabled()) {
    return;
  }

  const panel = document.createElement("div");
  panel.className = "solution-panel";
  panel.style.margin = "0 0 12px";

  const button = document.createElement("button");
  button.type = "button";
  button.textContent = "Ukázat řešení";
  button.addEventListener("click", playSolution);

  solutionTextEl = document.createElement("p");
  solutionTextEl.style.fontSize = "1.3rem";
  solutionTextEl.style.letterSpacing = "2px";
  solutionTextEl.style.margin = "8px 0 0";

  panel.appendChild(button);
  panel.appendChild(solutionTextEl);
  document.querySelector(".controls").insertAdjacentElement("afterend", panel);
}

document.addEventListener("keydown", function (event) {
  const keys = {
    ArrowUp: "up",
    ArrowDown: "down",
    ArrowLeft: "left",
    ArrowRight: "right",
    w: "up",
    s: "down",
    a: "left",
    d: "right"
  };
  const name = event.key.length === 1 ? event.key.toLowerCase() : event.key;

  if (keys[name]) {
    event.preventDefault();
    move(keys[name]);
  } else if (name === "z") {
    undo();
  } else if (name === "r") {
    loadLevel(levelIndex);
  }
});

let touchStart = null;

boardEl.addEventListener("pointerdown", function (event) {
  touchStart = { x: event.clientX, y: event.clientY };
});

boardEl.addEventListener("pointerup", function (event) {
  if (!touchStart) {
    return;
  }

  const dx = event.clientX - touchStart.x;
  const dy = event.clientY - touchStart.y;
  touchStart = null;

  if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) {
    return;
  }

  if (Math.abs(dx) > Math.abs(dy)) {
    move(dx > 0 ? "right" : "left");
  } else {
    move(dy > 0 ? "down" : "up");
  }
});

document.getElementById("undo-btn").addEventListener("click", undo);
document.getElementById("restart-btn").addEventListener("click", function () {
  loadLevel(levelIndex);
});
document.getElementById("next-btn").addEventListener("click", function () {
  loadLevel(Math.min(levelIndex + 1, LEVELS.length - 1));
});
window.addEventListener("resize", fitCellSize);

setupSolutionTools();
loadLevel(levelIndex);
