const SYMBOLS = {
  a: "●",
  b: "▲",
  c: "■",
  d: "◆",
  e: "★"
};
const STORAGE_KEY = "klouzak-progress-v2";
const THEME_KEY = "klouzak-theme";
const THEME_MODES = ["auto", "light", "dark"];
const THEME_LABELS = {
  auto: "Motiv: automaticky podle prohlížeče (klikni pro změnu)",
  light: "Motiv: světlý (klikni pro změnu)",
  dark: "Motiv: tmavý (klikni pro změnu)"
};
const THEME_ICONS = {
  auto: svgIcon("<path d=\"M12 8a4 4 0 0 0 0 8\"/><path d=\"M2 12h2\"/><path d=\"m4.93 4.93 1.41 1.41\"/><path d=\"m6.34 17.66-1.41 1.41\"/><path d=\"M12 3a9 9 0 0 1 0 18a14 14 0 0 0 0-18z\"/>"),
  light: svgIcon("<circle cx=\"12\" cy=\"12\" r=\"4\"/><path d=\"M12 2v2\"/><path d=\"M12 20v2\"/><path d=\"m4.93 4.93 1.41 1.41\"/><path d=\"m17.66 17.66 1.41 1.41\"/><path d=\"M2 12h2\"/><path d=\"M20 12h2\"/><path d=\"m6.34 17.66-1.41 1.41\"/><path d=\"m19.07 4.93-1.41 1.41\"/>"),
  dark: svgIcon("<path d=\"M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z\"/>")
};
const PLAY_ICON = svgIcon("<polygon points=\"6 3 20 12 6 21 6 3\"/>");
const PREVIOUS_ICON = svgIcon("<path d=\"M19 12H5\"/><path d=\"m12 19-7-7 7-7\"/>");
const NEXT_ICON = svgIcon("<path d=\"M5 12h14\"/><path d=\"m12 5 7 7-7 7\"/>");

function svgIcon(content) {
  return "<svg viewBox=\"0 0 24 24\" aria-hidden=\"true\">" + content + "</svg>";
}
const SECRET_WINDOW = 10000;
const SOLUTION_DELAY = 800;
const HISTOGRAM_LABELS = ["Optimum", "+1 tah", "+2 tahy", "+3 tahy", "+4 a více"];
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
const overlayTitle = document.getElementById("overlay-title");
const overlayText = document.getElementById("overlay-text");
const summaryEl = document.getElementById("summary");
const histogramEl = document.getElementById("histogram");
const nextButton = document.getElementById("next-btn");
const closeButton = document.getElementById("close-btn");
const retryButton = document.getElementById("retry-btn");
const themeButton = document.getElementById("theme-btn");
const titleEl = document.querySelector(".top h1");
const levelLabel = document.getElementById("level-label");
const movesLabel = document.getElementById("moves-label");
const parLabel = document.getElementById("par-label");

let progress = loadProgress();
let levelNumber = progress.level;
let currentLevel = null;
let cellSize = 56;
let prefetched = null;
let prefetchTimer = null;
let width = 0;
let height = 0;
let walls = new Set();
let goals = [];
let stones = [];
let history = [];
let moves = 0;
let solved = false;
let pendingDifference = null;
let playing = false;
let assisted = false;
let solutionTimer = null;
let secretMode = false;
let secretStage = 0;
let secretDeadline = 0;
let secretPanel = null;
let levelInput = null;
let solutionTextEl = null;

function loadProgress() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved && saved.results && /^\d+$/.test(String(saved.level))) {
      saved.level = String(saved.level);
      return saved;
    }
  } catch (error) {
    // Poškozená data ignorujeme.
  }
  return { level: "1", results: {}, skipped: 0 };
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

function incrementDecimal(value) {
  const digits = value.split("");
  let index = digits.length - 1;

  while (index >= 0) {
    if (digits[index] === "9") {
      digits[index] = "0";
      index--;
    } else {
      digits[index] = String(Number(digits[index]) + 1);
      return digits.join("");
    }
  }

  return "1" + digits.join("");
}

function decrementDecimal(value) {
  const digits = value.split("");
  let index = digits.length - 1;

  while (digits[index] === "0") {
    digits[index] = "9";
    index--;
  }

  digits[index] = String(Number(digits[index]) - 1);
  return digits.join("").replace(/^0+(?=\d)/, "");
}

function compareDecimal(a, b) {
  if (a.length !== b.length) {
    return a.length < b.length ? -1 : 1;
  }
  if (a === b) {
    return 0;
  }
  return a < b ? -1 : 1;
}

