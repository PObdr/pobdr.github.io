// Denní doby v nabídce, řazené podle začátku. Jízdní řád se vždy generuje (schedule.js).
// Ranní špička začíná za svitání a večer za soumraku, aby se světlo měnilo během směny.
export const DAYPARTS = [
  { id: 'night', label: 'Noc', start: '01:50' },
  { id: 'rush-am', label: 'Ranní špička (svitání)', start: '06:00' },
  { id: 'midday', label: 'Dopoledne', start: '10:00' },
  { id: 'rush-pm', label: 'Odpolední špička', start: '15:40' },
  { id: 'evening', label: 'Večer (soumrak)', start: '18:20' }
];

// Denní doba vybraná v menu na začátku.
export const DEFAULT_DAYPART = 'rush-am';

// Východ a západ slunce (hodiny) a délka soumraku.
const SUNRISE = 6.5;
const SUNSET = 19;
const TWILIGHT = 1;

// Relativní hustota provozu podle hodiny dne (index = hodina).
const PASSENGER = [
  0.15, 0.1, 0.1, 0.15, 0.4, 0.8, 1.5, 1.8, 1.4, 1.0, 0.9, 0.9,
  1.0, 1.0, 1.1, 1.5, 1.8, 1.7, 1.2, 0.9, 0.7, 0.5, 0.35, 0.2
];

const FREIGHT = [
  1.2, 1.3, 1.3, 1.2, 1.0, 0.8, 0.6, 0.5, 0.5, 0.6, 0.7, 0.7,
  0.7, 0.7, 0.7, 0.6, 0.5, 0.5, 0.6, 0.8, 0.9, 1.0, 1.1, 1.2
];

// Pravděpodobnost, že se na přejezdu objeví vozidlo (1 = přes den, 0 = nikdo).
const ROAD = [
  0.1, 0.05, 0.05, 0.05, 0.15, 0.4, 0.8, 1, 0.9, 0.7, 0.6, 0.6,
  0.7, 0.7, 0.8, 0.9, 1, 1, 0.8, 0.6, 0.45, 0.3, 0.2, 0.15
];

function smooth(x) {
  const t = Math.min(1, Math.max(0, x));

  return t * t * (3 - 2 * t);
}

function curve(table, sec) {
  const h = (sec / 3600) % 24;
  const i = Math.floor(h);
  const f = h - i;

  return table[i] * (1 - f) + table[(i + 1) % 24] * f;
}

export function hourOf(sec) {
  return (sec / 3600) % 24;
}

// Tma 0 (den) až 1 (noc); plynulý přechod kolem východu a západu slunce.
export function darkness(sec) {
  const h = hourOf(sec);

  if (h < 12) {
    return 1 - smooth((h - (SUNRISE - TWILIGHT / 2)) / TWILIGHT);
  }

  return smooth((h - (SUNSET - TWILIGHT / 2)) / TWILIGHT);
}

export function phaseOf(sec) {
  const d = darkness(sec);

  if (d < 0.1) {
    return { label: 'Den' };
  }

  if (d > 0.9) {
    return { label: 'Noc' };
  }

  return { label: hourOf(sec) < 12 ? 'Úsvit' : 'Soumrak' };
}

export function passengerFactor(sec) {
  return curve(PASSENGER, sec);
}

export function freightFactor(sec) {
  return curve(FREIGHT, sec);
}

export function roadFactor(sec) {
  return curve(ROAD, sec);
}
