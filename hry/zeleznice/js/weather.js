const SVG_NS = 'http://www.w3.org/2000/svg';

// Plocha, kterou počasí pokrývá (včetně okrajů mimo výřez schématu).
const AREA = { x: -40, y: -20, w: 1240, h: 460 };

// Přesah vodorovně: déšť se při pádu posouvá doleva, proto je potřeba i plocha vpravo.
const SLANT_MARGIN = 140;

const RAIN_COUNT = 110;
const SNOW_COUNT = 70;
const FOG_BIG = 8;
const FOG_SMALL = 8;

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

// Měkké chuchvalce mlhy: každý má jiný tvar, sklon, průhlednost a nesouměrné zaostření barevného přechodu,
// takže mlha nemá ostré ani pravidelné okraje a mezi nimi zůstávají průhledné mezery.
const FOG_DEFS =
  '<defs>' +
  '<radialGradient id="fogG0" cx="0.5" cy="0.5" r="0.5" fx="0.4" fy="0.45">' +
  '<stop offset="0" stop-color="#eef2f4" stop-opacity="0.7"/>' +
  '<stop offset="0.5" stop-color="#e3e9ec" stop-opacity="0.32"/>' +
  '<stop offset="1" stop-color="#e3e9ec" stop-opacity="0"/>' +
  '</radialGradient>' +
  '<radialGradient id="fogG1" cx="0.5" cy="0.5" r="0.5" fx="0.62" fy="0.55">' +
  '<stop offset="0" stop-color="#eef2f4" stop-opacity="0.6"/>' +
  '<stop offset="0.35" stop-color="#e3e9ec" stop-opacity="0.4"/>' +
  '<stop offset="0.75" stop-color="#e3e9ec" stop-opacity="0.12"/>' +
  '<stop offset="1" stop-color="#e3e9ec" stop-opacity="0"/>' +
  '</radialGradient>' +
  '<radialGradient id="fogG2" cx="0.5" cy="0.5" r="0.5" fx="0.5" fy="0.35">' +
  '<stop offset="0" stop-color="#eef2f4" stop-opacity="0.5"/>' +
  '<stop offset="0.6" stop-color="#e3e9ec" stop-opacity="0.2"/>' +
  '<stop offset="1" stop-color="#e3e9ec" stop-opacity="0"/>' +
  '</radialGradient>' +
  '</defs>';

function fogBlob(i, big) {
  const salt = big ? 0 : 20;
  const cx = AREA.x - 100 + noise(i, 6 + salt) * (AREA.w + 200);
  const cy = 10 + noise(i, 7 + salt) * 400;
  const rx = big ? 100 + noise(i, 8 + salt) * 200 : 40 + noise(i, 8 + salt) * 70;
  const ry = big ? 24 + noise(i, 9 + salt) * 50 : 12 + noise(i, 9 + salt) * 24;
  const rotation = (noise(i, 10 + salt) - 0.5) * 24;
  const opacity = 0.4 + noise(i, 11 + salt) * 0.5;

  return '<ellipse cx="' + cx.toFixed(0) + '" cy="' + cy.toFixed(0) + '" rx="' + rx.toFixed(0) + '" ry="' + ry.toFixed(0) +
    '" fill="url(#fogG' + (i % 3) + ')" opacity="' + opacity.toFixed(2) +
    '" transform="rotate(' + rotation.toFixed(1) + ' ' + cx.toFixed(0) + ' ' + cy.toFixed(0) + ')"/>';
}

function fog() {
  const slow = [];
  const fast = [];

  for (let i = 0; i < FOG_BIG; i++) {
    (i % 2 === 0 ? slow : fast).push(fogBlob(i, true));
  }

  for (let i = 0; i < FOG_SMALL; i++) {
    (i % 2 === 0 ? fast : slow).push(fogBlob(i, false));
  }

  return FOG_DEFS + tint('#cfd8dc', 0.04) +
    '<g class="drift-a">' + slow.join('') + '</g>' +
    '<g class="drift-b">' + fast.join('') + '</g>';
}

const BUILDERS = { rain: rain, snow: snow, fog: fog };

// Vrstva počasí: déšť, sníh nebo mlha nad schématem, pod nočním ztmavením.
// Zznačky se sestaví jen jednou při změně počasí a pohyb zajistí CSS animace (extras.css),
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
