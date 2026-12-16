import { stationLayout } from './layout.js';

// SVG ikony pro menu: jednotný obrysový styl (barva se bere z CSS), žádné emoji.

const CLOUD = 'M7 17a4 4 0 0 1-.4-7.98A5.5 5.5 0 0 1 17 8.6 3.9 3.9 0 0 1 17 17z';

const SUN_RAYS = 'M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4';

const SHAPES = {
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  infinity: '<path d="M7 8c-2.2 0-4 1.8-4 4s1.8 4 4 4c4 0 6-8 10-8 2.2 0 4 1.8 4 4s-1.8 4-4 4c-4 0-6-8-10-8z"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.6 9.5a2.5 2.5 0 1 1 3.4 2.3c-.7.3-1 .8-1 1.5M12 17h.01"/>',
  play: '<circle cx="12" cy="12" r="9"/><path d="M10 8.5l5.5 3.5-5.5 3.5z"/>',
  sound: '<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11"/>',
  bell: '<path d="M6 16v-5a6 6 0 0 1 12 0v5l1.5 2h-15zM10 20a2 2 0 0 0 4 0"/>',
  horn: '<path d="M3 10v4h3l8 4V6l-8 4zM17 8v8M20 6v12"/>',
  whistle: '<circle cx="9" cy="14" r="5"/><path d="M13 11h8v3h-6M9 14v.01M6 5l1.5 2.5M11 4.5l-.5 3"/>',
  board: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 12h18M8 5v14M14 5v14"/>',
  wind: '<path d="M3 9h10a3 3 0 1 0-3-3M3 15h14a3 3 0 1 1-3 3M3 12h7"/>',
  trophy: '<path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H4v2a3 3 0 0 0 4 2.8M16 6h4v2a3 3 0 0 1-4 2.8M12 13v4M8 20h8M10 17h4"/>',
  book: '<path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H11v15H5.5A1.5 1.5 0 0 0 4 20.5zM20 5.5A1.5 1.5 0 0 0 18.5 4H13v15h5.5a1.5 1.5 0 0 1 1.5 1.5z"/>',
  list: '<path d="M6 7h12M6 12h12M6 17h8"/>',
  moon: '<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="' + SUN_RAYS + '"/>',
  sunrise: '<path d="M3 18h18M7 18a5 5 0 0 1 10 0M12 9V4M9.5 6.5L12 4l2.5 2.5"/>',
  sunset: '<path d="M3 18h18M7 18a5 5 0 0 1 10 0M12 4v5M9.5 6.5L12 9l2.5-2.5"/>',
  dusk: '<path d="M3 18h18M7 18a5 5 0 0 1 10 0M18 4l.8 1.8 1.8.8-1.8.8L18 9.2l-.8-1.8-1.8-.8 1.8-.8z"/>',
  rain: '<g transform="translate(0 -3)"><path d="' + CLOUD + '"/></g><path d="M8 18l-1 3M12 18l-1 3M16 18l-1 3"/>',
  snow: '<g transform="translate(0 -3)"><path d="' + CLOUD + '"/></g><circle cx="8" cy="19.5" r=".9"/><circle cx="12" cy="21" r=".9"/><circle cx="16" cy="19.5" r=".9"/>',
  fog: '<path d="M3 8h14M6 12h15M3 16h12M8 20h12"/>',
  dice: '<rect x="4" y="4" width="16" height="16" rx="3"/><circle cx="9" cy="9" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="15" cy="15" r="1"/>'
};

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
  const heights = [6, 10, 14, 18];
  const bars = heights.map((h, i) => {
    const filled = i < level;

    return '<rect x="' + (3 + i * 5) + '" y="' + (21 - h) + '" width="3.4" height="' + h + '" rx="1" ' +
      'fill="currentColor" stroke="none" opacity="' + (filled ? 1 : 0.22) + '"/>';
  }).join('');

  return wrap(bars, size || 36);
}

// Mapka stanice se kreslí ze stejného rozložení jako scéna ve hře (layout.js), takže ukazuje skutečnou
// geometrii: koleje, nástupiště, přejezdy, sever i druhou trať s křížením.
export function stationMap(station) {
  const layout = stationLayout(station);
  const parts = [];

  layout.roads.forEach((r) => {
    parts.push('<line x1="' + r.x + '" y1="0" x2="' + r.x + '" y2="420" stroke-width="26" opacity="0.22"/>');
  });

  layout.lines.forEach((l) => {
    const cls = l.kind === 'line' ? ' class="mapLine"' : '';

    parts.push('<line x1="' + l.x1 + '" y1="' + l.y1 + '" x2="' + l.x2 + '" y2="' + l.y2 + '"' + cls + '/>');
  });

  layout.platforms.forEach((p) => {
    parts.push('<rect x="' + p.x + '" y="' + p.y + '" width="' + p.w + '" height="' + p.h + '" fill="currentColor" stroke="none" opacity="0.45"/>');
  });

  if (layout.diamond) {
    const d = layout.diamond;

    parts.push('<rect x="' + (d.x - 18) + '" y="' + (d.y - 18) + '" width="36" height="36" transform="rotate(45 ' + d.x + ' ' + d.y + ')" class="mapLine"/>');
  }

  return '<svg viewBox="-40 0 1240 420" fill="none" stroke="currentColor" stroke-width="16" stroke-linecap="round" aria-hidden="true">' + parts.join('') + '</svg>';
}
