import { KINDS } from './config.js';

const GLASS = '#bfe8ff';
const DARK = 'rgba(0, 0, 0, 0.35)';
const LIGHT = 'rgba(255, 255, 255, 0.4)';
const ROOF_BOX = '#cfd8dc';

const LOCO_TYPES = { Os: 'emu', Sp: 'diesel', R: 'electric', Ex: 'electric', Nex: 'diesel' };
const LOCO_COLORS = { Os: '#2f7fd1', Sp: '#b5651d', R: '#8e1b12', Ex: '#5b2c83', Nex: '#2d2d2d' };
const FREIGHT_TYPES = ['gondola', 'boxcar', 'tank', 'flat'];
const BODY_COLORS = ['#8d6e63', '#607d8b', '#7b6a4f', '#546e7a', '#6d4c41'];
const TANK_COLORS = ['#cfd8dc', '#3a3f45', '#c9a227'];
const CONTAINER_COLORS = ['#e67e22', '#3498db', '#27ae60', '#e74c3c', '#f1c40f'];

function hash(text) {
  let h = 7;

  for (let i = 0; i < text.length; i++) {
    h = (h * 31 + text.charCodeAt(i)) >>> 0;
  }

  return h;
}

function pick(list, seed) {
  return list[seed % list.length];
}

function rect(x, y, w, h, fill, rx) {
  return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="' + (rx || 0) + '" fill="' + fill + '"/>';
}

function circle(x, y, r, fill) {
  return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + fill + '"/>';
}

// Sběrač proudu v pohledu shora: kosodélník na střeše lokomotivy.
function pantograph(x) {
  return '<path d="M' + (x - 2.5) + ' 0 L' + x + ' -3.5 L' + (x + 2.5) + ' 0 L' + x + ' 3.5 Z" fill="none" stroke="#e8eaed" stroke-width="0.9"/>';
}

function vestibules(g) {
  return rect(g.x0, -4.5, 1.8, 9, '#1b1b1b') + rect(g.x0 + g.len - 1.8, -4.5, 1.8, 9, '#1b1b1b');
}

function coach(g) {
  return rect(g.x0, -6, g.len, 12, g.color, 2) +
    rect(g.x0 + 3, -5.2, g.len - 6, 1.4, GLASS) +
    rect(g.x0 + 3, 3.8, g.len - 6, 1.4, GLASS) +
    rect(g.x0 + 3, -0.5, g.len - 6, 1, LIGHT) +
    vestibules(g);
}

