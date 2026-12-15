const SVG_NS = 'http://www.w3.org/2000/svg';

// Plocha, kterou počasí pokrývá (včetně okrajů mimo výřez schématu).
const AREA = { x: -40, y: -20, w: 1240, h: 460 };

const RAIN_COUNT = 110;
const SNOW_COUNT = 70;
const FOG_BANDS = 4;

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

// Pseudonáhodné číslo 0–1 z indexu a soli; stejné v každém snímku, takže se částice neházejí.
function noise(i, salt) {
  const v = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;

  return v - Math.floor(v);
}

function wrap(value, size) {
  return ((value % size) + size) % size;
}

function tint(color, opacity) {
  return '<rect x="-3000" y="-3000" width="7400" height="6400" fill="' + color + '" opacity="' + opacity + '"/>';
}

function rain(t) {
  const phase = t * 30;
  const out = [tint('#0d1b2a', 0.14)];

  for (let i = 0; i < RAIN_COUNT; i++) {
    const x = AREA.x + noise(i, 1) * AREA.w;
    const y = AREA.y + wrap(noise(i, 3) * AREA.h + phase * (0.8 + noise(i, 2) * 0.5), AREA.h);

    out.push('<line x1="' + x.toFixed(1) + '" y1="' + y.toFixed(1) + '" x2="' + (x - 4).toFixed(1) + '" y2="' + (y + 14).toFixed(1) + '" stroke="#9fc4e8" stroke-width="1" opacity="0.55"/>');
  }

  return out.join('');
}

function snow(t) {
  const phase = t * 6;
  const out = [tint('#0d1b2a', 0.06)];

  for (let i = 0; i < SNOW_COUNT; i++) {
    const drift = Math.sin(t * 0.4 + noise(i, 4) * 6.28) * 12;
    const x = AREA.x + noise(i, 1) * AREA.w + drift;
    const y = AREA.y + wrap(noise(i, 3) * AREA.h + phase * (0.5 + noise(i, 2) * 0.8), AREA.h);
    const r = 1.5 + noise(i, 5) * 1.8;

    out.push('<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="' + r.toFixed(1) + '" fill="#fff" opacity="0.85"/>');
  }

  return out.join('');
}

function fog(t) {
  const out = [tint('#cfd8dc', 0.3)];

  for (let i = 0; i < FOG_BANDS; i++) {
    const cx = AREA.x + wrap(noise(i, 6) * AREA.w + t * 1.5, AREA.w);
    const cy = 40 + i * 110;

    out.push('<ellipse cx="' + cx.toFixed(1) + '" cy="' + cy + '" rx="280" ry="55" fill="#e8eef2" opacity="0.2"/>');
  }

  return out.join('');
}

const RENDERERS = { rain: rain, snow: snow, fog: fog };

// Vrstva počasí: déšť, sníh nebo mlha nad schématem, pod nočním ztmavením.
// Animace se řídí herním časem, takže se při pauze zastaví.
export class WeatherLayer {
  constructor(svg, before) {
    this.group = document.createElementNS(SVG_NS, 'g');
    this.group.setAttribute('id', 'weather');
    this.group.setAttribute('pointer-events', 'none');
    svg.insertBefore(this.group, before);
    this.current = '';
  }

  render(game, id) {
    const draw = RENDERERS[id];

    if (!draw) {
      if (this.current !== '') {
        this.group.innerHTML = '';
        this.current = '';
      }

      return;
    }

    this.current = id;
    this.group.innerHTML = draw(game.now);
  }
}
