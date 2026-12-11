import { GEO, KINDS } from './config.js';
import { rowY, trackStart, trackEnd, stopX, posAt, pathFrom } from './geometry.js';
import { fmtTime } from './time.js';
import { drawVehicle } from './vehicles.js';
import { boardValues, currentDelay, delayLevel } from './timetable.js';

const CROSSING_LABELS = {
  open: 'otevřen',
  warning: 'výstraha',
  closing: 'zavírá se',
  closed: 'zavřen',
  opening: 'otevírá se'
};

const CROSSING_ACTIVE = ['warning', 'closing', 'closed'];
const BOARD_COLUMNS = 7;
const DELAY_COLUMN = 6;

function byId(id) {
  return document.getElementById(id);
}

function svgLine(x1, y1, x2, y2) {
  return '<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" stroke="#9aa0a6" stroke-width="4" stroke-linecap="round"/>';
}

function lamp(x, y, green) {
  return '<circle cx="' + x + '" cy="' + y + '" r="6" fill="' + (green ? '#2ecc71' : '#e74c3c') + '" stroke="#000"/>';
}

function hitRect(attr, x, y, w, h) {
  return '<rect ' + attr + ' x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="transparent" style="cursor:pointer"/>';
}

// Text jako řada klopných znaků pragotronu.
function flapText(text) {
  return Array.from(text).map((ch) => {
    return '<span class="ch">' + (ch === ' ' ? '&nbsp;' : ch) + '</span>';
  }).join('');
}

// Pohled: vykresluje stav modelu do SVG a ovládacího panelu.
export class View {
  constructor() {
    this.board = [];
    this.logCount = -1;
  }

  /* ---------- Menu a výsledky ---------- */

  renderMenu(stations) {
    byId('stationList').innerHTML = stations.map((s, i) => {
      return '<label class="stationCard">' +
        '<input type="radio" name="st" value="' + s.id + '"' + (i === 0 ? ' checked' : '') + '>' +
        '<strong>' + s.name + '</strong><br>' + s.description +
        '</label>';
    }).join('');
  }

  selectedStationId() {
    return document.querySelector('input[name="st"]:checked').value;
  }

  showMenu(visible) {
    byId('overlay').classList.toggle('hidden', !visible);
  }

  showResults(game) {
    const rows = game.records.map((r) => {
      return '<tr><td>' + r.no + '</td><td>' + Math.round(r.delay / 6) / 10 + ' min</td><td>' + r.pts + '</td></tr>';
    }).join('');

    byId('resultsBody').innerHTML =
      '<p>Celkem bodů: <strong>' + game.totalScore() + '</strong> (z ' + game.trains.length * 100 + ')</p>' +
      '<p>Čekání aut na přejezdech: ' + Math.round(game.roadWait / 60) + ' auto-minut.</p>' +
      '<table><thead><tr><th>Vlak</th><th>Zpoždění</th><th>Body</th></tr></thead><tbody>' + rows + '</tbody></table>';

    byId('results').classList.remove('hidden');
  }

  hideResults() {
    byId('results').classList.add('hidden');
  }

  /* ---------- Statická vrstva ---------- */

