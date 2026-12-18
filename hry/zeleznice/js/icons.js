import { GEO } from './config.js';
import { rowY } from './geometry.js';
import { stationLayout } from './layout.js';

// SVG ikony pro menu: jednotný obrysový styl (barva se bere z CSS), žádná emoji.

const CLOUD = 'M7 17a4 4 0 0 1-.4-7.98A5.5 5.5 0 0 1 17 8.6 3.9 3.9 0 0 1 17 17z';

const SUN_RAYS = 'M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4';

// Čtyji sloupce obtížnosti: vyplněné podle úrovně (1 až 4), ostatní jsou útlum.
function bars(level) {
  const heights = [6, 10, 14, 18];

  return heights.map((h, i) => {
    const filled = i < level;

    return '<rect x="' + (3 + i * 5) + '" y="' + (21 - h) + '" width="3.4" height="' + h + '" rx="1" ' +
      'fill="currentColor" stroke="none" opacity="' + (filled ? 1 : 0.22) + '"/>';
  }).join('');
}

const SHAPES = {
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  infinity: '<path d="M7 8c-2.2 0-4 1.8-4 4s1.8 4 4 4c4 0 6-8 10-8 2.2 0 4 1.8 4 4s-1.8 4-4 4c-4 0-6-8-10-8z"/>',
  play: '<circle cx="12" cy="12" r="9"/><path d="M10 8.5l5.5 3.5-5.5 3.5z"/>',
  sound: '<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11"/>',
  bell: '<path d="M6 16v-5a6 6 0 0 1 12 0v5l1.5 2h-15zM10 20a2 2 0 0 0 4 0"/>',
  horn: '<path d="M3 10v4h3l8 4V6l-8 4zM17 8v8M20 6v12"/>',
  whistle: '<circle cx="9" cy="14" r="5"/><path d="M13 11h8v3h-6M9 14v.01M6 5l1.5 2.5M11 4.5l-.5 3"/>',
  board: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 12h18M8 5v14M14 5v14"/>',
  wind: '<path d="M3 9h10a3 3 0 1 0-3-3M3 15h14a3 3 0 1 1-3 3M3 12h7"/>',
  trophy: '<path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H4v2a3 3 0 0 0 4 2.8M16 6h4v2a3 3 0 0 1-4 2.8M12 13v4M8 20h8M10 17h4"/>',
  book: '<path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H11v15H5.5A1.5 1.5 0 0 0 4 20.5zM20 5.5A1.5 1.5 0 0 0 18.5 4H13v15h5.5a1.5 1.5 0 0 1 1.5 1.5z"/>',
  moon: '<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="' + SUN_RAYS + '"/>',
  sunrise: '<path d="M3 18h18M7 18a5 5 0 0 1 10 0M12 9V4M9.5 6.5L12 4l2.5 2.5"/>',
  sunset: '<path d="M3 18h18M7 18a5 5 0 0 1 10 0M12 4v5M9.5 6.5L12 9l2.5-2.5"/>',
  dusk: '<path d="M3 18h18M7 18a5 5 0 0 1 10 0M18 4l.8 1.8 1.8.8-1.8.8L18 9.2l-.8-1.8-1.8-.8 1.8-.8z"/>',
  rain: '<g transform="translate(0 -3)"><path d="' + CLOUD + '"/></g><path d="M8 18l-1 3M12 18l-1 3M16 18l-1 3"/>',
  snow: '<g transform="translate(0 -3)"><path d="' + CLOUD + '"/></g><circle cx="8" cy="19.5" r=".9"/><circle cx="12" cy="21" r=".9"/><circle cx="16" cy="19.5" r=".9"/>',
  fog: '<path d="M3 8h14M6 12h15M3 16h12M8 20h12"/>',
  dice: '<rect x="4" y="4" width="16" height="16" rx="3"/><circle cx="9" cy="9" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="15" cy="15" r="1"/>',

  // Ikony úspěchů.
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  ticket: '<path d="M4 7h16v3a2 2 0 0 0 0 4v3H4v-3a2 2 0 0 0 0-4zM14 8v2M14 11v2M14 14v2"/>',
  signal: '<rect x="8" y="2" width="8" height="14" rx="2"/><circle cx="12" cy="6" r="1"/><circle cx="12" cy="9" r="1"/><circle cx="12" cy="12" r="1"/><path d="M12 16v6M9 22h6"/>',
  medal: '<circle cx="12" cy="14" r="6"/><path d="M8.5 9.5L6 3h4l2 4M15.5 9.5L18 3h-4l-2 4M10 14l1.5 1.5L14.5 12"/>',
  ribbon: '<circle cx="12" cy="9" r="6"/><path d="M8.5 14L7 22l5-3 5 3-1.5-8M12 6v6M10 7.5l2-1.5"/>',
  station: '<path d="M3 20h18M5 20V10l7-5 7 5v10M9 20v-6h6v6M10 10h4"/>',
  star: '<path d="M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.6 6.6 19.5l1.2-6L3.3 9.3l6.1-.7z"/>',
  calendar: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M8 3v4M16 3v4M9 15l2 2 4-4"/>',
  calendarGrid: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M8 3v4M16 3v4M8 14h1M12 14h1M16 14h1M8 17h1M12 17h1M16 17h1"/>',
  bricks: '<rect x="3" y="5" width="18" height="14" rx="1"/><path d="M3 9.7h18M3 14.3h18M9 5v4.7M15 9.7v4.6M9 14.3V19"/>',
  hourglass: '<path d="M7 3h10M7 21h10M8 3v3a4 4 0 0 0 1.6 3.2L12 12l-2.4 2.8A4 4 0 0 0 8 18v3M16 3v3a4 4 0 0 1-1.6 3.2L12 12l2.4 2.8A4 4 0 0 1 16 18v3"/>',
  stopwatch: '<circle cx="12" cy="14" r="7"/><path d="M12 14l3-3M10 3h4M12 3v4"/>',
  dial: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l4 2M12 3v1.5M21 12h-1.5M12 21v-1.5M3 12h1.5"/>',
  checkClock: '<circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.7 2.7L16 9.5"/>',
  train: '<rect x="6" y="3" width="12" height="15" rx="3"/><path d="M6 12h12M9 7h6M9 15.5h.01M15 15.5h.01M9 18l-2 3M15 18l2 3"/>',
  tree: '<circle cx="12" cy="9" r="5"/><path d="M12 14v7M9 21h6"/>',
  town: '<path d="M3 20h18M5 20v-9h5v9M10 20V7h6v13M16 20v-6h3v6M12 10h2M12 13h2"/>',
  shuffle: '<path d="M3 6h5l8 12h5M3 18h5l2.5-3.8M13.5 8.2L16 6h5M18 3l3 3-3 3M18 15l3 3-3 3"/>',
  ford: '<path d="M3 9h18M7 9v3M12 9v3M17 9v3M3 16c2 0 2-2 4.5-2S10 16 12 16s2.5-2 4.5-2S19 16 21 16M3 20c2 0 2-2 4.5-2S10 20 12 20s2.5-2 4.5-2S19 20 21 20"/>',
  church: '<path d="M12 2v4M10 4h4M12 6l5 5v10H7V11zM10 21v-4a2 2 0 0 1 4 0v4"/>',
  cross: '<path d="M5 5l14 14M19 5L5 19"/><circle cx="12" cy="12" r="2"/>',
  map: '<path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14"/>',
  crown: '<path d="M3 8l4 4 5-7 5 7 4-4-2 11H5z"/>',
  sparkle: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z"/>',
  bullseye: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  owl: '<circle cx="9" cy="10" r="2.5"/><circle cx="15" cy="10" r="2.5"/><path d="M7 4l2 2M17 4l-2 2M6 7c-1 3-1 8 3 12h6c4-4 4-9 3-12M11 13.5h2L12 15z"/>',
  alarm: '<circle cx="12" cy="13" r="7"/><path d="M12 9v4l2.5 1.5M4 5l3-2M20 5l-3-2"/>',
  rainbow: '<path d="M3 18a9 9 0 0 1 18 0M6.5 18a5.5 5.5 0 0 1 11 0M10 18a2 2 0 0 1 4 0"/>',
  crossing: '<path d="M12 12v9M5 5l14 8M19 5L5 13"/>',
  car: '<path d="M3 16v-3l2-5h14l2 5v3zM7 19v-3M17 19v-3M5 12h14"/>',
  thumb: '<path d="M7 11l4-8a2 2 0 0 1 2 2v4h6a2 2 0 0 1 2 2l-1 7a2 2 0 0 1-2 2H7zM3 11h4v10H3z"/>',

  // Ochránce přejezdů (klíč pedestrian) a Strážce přejezdů (klíč stop): názvy klíčů jsou staré, ikony
  // jsou štít s přejezdovým křížem a přejezd (kříž na sloupku) uvnitř kruhové bubliny.
  pedestrian: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M8.5 8.5l7 7M15.5 8.5l-7 7"/>',
  stop: '<circle cx="12" cy="12" r="10"/><path d="M8 7l8 6M16 7l-8 6M12 10v8M9.5 18h5"/>',
  bullet: '<path d="M2 14c0-3 3-6 8-6h8c3 0 4 2 4 6zM2 14v3h20v-3M6 11h3M11 11h3M6 20l2-3M18 20l-2-3"/>',
  bulletFast: '<path d="M6 14c0-3 2-6 6-6h6c3 0 4 2 4 6zM6 14v3h16v-3M10 11h3M2 9h3M1 12h3M2 15h2M8 20l1.5-3M19 20l-1.5-3"/>',
  bus: '<rect x="4" y="4" width="16" height="14" rx="2"/><path d="M4 11h16M8 18v2M16 18v2M7 15h.01M17 15h.01M7 7h4"/>',
  freight: '<path d="M2 15h20M3 8h8v7H3zM13 8h8v7h-8z"/><circle cx="6" cy="18" r="1.5"/><circle cx="9" cy="18" r="1.5"/><circle cx="15" cy="18" r="1.5"/><circle cx="18" cy="18" r="1.5"/>',
  box: '<path d="M3 7l9-4 9 4v10l-9 4-9-4zM3 7l9 4 9-4M12 11v10"/>',
  truck: '<path d="M2 6h11v10H2zM13 9h4l4 4v3h-8"/><circle cx="6" cy="18.5" r="1.7"/><circle cx="17" cy="18.5" r="1.7"/>',
  suitcase: '<rect x="3" y="8" width="18" height="12" rx="2"/><path d="M9 8V5h6v3M3 13h18M11 13v2h2v-2"/>',
  repeat: '<path d="M17 3l3 3-3 3M4 11V9a3 3 0 0 1 3-3h13M7 21l-3-3 3-3M20 13v2a3 3 0 0 1-3 3H4"/>',
  rails: '<path d="M8 3L5 21M16 3l3 18M6.5 8h11M5.8 13h12.4M5.3 18h13.4"/>',
  flag: '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
  shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6zM9 12l2 2 4-4"/>',
  sprout: '<path d="M12 21v-9M12 12c0-4-3-6-7-6 0 4 3 6 7 6zM12 14c0-3 2-5 6-5 0 3-2 5-6 5z"/>',
  loop: '<path d="M3 12h5M16 12h5M8 12c0-4 8-4 8 0M8 12c0 4 8 4 8 0"/>',
  tower: '<path d="M7 3h10l-1 5H8zM9 8l-2 13M15 8l2 13M8 14h8M7.5 21h9"/>',
  signpost: '<path d="M12 3v18M5 6h10l3 2.5-3 2.5H5zM19 14H9l-3 2.5L9 19h10z"/>',
  diff1: bars(1),
  diff2: bars(2),
  diff3: bars(3),
  diff4: bars(4)
};

