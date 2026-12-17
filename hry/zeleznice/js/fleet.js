import { GEO } from './config.js';

// Typy souprav. Druh vlaku (Os, Sp, R, Ex, SC, Nex) určuje číslování a to, zda vlak zastává; konkrétní
// souprava určuje vzhled, délku a nejvyšší rychlost.
//   loco     = vozidlo na čele (kreslí ho rolling-stock.js)
//   car      = vložené vozy; tail = poslední vozidlo (např. řídicí vzů), je-li jiné
//   head     = délka čelního vozidla, carLen = délka každého dalšího (jednotky schématu, přibližně metry)
//   min, max = rozsah počtu vložených vozů (bez čelního vozidla); defaultCars se použije u ručně zadaných vlaků
export const VARIANTS = {
  emu: {
    label: 'elektrická jednotka',
    loco: 'emu',
    car: 'emuMid',
    tail: 'emuTail',
    head: 24,
    carLen: 26,
    color: '#2f7fd1',
    locoColor: '#2f7fd1',
    min: 2,
    max: 4,
    defaultCars: 3,
    kmh: 80
  },
  regionova: {
    label: 'Regionova',
    loco: 'dmuHead',
    car: 'dmuMid',
    tail: 'dmuTail',
    head: 22,
    carLen: 22,
    color: '#5a9f6a',
    locoColor: '#5a9f6a',
    min: 1,
    max: 2,
    defaultCars: 1,
    kmh: 80
  },
  sukafon: {
    label: 'šukafon (810)',
    loco: 'rail810',
    car: 'trailer810',
    tail: 'trailer810',
    head: 15,
    carLen: 14,
    color: '#c8b062',
    locoColor: '#c8b062',
    min: 0,
    max: 1,
    defaultCars: 0,
    kmh: 80
  },
  osCoach: {
    label: 'osobní vlak s lokomotivou',
    loco: 'electric',
    car: 'coach',
    head: 24,
    carLen: 26,
    color: '#2f7fd1',
    locoColor: '#6d7a86',
    min: 3,
    max: 4,
    defaultCars: 3,
    kmh: 80
  },
  sp: {
    label: 'spěchaný vlak',
    loco: 'diesel',
    car: 'coach',
    double: 2,
    head: 24,
    carLen: 26,
    color: '#d18a2f',
    locoColor: '#b5651d',
    min: 3,
    max: 5,
    defaultCars: 4,
    kmh: 100
  },
  r: {
    label: 'rychlík',
    loco: 'electric',
    car: 'coach',
    dining: [3],
    head: 24,
    carLen: 26,
    color: '#c0392b',
    locoColor: '#8e1b12',
    min: 4,
    max: 7,
    defaultCars: 5,
    kmh: 120
  },
  ex: {
    label: 'expres',
    loco: 'electric',
    car: 'coach',
    dining: [3, 7],
    head: 24,
    carLen: 26,
    color: '#8e44ad',
    locoColor: '#5b2c83',
    min: 6,
    max: 10,
    defaultCars: 5,
    kmh: 120
  },
  sc: {
    label: 'Pendolino',
    loco: 'pendoHead',
    car: 'pendoMid',
    tail: 'pendoTail',
    head: 27,
    carLen: 26,
    color: '#e9edf2',
    locoColor: '#e9edf2',
    min: 6,
    max: 6,
    defaultCars: 6,
    kmh: 200
  },
  nex: {
    label: 'nákladní vlak (motorová lokomotiva)',
    loco: 'diesel',
    freight: true,
    head: 24,
    carLen: 22,
    color: '#6d4c41',
    locoColor: '#2d2d2d',
    min: 4,
    max: 14,
    defaultCars: 6,
    kmh: 60
  },
  nexEl: {
    label: 'nákladní vlak (elektrická lokomotiva)',
    loco: 'electric',
    freight: true,
    head: 24,
    carLen: 22,
    color: '#6d4c41',
    locoColor: '#2c4a73',
    min: 4,
    max: 14,
    defaultCars: 6,
    kmh: 60
  }
};

// Souprava ručně zadaných vlaků (bez pole variant), shodná s dosavadním vzhledem.
const DEFAULT_VARIANT = { Os: 'emu', Sp: 'sp', R: 'r', Ex: 'ex', SC: 'sc', Nex: 'nex' };

// Výběr soupravy podle druhu: dvojice [souprava, váha].
const CHOICES = {
  Os: [['emu', 0.35], ['regionova', 0.25], ['sukafon', 0.15], ['osCoach', 0.25]],
  Sp: [['sp', 1]],
  R: [['r', 1]],
  Ex: [['ex', 1]],
  SC: [['sc', 1]],
  Nex: [['nex', 0.6], ['nexEl', 0.4]]
};

// Zastavující vlak se musí vejít na nástupiště (délka nejvýše platformLen mínus rezerva).
const PLATFORM_MARGIN = 8;

// Parametry soupravy vlaku z jeho zadání (def.variant a def.cars; chybí-li, vezme se výchozí souprava druhu).
export function trainUnit(def) {
  const key = def.variant || DEFAULT_VARIANT[def.kind];
  const v = VARIANTS[key];
  const cars = typeof def.cars === 'number' ? def.cars : v.defaultCars;

  return {
    variant: key,
    cars: cars,
    head: v.head,
    carLen: v.carLen,
    len: v.head + cars * v.carLen,
    kmh: v.kmh
  };
}

function pickWeighted(list, rng) {
  const total = list.reduce((sum, item) => sum + item[1], 0);
  let roll = rng() * total;

  for (const item of list) {
    roll -= item[1];

    if (roll < 0) {
      return item[0];
    }
  }

  return list[0][0];
}

// Náhodně složí soupravu daného druhu: vybere typ a počet vozů. Zastavující vlak se zkrátí na délku
// nástupiště.
export function composeTrain(kind, rng, stops) {
  const key = pickWeighted(CHOICES[kind] || [[DEFAULT_VARIANT[kind], 1]], rng);
  const v = VARIANTS[key];
  let cars = v.min + Math.floor(rng() * (v.max - v.min + 1));

  if (stops) {
    const limit = GEO.platformLen - PLATFORM_MARGIN;

    while (cars > v.min && v.head + cars * v.carLen > limit) {
      cars -= 1;
    }
  }

  return { variant: key, cars: cars };
}
