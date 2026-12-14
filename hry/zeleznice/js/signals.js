import { GEO } from './config.js';

// Odjezdové návěstidlo je kousek za místem zastavení; po přejetí čela vlaku přepadne na Stůj.
const DEPARTURE_SIGNAL_S = 21;

// Vjezdové návěstidlo: Volno, když je postavena cesta pro nejbližší vlak z dané strany
// (příjezdí-li vlak bez cesty, svítí Stůj).
export function entryGreen(game, side) {
  const queue = game.trains.filter((t) => {
    return t.side === side && (t.state === 'approach' || t.state === 'waiting');
  });
  const unrouted = queue.some((t) => t.state === 'approach' && !t.route);

  return !unrouted && queue.some((t) => t.route);
}

// Odjezdové návěstidlo koleje: Volno do chvíle, kdy čelo vlaku návěstidlo přejede a obsadí
// první úsek za ním; pak přepadne na Stůj.
export function departureGreen(game, row, side) {
  return game.trains.some((t) => {
    return t.route && t.route.mode === 'depart' && t.row === row && t.side === side &&
      t.state !== 'done' && t.s <= DEPARTURE_SIGNAL_S;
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

// Žlutý výkličník nad přejezdem.
export function warningMarker(id) {
  const x = GEO.cross[id];
  const y = GEO.y0 - 92;

  return '<polygon points="' + (x - 13) + ',' + (y + 11) + ' ' + (x + 13) + ',' + (y + 11) + ' ' + x + ',' + (y - 14) + '" ' +
    'fill="#f1c40f" stroke="#000" stroke-width="1.5" stroke-linejoin="round"/>' +
    '<text x="' + x + '" y="' + (y + 8) + '" text-anchor="middle" font-size="16" font-weight="700" fill="#000">!</text>';
}