// Okraje mapky stanice na schématu: vodorovně od západího po východní návěstidlo, svisle podle kolejí.
const MAP_X = { from: 90, to: 1150 };
const MAP_MARGIN = 34;
const MAP_EXTRA = 120;

function wrap(content, size) {
  return '<svg viewBox="0 0 24 24" width="' + size + '" height="' + size + '" fill="none" stroke="currentColor" ' +
    'stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + content + '</svg>';
}

// Ikona podle názvu; neznámý název dá prázdnou ikonu.
export function icon(name, size) {
  return wrap(SHAPES[name] || '', size || 36);
}

// Obtížnost jako čtyři sloupce, vyplněné podle úrovně (1 až 4), ostatní jsou útlum.
export function difficultyIcon(level, size) {
  return wrap(bars(level), size || 36);
}

// Svislý rozsah mapky: koleje stanice s okrajem; severní větev a druhá trať dostanou navíc místo,
// aby byly vidět.
function mapBounds(station) {
  const rows = station.tracks.map((t) => t.row);
  let top = rowY(Math.min(...rows)) - MAP_MARGIN;
  let bottom = rowY(Math.max(...rows)) + MAP_MARGIN;

  if (station.north) {
    top = Math.min(top, rowY(GEO.northRow) - MAP_EXTRA);
  }

  if (station.line) {
    top = Math.min(top, GEO.y0 - MAP_EXTRA);
    bottom = Math.max(bottom, GEO.y0 + MAP_EXTRA);
  }

  return { x0: MAP_X.from, x1: MAP_X.to, y0: top, y1: bottom };
}

