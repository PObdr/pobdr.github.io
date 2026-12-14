import { GEO } from './config.js';
import { rowY, stopX } from './geometry.js';
import { View } from './view.js';
import { FlapLine } from './flap.js';
import { boardValues, currentDelay, delayLevel } from './timetable.js';
import { drawVehicle } from './vehicles.js';
import { entryGreen, departureGreen, crossingWarning, warningMarker, warningVisible, barriers } from './signals.js';
import { fmtTime } from './time.js';

// Počet znaků v každém sloupci tabule: vlak, strana, příjezd, odjezd, kolej, stav, zpoždění.
const BOARD_WIDTHS = [9, 1, 5, 8, 3, 15, 3];
const BOARD_COLUMNS = BOARD_WIDTHS.length;
const DELAY_COLUMN = 6;

// Vlak se na tabuli objeví 30 minut před příjezdem a po odbavení zůstane 4 minuty.
const HORIZON = 30 * 60;
const KEEP_DONE = 240;

const CROSSING_ACTIVE = ['warning', 'closing', 'closed'];

function body() {
  return document.getElementById('timetable');
}

function lamp(x, y, green) {
  return '<circle cx="' + x + '" cy="' + y + '" r="6" fill="' + (green ? '#2ecc71' : '#e74c3c') + '" stroke="#000"/>';
}

function line(x1, y1, x2, y2, color, extra) {
  return '<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" stroke="' + color + '" stroke-width="5" ' + (extra || '') + '/>';
}

// Červená-bílá pruhovaná závora v pohledu shora: spuštěná závora je rameno přes silnici,
// zvednutá je vidět jen sloupek.
function drawBarrier(b) {
  const post = '<circle cx="' + b.x + '" cy="' + b.y + '" r="4" fill="#333" stroke="#fff" stroke-width="1"/>';

  if (b.length < 1) {
    return post;
  }

  const end = b.x + b.dir * b.length;

  return line(b.x, b.y, end, b.y, '#fff') +
    line(b.x, b.y, end, b.y, '#d32f2f', 'stroke-dasharray="5 5"') +
    post;
}

// Pohled s dynamickou tabulí (řádky se přidávají a odebírají podle času), návěstidly, která
// odrážejí postavené cesty předem, a závorami spouštěnými v pohledu shora.
export class LiveView extends View {
  buildBoard(game) {
    body().innerHTML = '';
    this.board = [];
    this.known = new Set();
    this.syncBoard(game);
  }

  createEntry(train) {
    const row = document.createElement('tr');

    row.innerHTML = '<td></td>'.repeat(BOARD_COLUMNS) + '<td class="cancelCell"></td>';

    const cells = Array.from(row.querySelectorAll('td'));

    return {
      train: train,
      row: row,
      cells: cells,
      lines: BOARD_WIDTHS.map((width, column) => new FlapLine(cells[column], width)),
      values: [],
      cancel: null,
      doneAt: null
    };
  }

  syncBoard(game) {
    let added = false;

    game.trains.forEach((t) => {
      if (!this.known.has(t) && t.arrT - game.now < HORIZON) {
        this.known.add(t);
        this.board.push(this.createEntry(t));
        added = true;
      }
    });

    const keep = [];

    this.board.forEach((entry) => {
      if (entry.train.state === 'done') {
        entry.doneAt = entry.doneAt === null ? game.now : entry.doneAt;

        if (game.now - entry.doneAt > KEEP_DONE) {
          entry.row.remove();

          return;
        }
      }

      keep.push(entry);
    });

    this.board = keep;

    if (added) {
      this.board.sort((a, b) => a.train.arrT - b.train.arrT);
      this.board.forEach((entry) => body().appendChild(entry.row));
    }
  }

  updateTimetable(game) {
    this.syncBoard(game);

    this.board.forEach((entry) => {
      const t = entry.train;
      const values = boardValues(game, t);
      const cancel = game.canCancel(t);

      values.forEach((text, i) => {
        if (entry.values[i] !== text) {
          entry.values[i] = text;
          entry.lines[i].setText(text);
        }
      });

      entry.cells[DELAY_COLUMN].setAttribute('data-level', delayLevel(currentDelay(game, t)));
      entry.row.classList.toggle('done', t.state === 'done');

      if (cancel !== entry.cancel) {
        entry.cancel = cancel;
        entry.cells[BOARD_COLUMNS].innerHTML = cancel ? '<button data-cancel="' + t.no + '">Zrušit</button>' : '';
      }
    });
  }

  // Tlačítka vjezdu ukazují nejbližší vlak, i když se zatím neobjevil (cestu lze postavit předem).
  updateButtons(game, ui) {
    super.updateButtons(game, ui);

    document.querySelectorAll('[data-sidebtn]').forEach((b) => {
      const side = b.getAttribute('data-sidebtn');
      const t = game.findEntering(side);
      const label = side === 'W' ? 'Vjezd zleva (Z)' : 'Vjezd zprava (V)';
      const early = t && t.state === 'waiting' ? ' (předem, ' + fmtTime(t.arrT, false) + ')' : '';

      b.textContent = label + (t ? ' – ' + t.no + early : '');
    });
  }

  drawSignals(game, out) {
    ['W', 'E'].forEach((side) => {
      const x = GEO.sig[side];

      out.push('<line x1="' + x + '" y1="' + GEO.y0 + '" x2="' + x + '" y2="' + (GEO.y0 - 24) + '" stroke="#ccc" stroke-width="3"/>');
      out.push(lamp(x, GEO.y0 - 30, entryGreen(game, side)));
    });

    game.st.tracks.forEach((tr) => {
      out.push(lamp(stopX('W', tr.row) + 19, rowY(tr.row) - 16, departureGreen(game, tr.row, 'W')));
      out.push(lamp(stopX('E', tr.row) - 19, rowY(tr.row) - 16, departureGreen(game, tr.row, 'E')));
    });
  }

  drawCrossings(game, out) {
    const blink = warningVisible();

    Object.keys(game.crossings).forEach((id) => {
      const c = game.crossings[id];
      const x = GEO.cross[id];
      const flash = CROSSING_ACTIVE.includes(c.state) && Math.floor(game.now * 2) % 2 === 0;
      const lampFill = flash ? '#ff3b30' : '#400';

      barriers(id, c.p).forEach((b) => out.push(drawBarrier(b)));
      out.push('<circle cx="' + (x - 24) + '" cy="' + (GEO.y0 - 40) + '" r="5" fill="' + lampFill + '"/>');
      out.push('<circle cx="' + (x + 24) + '" cy="' + (GEO.y0 + 40) + '" r="5" fill="' + lampFill + '"/>');
    });

    game.vehicles.forEach((v) => {
      out.push(drawVehicle(v, GEO.cross[v.cx] + (v.lane === 'A' ? -8 : 8)));
    });

    Object.keys(game.crossings).forEach((id) => {
      if (blink && crossingWarning(game, id)) {
        out.push(warningMarker(id));
      }
    });
  }
}