function maxDecimal(a, b) {
  return compareDecimal(a, b) >= 0 ? a : b;
}

function takeLevel(id) {
  if (prefetched && prefetched.id === id) {
    const level = prefetched.level;
    prefetched = null;
    return level;
  }

  return generateLevel(id);
}

function schedulePrefetch() {
  const idle = window.requestIdleCallback || function (callback) {
    return setTimeout(callback, 0);
  };

  clearTimeout(prefetchTimer);
  prefetchTimer = setTimeout(function () {
    idle(function () {
      const nextId = incrementDecimal(levelNumber);

      if (!prefetched || prefetched.id !== nextId) {
        prefetched = { id: nextId, level: generateLevel(nextId) };
      }
    });
  }, 800);
}

function loadLevel(number) {
  stopSolution();
  levelNumber = number;
  currentLevel = takeLevel(number);
  height = currentLevel.map.length;
  width = currentLevel.map[0].length;
  walls = new Set();
  goals = [];
  stones = [];
  history = [];
  moves = 0;
  solved = false;
  assisted = false;
  pendingDifference = null;

  currentLevel.map.forEach(function (line, row) {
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
  updateSecretPanel();
  schedulePrefetch();
}

function fitCellSize() {
  const area = boardEl.parentElement;
  const sizeByWidth = Math.floor(area.clientWidth / width);
  const sizeByHeight = Math.floor(area.clientHeight / height);
  cellSize = Math.max(20, Math.min(64, sizeByWidth, sizeByHeight));
  document.documentElement.style.setProperty("--cell", cellSize + "px");

  stones.forEach(function (stone) {
    if (stone.el) {
      placeStone(stone, 0);
    }
  });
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
  const duration = distance ? 0.16 + 0.06 * distance : 0;
  stone.el.style.transitionDuration = duration + "s";
  stone.el.style.transform =
    "translate3d(" + (stone.col * cellSize) + "px, " + (stone.row * cellSize) + "px, 0)";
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

function isOverlayOpen() {
  return !overlayEl.classList.contains("hidden");
}

function move(direction, fromSolution) {
  if (solved || isOverlayOpen() || (playing && !fromSolution)) {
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
  if (solved || playing || isOverlayOpen() || history.length === 0) {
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
  levelLabel.textContent = "Úroveň " + levelNumber;
  movesLabel.textContent = "Tahy: " + moves;
  parLabel.textContent = "Optimum: " + currentLevel.par;
}

function computeStats(preview) {
  const buckets = [0, 0, 0, 0, 0];
  let total = 0;

  Object.keys(progress.results).forEach(function (levelKey) {
    const difference = progress.results[levelKey];
    buckets[Math.min(difference, buckets.length - 1)]++;
    total++;
  });

  if (preview !== null) {
    buckets[Math.min(preview, buckets.length - 1)]++;
    total++;
  }

  return { buckets: buckets, total: total };
}

function renderStats(highlight, preview) {
  const stats = computeStats(preview);
  const maxCount = Math.max.apply(null, stats.buckets.concat([1]));
  const optimalShare = stats.total ? Math.round(stats.buckets[0] / stats.total * 100) : 0;

  summaryEl.innerHTML =
    "<div><strong>" + stats.total + "</strong><span>dokončeno</span></div>" +
    "<div><strong>" + optimalShare + " %</strong><span>na optimum</span></div>" +
    "<div><strong>" + progress.skipped + "</strong><span>přeskočeno</span></div>";

  histogramEl.innerHTML = "";
  stats.buckets.forEach(function (count, index) {
    const row = document.createElement("div");
    row.className = "hist-row";

    const label = document.createElement("span");
    label.className = "hist-label";
    label.textContent = HISTOGRAM_LABELS[index];

    const track = document.createElement("div");
    track.className = "hist-track";

    const bar = document.createElement("div");
    bar.className = "hist-bar";
    bar.classList.toggle("highlight", index === highlight);
    bar.style.width = Math.max(8, Math.round(count / maxCount * 100)) + "%";
    bar.textContent = count;

    track.appendChild(bar);
    row.appendChild(label);
    row.appendChild(track);
    histogramEl.appendChild(row);
  });
}

function showOverlay(options) {
  overlayTitle.textContent = options.title;
  overlayText.textContent = options.text;
  nextButton.style.display = options.showNext ? "" : "none";
  retryButton.style.display = options.showRetry ? "" : "none";
  closeButton.style.display = options.showNext ? "none" : "";
  renderStats(options.highlight, options.preview === undefined ? null : options.preview);
  overlayEl.classList.remove("hidden");
}

function showWin() {
  const par = currentLevel.par;

  if (assisted || secretMode) {
    showOverlay({
      title: assisted ? "Ukázka řešení" : "Tajný režim",
      text: "Dokončeno za " + moves + " tahů. Do statistik se nezapočítá.",
      highlight: -1,
      showNext: true,
      showRetry: false
    });
    return;
  }

  const difference = Math.max(0, moves - par);
  pendingDifference = difference;

  const text = difference === 0
    ? "Optimum! " + moves + " tahů."
    : moves + " tahů (optimum " + par + "). Zopakováním se výsledek nezapočítá.";
  showOverlay({
    title: "Hotovo!",
    text: text,
    highlight: Math.min(difference, HISTOGRAM_LABELS.length - 1),
    preview: difference,
    showNext: true,
    showRetry: difference > 0
  });
}

function commitResult() {
  if (pendingDifference === null) {
    return;
  }

  const previous = progress.results[levelNumber];

  if (previous === undefined || pendingDifference < previous) {
    progress.results[levelNumber] = pendingDifference;
  }
  progress.level = maxDecimal(progress.level, incrementDecimal(levelNumber));
  pendingDifference = null;
  saveProgress();
}

function goNext() {
  commitResult();
  loadLevel(incrementDecimal(levelNumber));
}

function retryLevel() {
  pendingDifference = null;
  loadLevel(levelNumber);
}

function showStats() {
  if (playing) {
    return;
  }
  showOverlay({
    title: "Statistiky",
    text: "",
    highlight: -1,
    showNext: false,
    showRetry: false
  });
}

function skipLevel() {
  if (playing || isOverlayOpen()) {
    return;
  }

  if (!secretMode) {
    if (progress.results[levelNumber] === undefined) {
      progress.skipped++;
    }
    progress.level = maxDecimal(progress.level, incrementDecimal(levelNumber));
    saveProgress();
  }
  loadLevel(incrementDecimal(levelNumber));
}

function stopSolution() {
  clearInterval(solutionTimer);
  solutionTimer = null;
  playing = false;
}

function playSolution() {
  if (isOverlayOpen()) {
    return;
  }

  const letters = currentLevel.solution.split("");
  let step = 0;

  loadLevel(levelNumber);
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

function makeIconButton(title, icon, handler) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "icon-btn";
  button.title = title;
  button.setAttribute("aria-label", title);
  button.innerHTML = icon;
  button.addEventListener("click", handler);
  return button;
}

function goToLevel(text) {
  const trimmed = String(text).trim();

  if (!/^\d+$/.test(trimmed)) {
    return;
  }

  const levelId = trimmed.replace(/^0+(?=\d)/, "");

  if (levelId !== "0") {
    loadLevel(levelId);
  }
}

function updateSecretPanel() {
  if (!secretPanel) {
    return;
  }

  levelInput.value = levelNumber;
  solutionTextEl.textContent = currentLevel.solution
    .split("")
    .map(function (letter) {
      return ARROW_BY_LETTER[letter];
    })
    .join(" ");
}

function buildSecretPanel() {
  secretPanel = document.createElement("div");
  secretPanel.className = "secret-panel";

  levelInput = document.createElement("input");
  levelInput.type = "text";
  levelInput.inputMode = "numeric";
  levelInput.pattern = "[0-9]*";
  levelInput.autocomplete = "off";
  levelInput.title = "Číslo úrovně (potvrď klávesou Enter)";
  levelInput.setAttribute("aria-label", "Číslo úrovně");
  levelInput.addEventListener("change", function () {
    goToLevel(levelInput.value);
    levelInput.value = levelNumber;
  });

  solutionTextEl = document.createElement("p");
  solutionTextEl.className = "secret-solution";

  secretPanel.appendChild(makeIconButton("Předchozí úroveň", PREVIOUS_ICON, function () {
    if (levelNumber !== "1") {
      loadLevel(decrementDecimal(levelNumber));
    }
  }));
  secretPanel.appendChild(levelInput);
  secretPanel.appendChild(makeIconButton("Další úroveň", NEXT_ICON, function () {
    loadLevel(incrementDecimal(levelNumber));
  }));
  secretPanel.appendChild(makeIconButton("Ukázat řešení", PLAY_ICON, playSolution));
  secretPanel.appendChild(solutionTextEl);

  document.querySelector(".controls").insertAdjacentElement("afterend", secretPanel);
}

function toggleSecretMode() {
  if (secretMode) {
    secretMode = false;
    secretPanel.remove();
    secretPanel = null;
    levelInput = null;
    solutionTextEl = null;
    loadLevel(progress.level);
    return;
  }

  secretMode = true;
  buildSecretPanel();
  updateSecretPanel();
  fitCellSize();
}

function tappedCorner(event) {
  const rect = boardEl.getBoundingClientRect();
  const x = event.clientX - rect.left;
  const y = event.clientY - rect.top;

  if (x < 0 || y < 0 || x >= rect.width || y >= rect.height) {
    return null;
  }

  return {
    row: Math.floor(y / (rect.height / height)),
    col: Math.floor(x / (rect.width / width))
  };
}

function handleSecretTap(event) {
  const now = Date.now();

  if (event.target === titleEl) {
    secretStage = 1;
    secretDeadline = now + SECRET_WINDOW;
    return;
  }

  if (secretStage === 0) {
    return;
  }

  const corners = [
    { row: 0, col: 0 },
    { row: 0, col: width - 1 },
    { row: height - 1, col: width - 1 },
    { row: height - 1, col: 0 }
  ];
  const expected = corners[secretStage - 1];
  const tapped = tappedCorner(event);

  if (now > secretDeadline || !tapped || tapped.row !== expected.row || tapped.col !== expected.col) {
    secretStage = 0;
    return;
  }

  secretStage++;
  if (secretStage === corners.length + 1) {
    secretStage = 0;
    toggleSecretMode();
  }
}

function loadTheme() {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (THEME_MODES.indexOf(saved) !== -1) {
      return saved;
    }
  } catch (error) {
    // Ukládání může být zakázané.
  }
  return "auto";
}

function applyTheme(mode) {
  if (mode === "auto") {
    document.documentElement.removeAttribute("data-theme");
  } else {
    document.documentElement.setAttribute("data-theme", mode);
  }

  themeButton.innerHTML = THEME_ICONS[mode];
  themeButton.title = THEME_LABELS[mode];
  themeButton.setAttribute("aria-label", THEME_LABELS[mode]);
}

function cycleTheme() {
  const current = loadTheme();
  const next = THEME_MODES[(THEME_MODES.indexOf(current) + 1) % THEME_MODES.length];

  try {
    localStorage.setItem(THEME_KEY, next);
  } catch (error) {
    // Ukládání může být zakázané.
  }
  applyTheme(next);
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

  if (event.target.tagName === "INPUT") {
    return;
  }

  if (isOverlayOpen()) {
    if (name === "Enter" && nextButton.style.display !== "none") {
      goNext();
    } else if (name === "r" && retryButton.style.display !== "none") {
      retryLevel();
    } else if (name === "Escape" && closeButton.style.display !== "none") {
      overlayEl.classList.add("hidden");
    }
    return;
  }

  if (keys[name]) {
    event.preventDefault();
    move(keys[name]);
  } else if (name === "z") {
    undo();
  } else if (name === "r") {
    loadLevel(levelNumber);
  }
});

let touchStart = null;

document.addEventListener("pointerdown", function (event) {
  if (isOverlayOpen() || event.target.closest("button, input")) {
    touchStart = null;
    return;
  }

  touchStart = { x: event.clientX, y: event.clientY };
});

document.addEventListener("pointerup", function (event) {
  if (!touchStart) {
    return;
  }

  const dx = event.clientX - touchStart.x;
  const dy = event.clientY - touchStart.y;
  touchStart = null;

  if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) {
    handleSecretTap(event);
    return;
  }

  if (Math.abs(dx) > Math.abs(dy)) {
    move(dx > 0 ? "right" : "left");
  } else {
    move(dy > 0 ? "down" : "up");
  }
});

document.addEventListener("pointercancel", function () {
  touchStart = null;
});

document.getElementById("undo-btn").addEventListener("click", undo);
document.getElementById("restart-btn").addEventListener("click", function () {
  loadLevel(levelNumber);
});
document.getElementById("skip-btn").addEventListener("click", skipLevel);
document.getElementById("stats-btn").addEventListener("click", showStats);
nextButton.addEventListener("click", goNext);
retryButton.addEventListener("click", retryLevel);
closeButton.addEventListener("click", function () {
  overlayEl.classList.add("hidden");
});
themeButton.addEventListener("click", cycleTheme);
window.addEventListener("resize", fitCellSize);

applyTheme(loadTheme());
loadLevel(levelNumber);