  buildScene(game) {
    const parts = [];
    const hits = [];
    const tracks = game.st.tracks;

    parts.push(svgLine(GEO.railMin, GEO.y0, trackStart(0), GEO.y0));
    parts.push(svgLine(trackEnd(0), GEO.y0, GEO.railMax, GEO.y0));

    tracks.forEach((t) => {
      const y = rowY(t.row);
      const a = trackStart(t.row);
      const b = trackEnd(t.row);

      parts.push(svgLine(a, y, b, y));

      if (t.platform) {
        const px = stopX('E', t.row) - 10;
        const pw = stopX('W', t.row) - stopX('E', t.row) + 20;
        const py = t.row < 0 ? y - 20 : y + 8;

        parts.push('<rect x="' + px + '" y="' + py + '" width="' + pw + '" height="12" fill="#cfd8dc" opacity="0.8"/>');
      }

      parts.push('<text x="' + (a - 14) + '" y="' + (y + 5) + '" text-anchor="end" fill="#fff" font-size="15">' + t.name + '</text>');
      hits.push(hitRect('data-row="' + t.row + '"', a, y - 14, b - a, 28));

      if (t.row !== 0) {
        const k = Math.abs(t.row);
        const sgn = Math.sign(t.row);
        const xw = GEO.xW0 + (k - 1) * GEO.sp;
        const xe = GEO.xE0 + GEO.dx - (k - 1) * GEO.sp;

        parts.push(svgLine(xw, rowY(sgn * (k - 1)), xw + GEO.dx, y));
        parts.push(svgLine(xe, rowY(sgn * (k - 1)), xe - GEO.dx, y));
      }

      hits.push(hitRect('data-dep="' + t.row + '"', stopX('W', t.row) + 6, y - 26, 26, 20));
      hits.push(hitRect('data-dep="' + t.row + '"', stopX('E', t.row) - 32, y - 26, 26, 20));
    });

    Object.keys(game.crossings).forEach((id) => {
      const x = GEO.cross[id];

      parts.push('<rect x="' + (x - 14) + '" y="0" width="28" height="420" fill="#555" opacity="0.7"/>');
      parts.push('<line x1="' + x + '" y1="0" x2="' + x + '" y2="420" stroke="#ddd" stroke-width="1" stroke-dasharray="10 8"/>');
      parts.push(svgLine(x - 14, GEO.y0, x + 14, GEO.y0));
      hits.push(hitRect('data-cross="' + id + '"', x - 22, GEO.y0 - 60, 44, 120));
    });

    ['W', 'E'].forEach((side) => {
      hits.push(hitRect('data-sig="' + side + '"', GEO.sig[side] - 20, GEO.y0 - 50, 40, 40));
    });

    parts.push('<text x="-30" y="20" fill="#fff" font-size="14">← západ (Z)</text>');
    parts.push('<text x="1190" y="20" fill="#fff" font-size="14" text-anchor="end">východ (V) →</text>');

    byId('stat').innerHTML = parts.join('');
    byId('hits').innerHTML = hits.join('');
    byId('stationName').textContent = 'Stanice ' + game.st.name;
    this.logCount = -1;
  }

  buildPanel(game) {
    byId('entryButtons').innerHTML =
      '<button data-sidebtn="W"></button>' +
      '<button data-sidebtn="E"></button>';

    byId('trackButtons').innerHTML = game.st.tracks.map((t) => {
      return '<button data-trackbtn="' + t.row + '">Kolej ' + t.name + (t.platform ? ' 🚉' : '') + '</button>';
    }).join('');

    byId('departButtons').innerHTML = game.st.tracks.map((t) => {
      return '<button data-depbtn="' + t.row + '">Odjezd z ' + t.name + '</button>';
    }).join('');

    byId('crossButtons').innerHTML = Object.keys(game.crossings).map((id) => {
      return '<button data-crossbtn="' + id + '"></button>';
    }).join('');

    this.buildBoard(game);
  }

  // Tabule se vytvoří jednou; později se mění jen buňky, jejichž obsah se změnil.
  buildBoard(game) {
    const emptyCells = '<td></td>'.repeat(BOARD_COLUMNS) + '<td class="cancelCell"></td>';

    byId('timetable').innerHTML = game.trains.map((t) => {
      return '<tr data-train="' + t.no + '">' + emptyCells + '</tr>';
    }).join('');

    this.board = Array.from(byId('timetable').querySelectorAll('tr')).map((row, i) => {
      return {
        train: game.trains[i],
        row: row,
        cells: Array.from(row.querySelectorAll('td')),
        values: [],
        cancel: null
      };
    });
  }

  /* ---------- Dynamická vrstva ---------- */

