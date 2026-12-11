export const GEO = {
  y0: 210,
  dy: 64,
  xW0: 210,
  xE0: 990,
  dx: 40,
  sp: 50,
  edge: { W: -300, E: 1500 },
  railMin: -700,
  railMax: 1900,
  sig: { W: 60, E: 1140 },
  cross: { W: 130, E: 1090 },
  vmax: 8,
  accel: 0.2,
  timeScale: 10
};

export const SIG_S = 360;

export const KINDS = {
  Os: { color: '#2f7fd1', cars: 3, carLen: 26 },
  Sp: { color: '#d18a2f', cars: 4, carLen: 26 },
  R: { color: '#c0392b', cars: 5, carLen: 26 },
  Ex: { color: '#8e44ad', cars: 5, carLen: 26 },
  Nex: { color: '#6d4c41', cars: 6, carLen: 22 }
};