// Ořez úsečky obdélníkem (Liang–Barsky); úsečka mimo něj vrátí null.
function clipLine(l, b) {
  const dx = l.x2 - l.x1;
  const dy = l.y2 - l.y1;
  const p = [-dx, dx, -dy, dy];
  const q = [l.x1 - b.x0, b.x1 - l.x1, l.y1 - b.y0, b.y1 - l.y1];
  let t0 = 0;
  let t1 = 1;

  for (let i = 0; i < 4; i++) {
    if (p[i] === 0) {
      if (q[i] < 0) {
        return null;
      }
    } else {
      const r = q[i] / p[i];

      if (p[i] < 0) {
        if (r > t1) {
          return null;
        }

        t0 = Math.max(t0, r);
      } else {
        if (r < t0) {
          return null;
        }

        t1 = Math.min(t1, r);
      }
    }
  }

  return { x1: l.x1 + t0 * dx, y1: l.y1 + t0 * dy, x2: l.x1 + t1 * dx, y2: l.y1 + t1 * dy, kind: l.kind };
}

function mapLine(l) {
  return '<line class="map-' + l.kind + '" x1="' + l.x1.toFixed(1) + '" y1="' + l.y1.toFixed(1) + '" x2="' + l.x2.toFixed(1) + '" y2="' + l.y2.toFixed(1) + '"/>';
}

