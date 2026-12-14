import { View } from './view.js';
import { FlapLine } from './flap.js';
import { boardValues, currentDelay, delayLevel } from './timetable.js';

// Počet znaků v každém sloupci tabule: vlak, strana, příjezd, odjezd, kolej, stav, zpoždění.
const BOARD_WIDTHS = [9, 1, 5, 8, 3, 15, 3];
const BOARD_COLUMNS = BOARD_WIDTHS.length;
const DELAY_COLUMN = 6;

// Vlak se na tabuli objeví 30 minut před příjezdem a po odbavení zůstane 4 minuty.
const HORIZON = 30 * 60;
const KEEP_DONE = 240;

function body() {
  return document.getElementById('timetable');
}

// Pohled s dynamickou tabulí: řádky se přidávají a odebírají podle toho, jak plyne čas.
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
}