  renderScene(game) {
    const out = [];

    this.drawLockedTracks(game, out);
    this.drawRoutes(game, out);
    this.drawSignals(game, out);
    this.drawTrains(game, out);
    this.drawCrossings(game, out);
    byId('dyn').innerHTML = out.join('');
  }

  drawLockedTracks(game, out) {
    game.st.tracks.forEach((t) => {
      if (game.owner['T' + t.row]) {
        out.push('<line x1="' + trackStart(t.row) + '" y1="' + rowY(t.row) + '" x2="' + trackEnd(t.row) + '" y2="' + rowY(t.row) + '" stroke="#f1c40f" stroke-width="6" opacity="0.45"/>');
      }
    });
  }

  drawRoutes(game, out) {
    game.trains.forEach((t) => {
      if (t.route && t.path && t.state !== 'done') {
        out.push('<polyline points="' + pathFrom(t.path, t.s - t.len) + '" fill="none" stroke="#3ddc84" stroke-width="6" opacity="0.5" stroke-linejoin="round"/>');
      }
    });
  }

  drawSignals(game, out) {
    ['W', 'E'].forEach((side) => {
      const green = game.trains.some((t) => t.side === side && t.state === 'approach' && t.route);
      const x = GEO.sig[side];

      out.push('<line x1="' + x + '" y1="' + GEO.y0 + '" x2="' + x + '" y2="' + (GEO.y0 - 24) + '" stroke="#ccc" stroke-width="3"/>');
      out.push(lamp(x, GEO.y0 - 30, green));
    });

    game.st.tracks.forEach((tr) => {
      const departing = (side) => game.trains.some((t) => {
        return t.route && t.route.mode === 'depart' && t.row === tr.row && t.side === side && t.state !== 'done';
      });

      out.push(lamp(stopX('W', tr.row) + 19, rowY(tr.row) - 16, departing('W')));
      out.push(lamp(stopX('E', tr.row) - 19, rowY(tr.row) - 16, departing('E')));
    });
  }

  drawTrains(game, out) {
    game.trains.forEach((t) => {
      if (t.state === 'waiting' || t.state === 'done') {
        return;
      }

      const kind = KINDS[t.kind];

      for (let i = 0; i <= kind.cars; i++) {
        const w = i === 0 ? 24 : kind.carLen;
        const offset = i === 0 ? 12 : 24 + (i - 1) * kind.carLen + kind.carLen / 2;
        const p = posAt(t.path, t.s - offset);
        const deg = p.a * 180 / Math.PI;
        const fill = i === 0 ? '#222' : kind.color;

        out.push('<rect x="' + (-w / 2) + '" y="-6" width="' + (w - 2) + '" height="12" rx="3" fill="' + fill + '" stroke="#fff" stroke-width="0.8" transform="translate(' + p.x + ' ' + p.y + ') rotate(' + deg + ')"/>');
      }

      const head = posAt(t.path, t.s);

      out.push('<text x="' + head.x + '" y="' + (head.y - 12) + '" fill="#fff" font-size="11" text-anchor="middle">' + t.no + '</text>');
    });
  }

