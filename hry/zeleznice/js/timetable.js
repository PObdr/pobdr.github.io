import { fmtTime } from './time.js';
import { sideName } from './geometry.js';

const STATE_LABELS = {
  waiting: 'Očekává se',
  approach: 'Čeká na cestu',
  entering: 'Vjíždí',
  running: 'Projíždí',
  stopped: 'Ve stanici',
  departing: 'Odjíždí',
  done: 'Odbaven'
};

// Zpoždění od 30 s se zobrazí (herní sekundy), od 3 min je červené.
const SHOW_FROM = 30;
const RED_FROM = 180;

// Čas, do kdy má vlak podle jízdního řádu dorazit: zastavující na kolej, projíždějící za stanici.
export function dueTime(t) {
  return t.stop ? t.arrT : t.spawnT + t.idealRun;
}

// Aktuální zpoždění vlaku v herních sekundách; na tabuli postupně narůstá.
export function currentDelay(game, t) {
  if (t.state === 'done' || t.state === 'departing') {
    return t.delay || 0;
  }

  if (t.state === 'stopped' && t.stop) {
    if (game.now > t.depT) {
      return game.now - t.depT;
    }

    return Math.max(0, t.actualArr - t.arrT);
  }

  return Math.max(0, game.now - dueTime(t));
}

export function delayText(delay) {
  if (delay < SHOW_FROM) {
    return '';
  }

  return '+' + Math.max(1, Math.round(delay / 60));
}

export function delayLevel(delay) {
  if (delay < SHOW_FROM) {
    return 0;
  }

  return delay < RED_FROM ? 1 : 2;
}

export function stateLabel(t) {
  if (t.state === 'approach' && t.route) {
    return 'Cesta postavena';
  }

  if (t.state === 'stopped' && t.route) {
    return 'Odjezd v ' + fmtTime(t.readyT, false);
  }

  return STATE_LABELS[t.state];
}

// Směr vlaku: odkud přijede a kam pojede (Z, V, S), např. Z-S.
export function directionText(t) {
  return sideName(t.side) + '-' + sideName(t.to);
}

// Hodnoty buněk jednoho řádku tabule: vlak, směr, příjezd, odjezd, kolej, stav, zpoždění.
export function boardValues(game, t) {
  return [
    t.no,
    directionText(t),
    fmtTime(t.arrT, false),
    t.stop ? fmtTime(t.depT, false) : 'projíždí',
    t.planName,
    stateLabel(t),
    delayText(currentDelay(game, t))
  ];
}
