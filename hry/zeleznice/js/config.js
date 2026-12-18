export const GEO = {
  y0: 210,
  dy: 64,
  xW0: 210,
  xE0: 990,
  dx: 40,
  sp: 50,
  // Okraje, kde vlaky vznikají; od okraje k vjezdovému návěstidlu je vždy SIG_S (západ: –300 až 50,
  // východ: 1520 až 1170).
  edge: { W: -300, E: 1520 },
  northEdge: { x: 133, y: -250 },
  northRow: -1,
  // Křížení druhé tratě (sever–jih) s hlavní koleí na východním zhlaví; okraje druhé tratě nad a pod schématem.
  diamond: { x: 1085 },
  lineEdge: { U: -290, D: 710 },
  platformLen: 230,
  railMin: -700,
  railMax: 1900,
  // Vjezdová návěstidla leží u okraje, přejezdy blíž k nádraží, aby mezi nimi zůstal dost místa
  // (vzdálenost okolo 110 jednotek) pro klikání i pro vlak čekající před návěstidlem.
  sig: { W: 50, E: 1170 },
  cross: { W: 160, E: 1060 },
  vmax: 8,
  accel: 0.2,
  timeScale: 10,
  speedScale: 0.08,
  lineKmh: 120,
  slowKmh: 40
};

// Vzdálenost vjezdového návěstidla od okraje, kde vlak vzniká (po trati).
export const SIG_S = 350;

// kmh = nejvyšší rychlost druhu vlaku; skutečná je omezena tratěvou rychlostí GEO.lineKmh.
// Vzhled, délku a konkrétní typ soupravy určuje fleet.js; zde jsou jen výchozí hodnoty druhu.
export const KINDS = {
  Os: { color: '#2f7fd1', cars: 3, carLen: 26, kmh: 80 },
  Sp: { color: '#d18a2f', cars: 4, carLen: 26, kmh: 100 },
  R: { color: '#c0392b', cars: 5, carLen: 26, kmh: 120 },
  Ex: { color: '#8e44ad', cars: 5, carLen: 26, kmh: 120 },
  SC: { color: '#e9edf2', cars: 6, carLen: 26, kmh: 200 },
  Nex: { color: '#6d4c41', cars: 6, carLen: 22, kmh: 60 }
};
