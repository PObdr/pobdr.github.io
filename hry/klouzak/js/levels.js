const COLOR_LETTERS = ["a", "b", "c"];
const LETTER_DIRECTIONS = [
  { letter: "U", dr: -1, dc: 0 },
  { letter: "D", dr: 1, dc: 0 },
  { letter: "L", dr: 0, dc: -1 },
  { letter: "R", dr: 0, dc: 1 }
];
const MAX_ATTEMPTS = 200;
const MAX_BFS_STATES = 40000;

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
  const height = 5 + (n >= 10 ? 1 : 0) + (n >= 30 ? 1 : 0);
  const width = 6 + (n >= 6 ? 1 : 0) + (n >= 20 ? 1 : 0);
  const interior = (height - 2) * (width - 2);

  return {
    width: width,
    height: height,
    stoneCount: n < 6 ? 1 : (n < 16 ? 2 : 3),
    wallCount: Math.min(3 + Math.floor(n / 4), Math.floor(interior * 0.3)),
    targetMoves: Math.min(2 + Math.floor(n / 2.5), 14),
    scrambleMoves: 6 + Math.min(Math.floor(n / 3), 12)
  };
}

function slidePositions(positions, direction, width, height, isWall) {
  const dr = direction.dr;
  const dc = direction.dc;
  const occupied = new Uint8Array(width * height);
  const result = positions.slice();
  let changed = false;

  positions.forEach(function (pos) {
    occupied[pos] = 1;
  });

  const order = positions.map(function (pos, index) {
    return index;
  }).sort(function (i, j) {
    const pi = Math.floor(positions[i] / width) * dr + (positions[i] % width) * dc;
    const pj = Math.floor(positions[j] / width) * dr + (positions[j] % width) * dc;
    return pj - pi;
  });

  order.forEach(function (index) {
    let row = Math.floor(result[index] / width);
    let col = result[index] % width;
    occupied[result[index]] = 0;

    while (true) {
      const nextRow = row + dr;
      const nextCol = col + dc;
      if (nextRow < 0 || nextCol < 0 || nextRow >= height || nextCol >= width) {
        break;
      }
      const nextPos = nextRow * width + nextCol;
      if (isWall[nextPos] || occupied[nextPos]) {
        break;
      }
      row = nextRow;
      col = nextCol;
    }

    const finalPos = row * width + col;
    occupied[finalPos] = 1;
    if (finalPos !== result[index]) {
      changed = true;
    }
    result[index] = finalPos;
  });

  return changed ? result : null;
}

function solvePositions(start, goal, width, height, isWall) {
  const goalKey = goal.join(",");
  const nodes = [{ positions: start, parent: -1, letter: "" }];
  const seen = new Set([start.join(",")]);

  if (start.join(",") === goalKey) {
    return "";
  }

  for (let head = 0; head < nodes.length; head++) {
    for (let d = 0; d < LETTER_DIRECTIONS.length; d++) {
      const next = slidePositions(nodes[head].positions, LETTER_DIRECTIONS[d], width, height, isWall);
      if (!next) {
        continue;
      }

      const key = next.join(",");
      if (seen.has(key)) {
        continue;
      }
      seen.add(key);
      nodes.push({ positions: next, parent: head, letter: LETTER_DIRECTIONS[d].letter });

      if (key === goalKey) {
        let path = "";
        let cursor = nodes.length - 1;
        while (nodes[cursor].parent !== -1) {
          path = nodes[cursor].letter + path;
          cursor = nodes[cursor].parent;
        }
        return path;
      }

      if (nodes.length > MAX_BFS_STATES) {
        return null;
      }
    }
  }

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