  drawCrossings(game, out) {
    Object.keys(game.crossings).forEach((id) => {
      const c = game.crossings[id];
      const x = GEO.cross[id];
      const active = CROSSING_ACTIVE.includes(c.state);
      const flash = active && Math.floor(game.now * 2) % 2 === 0;
      const a1 = -90 * (1 - c.p) * Math.PI / 180;
      const a2 = (180 - 90 * (1 - c.p)) * Math.PI / 180;
      const lampFill = flash ? '#ff3b30' : '#400';

      out.push('<line x1="' + (x - 20) + '" y1="' + (GEO.y0 - 26) + '" x2="' + (x - 20 + 40 * Math.cos(a1)) + '" y2="' + (GEO.y0 - 26 + 40 * Math.sin(a1)) + '" stroke="#fff" stroke-width="5"/>');
      out.push('<line x1="' + (x + 20) + '" y1="' + (GEO.y0 + 26) + '" x2="' + (x + 20 + 40 * Math.cos(a2)) + '" y2="' + (GEO.y0 + 26 + 40 * Math.sin(a2)) + '" stroke="#fff" stroke-width="5"/>');
      out.push('<circle cx="' + (x - 24) + '" cy="' + (GEO.y0 - 40) + '" r="5" fill="' + lampFill + '"/>');
      out.push('<circle cx="' + (x + 24) + '" cy="' + (GEO.y0 + 40) + '" r="5" fill="' + lampFill + '"/>');
    });

    game.vehicles.forEach((v) => {
      const x = GEO.cross[v.cx] + (v.lane === 'A' ? -8 : 8);

      out.push(drawVehicle(v, x));
    });
  }

  /* ---------- Panel ---------- */

  updatePanel(game, ui) {
    byId('score').textContent = game.totalScore();
    byId('notice').textContent = game.notice;

    this.updateButtons(game, ui);
    this.updateTimetable(game);
    this.updateLog(game);
  }

  updateButtons(game, ui) {
    document.querySelectorAll('[data-sidebtn]').forEach((b) => {
      const side = b.getAttribute('data-sidebtn');
      const waiting = game.trains.find((t) => t.side === side && t.state === 'approach' && !t.route);
      const label = side === 'W' ? 'Vjezd zleva (Z)' : 'Vjezd zprava (V)';

      b.classList.toggle('active', ui.selectedSide === side);
      b.textContent = label + (waiting ? ' – ' + waiting.no : '');
    });

    document.querySelectorAll('[data-trackbtn]').forEach((b) => {
      b.disabled = !ui.selectedSide;
    });

    document.querySelectorAll('[data-depbtn]').forEach((b) => {
      const row = parseInt(b.getAttribute('data-depbtn'), 10);

      b.disabled = !game.findDepartable(row);
    });

    document.querySelectorAll('[data-crossbtn]').forEach((b) => {
      const c = game.crossings[b.getAttribute('data-crossbtn')];

      b.textContent = 'Přejezd ' + c.id + ': ' + CROSSING_LABELS[c.state];
      b.classList.toggle('active', CROSSING_ACTIVE.includes(c.state));
    });

    document.querySelectorAll('[data-speed]').forEach((b) => {
      b.classList.toggle('active', parseInt(b.getAttribute('data-speed'), 10) === ui.speed);
    });
  }

  // Změněné buňky se překlopením přepnou na nový text.
  setFlap(cell, text) {
    cell.innerHTML = flapText(text);
    cell.classList.remove('flip');
    void cell.offsetWidth;
    cell.classList.add('flip');
  }

  updateTimetable(game) {
    this.board.forEach((entry) => {
      const t = entry.train;
      const values = boardValues(game, t);
      const cancel = game.canCancel(t);

      values.forEach((text, i) => {
        if (entry.values[i] !== text) {
          entry.values[i] = text;
          this.setFlap(entry.cells[i], text);
        }
      });

      entry.cells[DELAY_COLUMN - 1].setAttribute('data-level', delayLevel(currentDelay(game, t)));
      entry.row.classList.toggle('done', t.state === 'done');

      if (cancel !== entry.cancel) {
        entry.cancel = cancel;
        entry.cells[BOARD_COLUMNS].innerHTML = cancel ? '<button data-cancel="' + t.no + '">Zrušit</button>' : '';
      }
    });
  }

  updateLog(game) {
    if (game.logs.length === this.logCount) {
      return;
    }

    this.logCount = game.logs.length;

    byId('log').innerHTML = game.logs.slice(0, 40).map((e) => {
      return '<li class="' + e.cls + '">' + fmtTime(e.t, false) + ' – ' + e.msg + '</li>';
    }).join('');
  }
}
