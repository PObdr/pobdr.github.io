import { Game } from './model.js';

const CHUNK_MIN = 30;
const EXTEND_LEAD = 20 * 60;
const KEEP_DONE = 600;

// Nekonečný provoz: jízdní řád se průběžně dogeneruje a odbavené vlaky se po čase odstraní.
export class EndlessGame extends Game {
  constructor(station, generator, untilMin) {
    super(station);

    this.generator = generator;
    this.untilMin = untilMin;
    this.endless = true;
    this.stopped = false;
    this.prunedPenalty = 0;
    this.rowByName = {};

    station.tracks.forEach((t) => {
      this.rowByName[t.name] = t.row;
    });
  }

  extend() {
    const from = this.untilMin;
    const to = from + CHUNK_MIN;

    this.generator.generate(from, to).forEach((d) => {
      this.trains.push(this.createTrain(d, this.rowByName));
    });

    this.untilMin = to;
  }

  penaltyTotal() {
    return this.prunedPenalty + this.trains.reduce((sum, t) => sum + t.penalty, 0);
  }

  prune() {
    this.trains = this.trains.filter((t) => {
      if (t.state !== 'done') {
        return true;
      }

      if (!t.doneAt) {
        t.doneAt = this.now;
      }

      if (this.now - t.doneAt > KEEP_DONE) {
        this.prunedPenalty += t.penalty;

        return false;
      }

      return true;
    });
  }

  // Nekonečný provoz nekončí vyčerpáním jízdního řádu, končí jen zablokováním nádraží (gameOver).
  tick(dt) {
    if (this.stopped) {
      return;
    }

    if (this.now > this.untilMin * 60 - EXTEND_LEAD) {
      this.extend();
    }

    super.tick(dt);
    this.prune();
    this.finished = this.gameOver !== '';
  }
}