// Každý typ vozidla je funkce, která vrátí SVG v místních souřadnicích (čelo je na straně +x).
const DRAWERS = {
  emu: (g) => rect(g.x0, -6, g.len, 12, g.color, 4) +
    rect(g.x0 + 2, -1, g.len - 10, 2, '#fff') +
    pantograph(g.x0 + 9) +
    rect(g.x0 + g.len - 7, -4, 5, 8, GLASS, 1),

  emuMid: (g) => rect(g.x0, -6, g.len, 12, g.color, 2) +
    rect(g.x0 + 2, -1, g.len - 4, 2, '#fff') +
    rect(g.x0 + 4, -3, 6, 6, ROOF_BOX, 1) +
    rect(g.x0 + g.len - 10, -3, 6, 6, ROOF_BOX, 1),

  emuTail: (g) => rect(g.x0, -6, g.len, 12, g.color, 4) +
    rect(g.x0 + 8, -1, g.len - 10, 2, '#fff') +
    rect(g.x0 + g.len - 10, -3, 6, 6, ROOF_BOX, 1) +
    rect(g.x0 + 2, -4, 5, 8, GLASS, 1),

  diesel: (g) => rect(g.x0, -6, g.len, 12, g.color, 3) +
    rect(g.x0 + 3, -4.5, g.len * 0.55, 9, DARK, 2) +
    circle(g.x0 + 7, 0, 2.6, '#1a1a1a') +
    circle(g.x0 + 14, 0, 2.6, '#1a1a1a') +
    rect(g.x0 + g.len - 6, -4, 4, 8, GLASS, 1) +
    rect(g.x0, -6, 1.8, 12, '#f1c40f') +
    rect(g.x0 + g.len - 1.8, -6, 1.8, 12, '#f1c40f'),

  electric: (g) => rect(g.x0, -6, g.len, 12, g.color, 3) +
    rect(g.x0 + 2, -1, g.len - 4, 2, LIGHT) +
    pantograph(g.x0 + 8) +
    pantograph(g.x0 + 14) +
    rect(g.x0 + 2, -4, 3, 8, GLASS, 1) +
    rect(g.x0 + g.len - 5, -4, 3, 8, GLASS, 1),

  coach: (g) => coach(g),

  coachDouble: (g) => coach(g) +
    rect(g.x0 + 3, -3.2, g.len - 6, 1, DARK) +
    rect(g.x0 + 3, 2.2, g.len - 6, 1, DARK),

  dining: (g) => rect(g.x0, -6, g.len, 12, g.color, 2) +
    rect(g.x0, -1.6, g.len, 3.2, '#d62828') +
    rect(g.x0 + 4, -4.8, 3, 3, '#ffd166') +
    rect(g.x0 + 10, -4.8, 3, 3, '#ffd166') +
    rect(g.x0 + 16, -4.8, 3, 3, '#ffd166') +
    rect(g.x0 + 4, 1.8, 3, 3, '#ffd166') +
    rect(g.x0 + 10, 1.8, 3, 3, '#ffd166') +
    rect(g.x0 + 16, 1.8, 3, 3, '#ffd166') +
    vestibules(g),

  gondola: (g) => rect(g.x0, -5.5, g.len, 11, pick(BODY_COLORS, g.seed), 1) +
    rect(g.x0 + 1.5, -4, g.len - 3, 8, '#2b2b2b') +
    circle(g.x0 + 5, -1, 2.2, '#444') +
    circle(g.x0 + 10, 1, 2.4, '#444') +
    circle(g.x0 + 15, -1, 2.2, '#444'),

  boxcar: (g) => rect(g.x0, -5.5, g.len, 11, pick(BODY_COLORS, g.seed), 1) +
    rect(g.x0 + 1, -0.5, g.len - 2, 1, DARK) +
    rect(g.x0 + g.len / 2 - 0.5, -5.5, 1, 11, DARK),

  tank: (g) => rect(g.x0 + 1, -5.5, g.len - 2, 11, pick(TANK_COLORS, g.seed), 5) +
    rect(g.x0 + g.len * 0.28, -5.5, 1, 11, DARK) +
    rect(g.x0 + g.len * 0.7, -5.5, 1, 11, DARK) +
    rect(g.x0 + 3, -4, g.len - 6, 2, LIGHT, 1) +
    circle(g.x0 + g.len / 2, 0, 2, '#888'),

  flat: (g) => {
    const half = (g.len - 6) / 2;

    return rect(g.x0, -5, g.len, 10, '#455a64', 1) +
      rect(g.x0 + 2, -4.5, half, 9, pick(CONTAINER_COLORS, g.seed >>> 3), 1) +
      rect(g.x0 + 4 + half, -4.5, half, 9, pick(CONTAINER_COLORS, g.seed >>> 7), 1);
  }
};

// Typ vozidla na dané pozici ve vlaku (0 = lokomotiva nebo čelo jednotky).
export function carType(kind, index, count, no) {
  if (index === 0) {
    return LOCO_TYPES[kind];
  }

  if (kind === 'Os') {
    return index === count ? 'emuTail' : 'emuMid';
  }

  if (kind === 'Nex') {
    return pick(FREIGHT_TYPES, hash(no + ':' + index));
  }

  if ((kind === 'R' || kind === 'Ex') && index === 3) {
    return 'dining';
  }

  if (kind === 'Sp' && index === 2) {
    return 'coachDouble';
  }

  return 'coach';
}

// SVG jednoho vozidla vlaku v místních souřadnicích; umístění a otočení udělá pohled.
export function carMarkup(train, index) {
  const kind = KINDS[train.kind];
  const type = carType(train.kind, index, kind.cars, train.no);
  const w = index === 0 ? 24 : kind.carLen;
  const geometry = {
    x0: -w / 2,
    len: w - 2,
    color: index === 0 ? LOCO_COLORS[train.kind] : kind.color,
    seed: hash(train.no + ':' + index)
  };

  return DRAWERS[type](geometry);
}
