import { GEO } from './config.js';
import { opposite, posAt, stopX } from './geometry.js';

// Stavy přejezdu, ve kterých blikají výstražné lampy.
export const CROSSING_ACTIVE = ['warning', 'closing', 'closed'];

// Perioda blikání výkřičníku (reálné milisekundy), nezávisle na rychlosti herního času.
const WARNING_BLINK_MS = 800;

// Odjezdové návěstidlo je 19 px za místem zastavení ve směru jízdy.
const DEPARTURE_SIGNAL_OFFSET = 19;

// Délka závory po spuštění a vzdálenost jejího sloupku od osy silnice.
export const BARRIER_LENGTH = 40;
const BARRIER_POST_X = 20;
const BARRIER_POST_Y = 26;

// Strany, odkud do stanice vedou vjezdy: západ a východ, případně ještě sever.
export function entrySides(game) {
  return game.st.north ? ['W', 'E', 'N'] : ['W', 'E'];
}

// Vjezdové návěstidlo: Volno, když je postavena cesta pro nejbližší vlak z dané strany
// (přijíždí-li vlak bez cesty, svítí Stůj).
export function entryGreen(game, side) {
  const queue = game.trains.filter((t) => {
    return t.side === side && (t.state === 'approach' || t.state === 'waiting');
  });
  const unrouted = queue.some((t) => t.state === 'approach' && !t.route);

  return !unrouted && queue.some((t) => t.route);
}

function departureX(side, row) {
  return side === 'W'
    ? stopX('W', row) + DEPARTURE_SIGNAL_OFFSET
    : stopX('E', row) - DEPARTURE_SIGNAL_OFFSET;
}

// Odjezdové návěstidlo koleje: Volno, je-li postavena odjezdová nebo průjezdová cesta, a
// do chvíle, kdy čelo vlaku návěstidlo přejede; pak přepadne na Stůj. Vlak vyjíždějící z úvratě
// odjíždí na opačnou stranu koleje, proto používá návěstidlo na opačném konci. Vlak ze severu
// se na koleji chová jako vlak ze západu.
export function departureGreen(game, row, side) {
  const x = departureX(side, row);

  return game.trains.some((t) => {
    if (!t.route || !t.path || t.row !== row || t.state === 'done') {
      return false;
    }

    if (t.route.mode !== 'depart' && t.route.mode !== 'through') {
      return false;
    }

    const trackSide = t.side === 'N' ? 'W' : t.side;
    const lampSide = t.reverse && t.route.mode === 'depart' ? opposite(trackSide) : trackSide;

    if (lampSide !== side) {
      return false;
    }

    const head = posAt(t.path, t.s).x;

    return side === 'W' ? head <= x + 2 : head >= x - 2;
  });
}

// Přejezd, přes který je postavená cesta, ale není zavřený (vlak před ním ale normálně zastaví).
export function crossingWarning(game, id) {
  const crossing = game.crossings[id];

  if (!crossing || crossing.state === 'closed') {
    return false;
  }

  return game.trains.some((t) => {
    return t.route && t.path && t.state !== 'done' &&
      t.path.cross.some((c) => c.id === id && t.s - t.len < c.s + 16);
  });
}

// Blikání výkřičníku: viditelný v každé druhé periodě.
export function warningVisible() {
  return Math.floor(Date.now() / WARNING_BLINK_MS) % 2 === 0;
}

// Žlutý výkřičník přímo na přejezdu.
export function warningMarker(id) {
  const x = GEO.cross[id];
  const y = GEO.y0;

  return '<polygon points="' + (x - 13) + ',' + (y + 11) + ' ' + (x + 13) + ',' + (y + 11) + ' ' + x + ',' + (y - 14) + '" ' +
    'fill="#f1c40f" stroke="#000" stroke-width="1.5" stroke-linejoin="round"/>' +
    '<text x="' + x + '" y="' + (y + 8) + '" text-anchor="middle" font-size="16" font-weight="700" fill="#000">!</text>';
}

// Dvě závory přejezdu v pohledu shora: sloupek a rameno, které se spíše než otáčením prodlužuje
// (p = 0 nahoře, 1 spuštěno). Rameno směřuje přes silnici; face je strana, ze které přijíždějí auta.
export function barriers(id, p) {
  const x = GEO.cross[id];
  const length = BARRIER_LENGTH * p;

  return [
    { x: x - BARRIER_POST_X, y: GEO.y0 - BARRIER_POST_Y, dir: 1, face: -1, length: length },
    { x: x + BARRIER_POST_X, y: GEO.y0 + BARRIER_POST_Y, dir: -1, face: 1, length: length }
  ];
}
