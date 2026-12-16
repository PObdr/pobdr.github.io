import { FlapLine } from './flap.js';
import { boardValues, currentDelay, delayLevel } from './timetable.js';

// Počet znaků v každém sloupci tabule: vlak, směr, příjezd, odjezd, kolej, stav, zpoždění.
const BOARD_WIDTHS = [9, 3, 5, 8, 3, 15, 3];
const BOARD_COLUMNS = BOARD_WIDTHS.length;
const DELAY_COLUMN = 6;

// Vlak se na tabuli objeví 30 minut před příjezdem a po odbavení zůstane 4 minuty.
const HORIZON = 30 * 60;
const KEEP_DONE = 240;

// Tabule jízdního řádu ve stylu pragotronu: řádky se přidávají a odebírají podle toho, jak plyne čas,
// a mění se jen buňky, jejichž obsah se změnil. Řádky, které tabule obsahuje hned na začátku,
// se zobrazí okamžitě bez překlápění, aby se hra na začátku nezasekla; překlápí se až další změny.
export class TimetableBoard {
  constructor() {
    this.entries = [];
    this.known = new Set();
    this.changes = 0;
  }

  get body() {
    return document.getElementById('timetable');
  }

  // Počet překlápěných buněk od posledního vyzvednutí (pro zvuk pragotronu).
  takeChanges() {
    const count = this.changes;

    this.changes = 0;

    return count;
  }

  build(game) {
    this.body.innerHTML = '';
    this.entries = [];
    this.known = new Set();
    this.changes = 0;
    this.sync(game, true);
  }

  createEntry(train, instant) {
    const row = document.createElement('tr');

    row.innerHTML = '<td></td>'.repeat(BOARD_COLUMNS) + '<td class="cancelCell"></td>';

    const cells = Array.from(row.querySelectorAll('td'));

    return {
      train: train,
      row: row,
      cells: cells,
      lines: BOARD_WIDTHS.map((width, column) => new FlapLine(cells[column], width)),
      values: [],
      instant: instant,
      cancel: null,
      doneAt: null
    };
  }

  // Přidá řádky vlaků, které se blíží, a odebere ty, které jsou dlouho odbavené.
  sync(game, instant) {
    let added = false;

    game.trains.forEach((t) => {
      if (!this.known.has(t) && t.arrT - game.now < HORIZON) {
        this.known.add(t);
        this.entries.push(this.createEntry(t, Boolean(instant)));
        added = true;
      }
    });

    this.entries = this.entries.filter((entry) => {
      if (entry.train.state !== 'done') {
        return true;
      }

      entry.doneAt = entry.doneAt === null ? game.now : entry.doneAt;

      if (game.now - entry.doneAt > KEEP_DONE) {
        entry.row.remove();

        return false;
      }

      return true;
    });

    if (added) {
      this.entries.sort((a, b) => a.train.arrT - b.train.arrT);
      this.entries.forEach((entry) => this.body.appendChild(entry.row));
    }
  }

  update(game) {
    this.sync(game, false);

    this.entries.forEach((entry) => {
      const t = entry.train;
      const cancel = game.canCancel(t);

      boardValues(game, t).forEach((text, i) => {
        if (entry.values[i] !== text) {
          const first = entry.values[i] === undefined;

          entry.values[i] = text;

          if (first && entry.instant) {
            entry.lines[i].setTextNow(text);
          } else {
            entry.lines[i].setText(text);
            this.changes += 1;
          }
        }
      });

      entry.instant = false;
      entry.cells[DELAY_COLUMN].setAttribute('data-level', delayLevel(currentDelay(game, t)));
      entry.row.classList.toggle('done', t.state === 'done');

      if (cancel !== entry.cancel) {
        entry.cancel = cancel;
        entry.cells[BOARD_COLUMNS].innerHTML = cancel ? '<button data-cancel="' + t.no + '">Zrušit</button>' : '';
      }
    });
  }
}
