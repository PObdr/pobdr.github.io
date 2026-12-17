const SVG_NS = 'http://www.w3.org/2000/svg';

// Plocha, kterou počasí pokrývá: mnohem větší než výřez schématu (–40 až 1200 na šířku, 0 až 420
// na výšku), aby pršelo a sněžilo i na okrajích, které se ukáží na širokých nebo vysokých obrazovkách.
const AREA = { x: -500, y: -300, w: 2240, h: 1020 };

// Déšť se při pádu posouvá doleva: na každé čtyři jednotky výšky přibližně 1,1 jednotky na šířku.
const RAIN_DX = 5;
const RAIN_DY = 18;
const RAIN_SHIFT = AREA.h * RAIN_DX / RAIN_DY;

// Více vrstev s různými rychlostmi a hustotou: jejich součet se neopakuje tak zřetelně jako jedna vrstva.
// dur je doba jednoho průchodu plochou v sekundách.
const RAIN_LAYERS = [
  { seed: 1, count: 300, length: 18, width: 1.4, opacity: 0.7, dur: 2.0 },
  { seed: 2, count: 220, length: 13, width: 1.1, opacity: 0.5, dur: 2.9 },
  { seed: 3, count: 120, length: 24, width: 1.8, opacity: 0.8, dur: 1.5 }
];

const SNOW_LAYERS = [
  { seed: 1, count: 130, rMin: 1.5, rMax: 3, opacity: 0.8, dur: 38, sway: 5.5 },
  { seed: 2, count: 90, rMin: 2, rMax: 4, opacity: 0.9, dur: 26, sway: 4 },
  { seed: 3, count: 50, rMin: 3.5, rMax: 5.5, opacity: 0.95, dur: 18, sway: 3 }
];

// Mlha se rozprostírá po stejném území jako déšť a sníh.
const FOG_AREA = { x: -300, w: 1800, y: -150, h: 720 };
const FOG_CLUSTERS = 26;
const FOG_LAYERS = 3;

// Při změně počasí se stará vrstva plynule ztratí (FADE_MS) a pak se postaví nová, která se zase objeví.
const FADE_MS = 1500;

// Náhodné počasí: počasí se mění po úsecích dlouhých MIN_SPAN až MAX_SPAN herních minut. Další počasí se
// vybírá podle přechodů (váhy): z jasna nejčastěji déšť nebo sníh, po déšti často jasno atd. Stejné
// počasí dvakrát po sobě nenastane.
const MIN_SPAN = 20;
const MAX_SPAN = 40;
const TRANSITIONS = {
  clear: [['rain', 0.35], ['fog', 0.3], ['snow', 0.35]],
  rain: [['clear', 0.45], ['fog', 0.3], ['snow', 0.25]],
  snow: [['clear', 0.4], ['fog', 0.35], ['rain', 0.25]],
  fog: [['clear', 0.5], ['rain', 0.3], ['snow', 0.2]]
};

// Id vrstvy musí být jiné než id výběru počasí v menu (weather), jinak by prvek ve schématu
// zastoupil výběr při další hře a počasí by se přestalo měnit.
const LAYER_ID = 'weatherLayer';
const STYLE_ID = 'weatherStyle';

// Animace déště a sněhu: pohyb zajišťuje CSS, vrstva se nepřekresluje každý snímek. Dobu průchodu
// zadává každá vrstva zvlášť (inline), zde jsou jen klíčové snímky. Za sněhu má tráva bílou barvu.
const STYLE = '@keyframes wxRain { from { transform: translate(0, 0); } to { transform: translate(' +
  (-RAIN_SHIFT).toFixed(1) + 'px, ' + AREA.h + 'px); } }' +
  '@keyframes wxSnow { from { transform: translateY(0); } to { transform: translateY(' + AREA.h + 'px); } }' +
  '@keyframes wxSway { from { transform: translateX(-18px); } to { transform: translateX(18px); } }' +
  '#weatherLayer .wx-rain { animation: wxRain linear infinite; }' +
  '#weatherLayer .wx-snow { animation: wxSnow linear infinite; }' +
  '#weatherLayer .wx-sway { animation: wxSway ease-in-out infinite alternate; }' +
  '#weatherLayer.paused .wx-rain, #weatherLayer.paused .wx-snow, #weatherLayer.paused .wx-sway { animation-play-state: paused; }' +
  '#weatherLayer { transition: opacity ' + FADE_MS + 'ms; }' +
  '#scheme { transition: background-color 1.5s; }' +
  '#scheme.snowy { background-color: #dde6ea; }' +
  '#scheme.rainy { background-color: #223222; }';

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

// Popisek včetně jasna (pro hlášení o změně počasí).
export function weatherName(id) {
  const weather = WEATHERS.find((w) => w.id === id);

  return weather ? weather.label : '';
}

// Výběr počasí při startu: náhodné vybere jedno z konkrétních počasí.
export function pickWeather(choice) {
  if (choice !== 'random') {
    return choice || 'clear';
  }

  return WEATHERS[Math.floor(Math.random() * WEATHERS.length)].id;
}