// Stylizovaná mapka stanice generovaná z rozložení (layout.js), tedy ze stejných dat jako scéna:
// bez pozadí, ořezaná na rozsah stanice. Hlavní kolej je výraznější, vedlejší koleje tenké s nástupišti,
// silnice přerušovaně, druhá trať žlutě s křížením. Barvy a tloušťky dává CSS (třída map-*).
export function stationMap(station) {
  const layout = stationLayout(station);
  const b = mapBounds(station);
  const parts = [];

  layout.roads.forEach((r) => {
    parts.push('<line class="map-road" x1="' + r.x + '" y1="' + b.y0 + '" x2="' + r.x + '" y2="' + b.y1 + '"/>');
  });

  layout.lines.forEach((l) => {
    const clipped = clipLine(l, b);

    if (clipped) {
      parts.push(mapLine(clipped));
    }
  });

  layout.platforms.forEach((p) => {
    parts.push('<rect class="map-platform" x="' + p.x + '" y="' + p.y + '" width="' + p.w + '" height="' + p.h + '" rx="5"/>');
  });

  if (layout.diamond) {
    const d = layout.diamond;

    parts.push('<rect class="map-diamond" x="' + (d.x - 15) + '" y="' + (d.y - 15) + '" width="30" height="30" transform="rotate(45 ' + d.x + ' ' + d.y + ')"/>');
  }

  const box = [b.x0, b.y0, b.x1 - b.x0, b.y1 - b.y0].join(' ');

  return '<svg viewBox="' + box + '" preserveAspectRatio="xMidYMid meet" aria-hidden="true">' + parts.join('') + '</svg>';
}
