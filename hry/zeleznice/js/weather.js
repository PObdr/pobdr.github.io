const SVG_NS = 'http://www.w3.org/2000/svg';

// Plocha, kterou počasí pokrývá (včetně okrajů mimo výřez schématu).
const AREA = { x: -40, y: -20, w: 1240, h: 460 };

// Přesah vodorovně: déšť se při pádu posouvá doleva, proto je potřeba i plocha vpravo.
const SLANT_MARGIN = 140;

const RAIN_COUNT = 110;
const SNOW_COUNT = 70;
const FOG_CLUSTERS = 18;
const FOG_LAYERS = 3;

// Id vrstvy musí být jiné než id výběru počasí v menu (weather), jinak by prvek ve schématu
// zastoupil výběr při další hře a počasí by se přestalo měnit.
const LAYER_ID = 'weatherLayer';

export const WEATHERS = [
  { id: 'clear', label: 'Jasno' },
  { id: 'rain', label: 'Déšť' },
  { id: 'snow', label: 'Sníh' },
  { id: 'fog', label: 'Mlha' }
];

// Popisek počasí do záhlaví; pro jasno prázdný.
export function weatherLabel(id) {
  const weather = WEATHERS.find((w) => w.id === id);

  return weather && weather.id !== 'clear' ? weather.label : '';
}

// Výběr počasí při startu: náhodné vybere jedno z konkrétních počasí.
export function pickWeather(choice) {
  if (choice !== 'random') {
    return choice || 'clear';
  }

  return WEATHERS[Math.floor(Math.random() * WEATHERS.length)].id;
}

// Pseudonáhodné číslo 0–1 z indexu a soli; stejné při každém sestavení vrstvy.
function noise(i, salt) {
  const v = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;

  return v - Math.floor(v);
}

function tint(color, opacity) {
  return '<rect x="-3000" y="-3000" width="7400" height="6400" fill="' + color + '" opacity="' + opacity + '"/>';
}

// Dlaždice se opakuje pod sebou, takže posun o její výšku (animace v extras.css) je bez švu.
function tiled(tile) {
  return tile + '<g transform="translate(0 ' + (-AREA.h) + ')">' + tile + '</g>';
}

function rain() {
  const lines = [];

  for (let i = 0; i < RAIN_COUNT; i++) {
    const x = AREA.x - SLANT_MARGIN + noise(i, 1) * (AREA.w + 2 * SLANT_MARGIN);
    const y = AREA.y + noise(i, 3) * AREA.h;

    lines.push('<line x1="' + x.toFixed(1) + '" y1="' + y.toFixed(1) + '" x2="' + (x - 5).toFixed(1) + '" y2="' + (y + 18).toFixed(1) + '" stroke="#b6d4f0" stroke-width="1.4" opacity="0.7"/>');
  }

  return tint('#0d1b2a', 0.2) + '<g class="rain">' + tiled('<g>' + lines.join('') + '</g>') + '</g>';
}

function snow() {
  const flakes = [];

  for (let i = 0; i < SNOW_COUNT; i++) {
    const x = AREA.x + noise(i, 1) * AREA.w;
    const y = AREA.y + noise(i, 3) * AREA.h;
    const r = 2 + noise(i, 5) * 2;

    flakes.push('<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="' + r.toFixed(1) + '" fill="#fff" opacity="0.9"/>');
  }

  return tint('#0d1b2a', 0.1) + '<g class="snow">' + tiled('<g class="sway">' + flakes.join('') + '</g>') + '</g>';
}

// Tři různé přechody průhlednosti s nesouměrně posunutým středem, aby měly mraky měkké
// a každý trochu jiný okraj.
function fogGradient(id, fx, fy, stops) {
  const items = stops.map(([offset, opacity]) => {
    return '<stop offset="' + offset + '" stop-color="#e6ecef" stop-opacity="' + opacity + '"/>';
  });

  return '<radialGradient id="' + id + '" cx="0.5" cy="0.5" r="0.5" fx="' + fx + '" fy="' + fy + '">' + items.join('') + '</radialGradient>';
}

const FOG_DEFS = '<defs>' +
  fogGradient('fogG0', 0.4, 0.42, [[0, 0.75], [0.45, 0.4], [1, 0]]) +
  fogGradient('fogG1', 0.6, 0.55, [[0, 0.65], [0.4, 0.42], [0.8, 0.12], [1, 0]]) +
  fogGradient('fogG2', 0.5, 0.35, [[0, 0.55], [0.6, 0.22], [1, 0]]) +
  '</defs>';

// Mrak je shluk překrývajících se kulatých chuchvalců různé velikosti rozptýlených po vodorovné
// elipse, takže má hrbolatý, nepravidelný obrys. Mezi mraky zůstávají průhledná místa.
function fogCluster(c) {
  const cx = AREA.x - 60 + noise(c, 6) * (AREA.w + 120);
  const cy = 15 + noise(c, 7) * 390;
  const spreadX = 90 + noise(c, 8) * 130;
  const spreadY = 22 + noise(c, 9) * 40;
  const puffs = 5 + Math.floor(noise(c, 10) * 5);
  const out = [];

  for (let p = 0; p < puffs; p++) {
    const k = c * 20 + p;
    const angle = noise(k, 11) * Math.PI * 2;
    const dist = Math.sqrt(noise(k, 12));
    const x = cx + Math.cos(angle) * dist * spreadX;
    const y = cy + Math.sin(angle) * dist * spreadY;
    const radius = 32 + noise(k, 13) * 43;
    const opacity = 0.3 + noise(k, 14) * 0.35;

    out.push('<circle cx="' + x.toFixed(0) + '" cy="' + y.toFixed(0) + '" r="' + radius.toFixed(0) +
      '" fill="url(#fogG' + (k % 3) + ')" opacity="' + opacity.toFixed(2) + '"/>');
  }

  return out.join('');
}

// Mraky se rozdělí do tří vrstev, které plynou různými směry a rychlostmi (extras.css).
function fog() {
  const layers = [];

  for (let l = 0; l < FOG_LAYERS; l++) {
    layers.push([]);
  }

  for (let c = 0; c < FOG_CLUSTERS; c++) {
    layers[c % FOG_LAYERS].push(fogCluster(c));
  }

  return FOG_DEFS + tint('#cfd8dc', 0.06) + layers.map((items, l) => {
    return '<g class="drift-' + 'abc'[l] + '">' + items.join('') + '</g>';
  }).join('');
}

const BUILDERS = { rain: rain, snow: snow, fog: fog };

// Vrstva počasí: déšť, sníh nebo mlha nad schématem, pod nočním ztmavením.
// Značky se sestaví jen jednou při změně počasí a pohyb zajistí CSS animace (extras.css),
// takže se vrstva nepřekresluje každý snímek. Při pauze hry se animace zastaví.
export class WeatherLayer {
  constructor(svg, before) {
    this.group = document.createElementNS(SVG_NS, 'g');
    this.group.setAttribute('id', LAYER_ID);
    this.group.setAttribute('pointer-events', 'none');
    svg.insertBefore(this.group, before);
    this.current = '';
    this.lastNow = null;
    this.paused = null;
  }

  render(game, id) {
    if (id !== this.current) {
      const build = BUILDERS[id];

      this.group.innerHTML = build ? build() : '';
      this.current = id;
    }

    // Hra stojí, pokud se herní čas od minulého snímku nezměnil.
    const paused = game.now === this.lastNow;

    this.lastNow = game.now;

    if (paused !== this.paused) {
      this.paused = paused;
      this.group.classList.toggle('paused', paused);
    }
  }
}