// Následující počasí po aktuálním (vždy jiné).
export function nextWeather(current) {
  const options = TRANSITIONS[current] || TRANSITIONS.clear;
  const total = options.reduce((sum, item) => sum + item[1], 0);
  let roll = Math.random() * total;

  for (const item of options) {
    roll -= item[1];

    if (roll < 0) {
      return item[0];
    }
  }

  return options[0][0];
}

// Délka dalšího úsek počasí v herních sekundách.
export function weatherSpan() {
  return (MIN_SPAN + Math.random() * (MAX_SPAN - MIN_SPAN)) * 60;
}

// Pseudonáhodné číslo 0–1 z indexu a soli; stejné při každém sestavení vrstvy.
function noise(i, salt) {
  const v = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;

  return v - Math.floor(v);
}

function tint(color, opacity) {
  return '<rect x="-3000" y="-3000" width="7400" height="6400" fill="' + color + '" opacity="' + opacity + '"/>';
}

// Dlaždice se opakuje pod sebou, takže posun o její výšku je bez švu.
function tiled(tile) {
  return tile + '<g transform="translate(0 ' + (-AREA.h) + ')">' + tile + '</g>';
}

// Zápornou prodlevou začne každá vrstva animaci jinde, aby nebyly vrstvy zarovnané.
function timing(seed, dur) {
  return 'animation-duration:' + dur + 's;animation-delay:-' + (noise(seed, 20) * dur).toFixed(2) + 's';
}

function rainLayer(layer) {
  const lines = [];
  const slant = layer.length * RAIN_DX / RAIN_DY;

  for (let i = 0; i < layer.count; i++) {
    const k = i + layer.seed * 1000;
    const x = AREA.x + noise(k, 1) * (AREA.w + RAIN_SHIFT);
    const y = AREA.y + noise(k, 3) * AREA.h;

    lines.push('<line x1="' + x.toFixed(1) + '" y1="' + y.toFixed(1) + '" x2="' + (x - slant).toFixed(1) + '" y2="' + (y + layer.length).toFixed(1) +
      '" stroke="#b6d4f0" stroke-width="' + layer.width + '" opacity="' + layer.opacity + '"/>');
  }

  return '<g class="wx-rain" style="' + timing(layer.seed, layer.dur) + '">' + tiled('<g>' + lines.join('') + '</g>') + '</g>';
}

function snowLayer(layer) {
  const flakes = [];

  for (let i = 0; i < layer.count; i++) {
    const k = i + layer.seed * 1000;
    const x = AREA.x + noise(k, 1) * AREA.w;
    const y = AREA.y + noise(k, 3) * AREA.h;
    const r = layer.rMin + noise(k, 5) * (layer.rMax - layer.rMin);

    flakes.push('<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="' + r.toFixed(1) + '" fill="#fff" opacity="' + layer.opacity + '"/>');
  }

  const sway = '<g class="wx-sway" style="' + timing(layer.seed + 7, layer.sway) + '">' + flakes.join('') + '</g>';

  return '<g class="wx-snow" style="' + timing(layer.seed, layer.dur) + '">' + tiled(sway) + '</g>';
}

function rain() {
  return tint('#0d1b2a', 0.2) + RAIN_LAYERS.map(rainLayer).join('');
}

function snow() {
  return tint('#0d1b2a', 0.04) + SNOW_LAYERS.map(snowLayer).join('');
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
  const cx = FOG_AREA.x + noise(c, 6) * FOG_AREA.w;
  const cy = FOG_AREA.y + noise(c, 7) * FOG_AREA.h;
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
// Značky se sestaví jen jednou při změně počasí a pohyb zajišťuje CSS animace, takže se vrstva nepřekresluje
// každý snímek. Při pauze hry se animace zastaví. Za sněhu a déště mění barvu trávy (pozadí schématu).
// Při změně počasí se stará vrstva plynule ztratí, pak se postaví nová a plynule se objeví.
export class WeatherLayer {
  constructor(svg, before) {
    this.svg = svg;
    this.group = document.createElementNS(SVG_NS, 'g');
    this.group.setAttribute('id', LAYER_ID);
    this.group.setAttribute('pointer-events', 'none');
    svg.insertBefore(this.group, before);
    this.current = '';
    this.target = '';
    this.timer = null;
    this.lastNow = null;
    this.paused = null;

    if (!document.getElementById(STYLE_ID)) {
      const style = document.createElement('style');

      style.id = STYLE_ID;
      style.textContent = STYLE;
      document.head.appendChild(style);
    }
  }

  // Počáteční počasí (nová hra) se objeví hned, pozdější změny plynule.
  change(id) {
    this.target = id;
    this.svg.classList.toggle('snowy', id === 'snow');
    this.svg.classList.toggle('rainy', id === 'rain');

    if (this.timer) {
      clearTimeout(this.timer);
    }

    if (!this.current) {
      this.apply();

      return;
    }

    this.group.style.opacity = '0';
    this.timer = setTimeout(() => this.apply(), FADE_MS);
  }

  apply() {
    const build = BUILDERS[this.target];

    this.timer = null;
    this.group.innerHTML = build ? build() : '';
    this.current = this.target;
    this.group.style.opacity = '1';
  }

  render(game, id) {
    if (id !== this.target) {
      this.change(id);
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
