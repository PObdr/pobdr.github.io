const COLOR_LETTERS = ["a", "b", "c", "d", "e"];
const LETTER_DIRECTIONS = [
  { letter: "U", dr: -1, dc: 0 },
  { letter: "D", dr: 1, dc: 0 },
  { letter: "L", dr: 0, dc: -1 },
  { letter: "R", dr: 0, dc: 1 }
];
const MAX_ATTEMPTS = 200;
const MAX_BFS_STATES = 60000;
const WORK_BUDGET = 150000;

let workDone = 0;

function createRng(seed) {
  let state = seed >>> 0;

  return function () {
    state = (state + 0x6D2B79F5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function normalizeLevelId(value) {
  return String(value).trim().replace(/^0+(?=\d)/, "");
}

function levelSeed(id) {
  if (id.length <= 6) {
    return (Number(id) * 7919 + 104729) >>> 0;
  }

  let hash = 2166136261;

  for (let i = 0; i < id.length; i++) {
    hash = Math.imul(hash ^ id.charCodeAt(i), 16777619);
  }

  return (hash ^ (hash >>> 15)) >>> 0;
}

function levelConfig(n) {
  const growth = n > 40 ? Math.log2(n / 40) : 0;
  const extraSize = Math.min(Math.floor(growth / 2), 3);
  const height = 5 + (n >= 10 ? 1 : 0) + (n >= 30 ? 1 : 0) + extraSize;
  const width = 6 + (n >= 6 ? 1 : 0) + (n >= 20 ? 1 : 0) + extraSize;
  const interior = (height - 2) * (width - 2);
  const baseStones = n < 6 ? 1 : (n < 16 ? 2 : 3);

  return {
    width: width,
    height: height,
    stoneCount: baseStones + Math.min(Math.floor(growth / 2.5), 2),
    wallCount: Math.min(3 + Math.floor(n / 4) + Math.floor(growth * 1.5), Math.floor(interior * 0.3)),
    targetMoves: Math.min(2 + Math.floor(n / 2.5), 14) + Math.min(Math.floor(growth * 1.2), 6),
    scrambleMoves: 6 + Math.min(Math.floor(n / 3), 12) + Math.min(Math.floor(growth * 3), 24)
  };
}

function slidePositions(positions, direction, width, height, isWall) {
  const count = positions.length;
  const step = direction.dr * width + direction.dc;
  const blocked = new Uint8Array(isWall);
  const result = positions.slice();
  const order = [];
  let changed = false;

  for (let i = 0; i < count; i++) {
    blocked[positions[i]] = 1;
    order.push(i);
  }

  for (let i = 1; i < count; i++) {
    const current = order[i];
    let j = i - 1;

    while (j >= 0 && (positions[order[j]] - positions[current]) * step < 0) {
      order[j + 1] = order[j];
      j--;
    }
    order[j + 1] = current;
  }

  for (let k = 0; k < count; k++) {
    const index = order[k];
    let pos = positions[index];

    blocked[pos] = 0;
    while (!blocked[pos + step]) {
      pos += step;
    }
    blocked[pos] = 1;

    if (pos !== positions[index]) {
      changed = true;
    }
    result[index] = pos;
  }

  return changed ? result : null;
}

function encodePositions(positions, cells) {
  let code = 0;

  for (let i = 0; i < positions.length; i++) {
    code = code * cells + positions[i];
  }

  return code;
}

function solvePositions(start, goal, width, height, isWall) {
  const cells = width * height;
  const goalCode = encodePositions(goal, cells);
  const startCode = encodePositions(start, cells);

  if (startCode === goalCode) {
    return "";
  }

  const nodes = [start];
  const parents = [-1];
  const letters = [""];
  const seen = new Set([startCode]);

  for (let head = 0; head < nodes.length; head++) {
    for (let d = 0; d < LETTER_DIRECTIONS.length; d++) {
      const next = slidePositions(nodes[head], LETTER_DIRECTIONS[d], width, height, isWall);
      if (!next) {
        continue;
      }

      const code = encodePositions(next, cells);
      if (seen.has(code)) {
        continue;
      }
      seen.add(code);
      nodes.push(next);
      parents.push(head);
      letters.push(LETTER_DIRECTIONS[d].letter);

      if (code === goalCode) {
        let path = "";
        let cursor = nodes.length - 1;
        while (parents[cursor] !== -1) {
          path = letters[cursor] + path;
          cursor = parents[cursor];
        }
        workDone += nodes.length;
        return path;
      }

      if (nodes.length > MAX_BFS_STATES) {
        workDone += nodes.length;
        return null;
      }
    }
  }

  workDone += nodes.length;
  return null;
}

function shuffle(list, rng) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = list[i];
    list[i] = list[j];
    list[j] = tmp;
  }
}

function buildMap(config, isWall, starts, goals) {
  const rows = [];

  for (let row = 0; row < config.height; row++) {
    let line = "";
    for (let col = 0; col < config.width; col++) {
      const pos = row * config.width + col;
      let ch = isWall[pos] ? "#" : ".";
      const startIndex = starts.indexOf(pos);
      const goalIndex = goals.indexOf(pos);

      if (startIndex !== -1) {
        ch = COLOR_LETTERS[startIndex];
      } else if (goalIndex !== -1) {
        ch = COLOR_LETTERS[goalIndex].toUpperCase();
      }
      line += ch;
    }
    rows.push(line);
  }

  return rows;
}

function tryGenerate(config, rng) {
  const width = config.width;
  const height = config.height;
  const isWall = new Uint8Array(width * height);
  const cells = [];

  for (let row = 0; row < height; row++) {
    for (let col = 0; col < width; col++) {
      const pos = row * width + col;
      if (row === 0 || col === 0 || row === height - 1 || col === width - 1) {
        isWall[pos] = 1;
      } else {
        cells.push(pos);
      }
    }
  }

  shuffle(cells, rng);
  cells.slice(0, config.wallCount).forEach(function (pos) {
    isWall[pos] = 1;
  });

  const starts = cells.slice(config.wallCount, config.wallCount + config.stoneCount);
  let goals = starts.slice();
  let lastDirection = -1;

  for (let i = 0; i < config.scrambleMoves; i++) {
    let d = Math.floor(rng() * 4);
    if (d === lastDirection) {
      d = (d + 1) % 4;
    }
    lastDirection = d;

    const next = slidePositions(goals, LETTER_DIRECTIONS[d], width, height, isWall);
    if (next) {
      goals = next;
    }
  }

  const overlaps = goals.some(function (pos) {
    return starts.indexOf(pos) !== -1;
  });
  if (overlaps) {
    return null;
  }

  const solution = solvePositions(starts, goals, width, height, isWall);
  if (solution === null) {
    return null;
  }

  return {
    map: buildMap(config, isWall, starts, goals),
    par: solution.length,
    solution: solution
  };
}

function generateLevel(levelId) {
  const id = normalizeLevelId(levelId);
  const config = levelConfig(Number(id));
  const rng = createRng(levelSeed(id));
  let best = null;

  workDone = 0;

  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const level = tryGenerate(config, rng);

    if (!level) {
      continue;
    }
    if (!best || level.par > best.par) {
      best = level;
    }
    if (level.par >= config.targetMoves) {
      break;
    }
    if (best && workDone > WORK_BUDGET) {
      break;
    }
  }

  return best || {
    map: [
      "#######",
      "#a....#",
      "#.....#",
      "#....A#",
      "#######"
    ],
    par: 2,
    solution: "DR"
  };
}
