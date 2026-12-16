// SVG ikony pro menu: jednotný obrysový styl (barva se bere z CSS), žádné emoji.

const CLOUD = 'M7 17a4 4 0 0 1-.4-7.98A5.5 5.5 0 0 1 17 8.6 3.9 3.9 0 0 1 17 17z';

const SUN_RAYS = 'M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4';

const SHAPES = {
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  infinity: '<path d="M7 8c-2.2 0-4 1.8-4 4s1.8 4 4 4c4 0 6-8 10-8 2.2 0 4 1.8 4 4s-1.8 4-4 4c-4 0-6-8-10-8z"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.6 9.5a2.5 2.5 0 1 1 3.4 2.3c-.7.3-1 .8-1 1.5M12 17h.01"/>',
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

// Schematická mapka stanice: hlavní kolej, vedlejší koleje s nástupišti, přejezdy, sever a druhá trať.
export function stationMap(station) {
  const y0 = 32;
  const step = 9;
  const parts = ['<line x1="4" y1="' + y0 + '" x2="116" y2="' + y0 + '"/>'];

  station.tracks.forEach((t) => {
    const y = y0 + t.row * step;

    if (t.row !== 0) {
      parts.push('<line x1="38" y1="' + y + '" x2="82" y2="' + y + '"/>');
      parts.push('<line x1="28" y1="' + y0 + '" x2="38" y2="' + y + '"/>');
      parts.push('<line x1="92" y1="' + y0 + '" x2="82" y2="' + y + '"/>');
    }

    if (t.platform) {
      const py = y + (t.row < 0 ? -6 : 3);

      parts.push('<rect x="48" y="' + py + '" width="24" height="3" fill="currentColor" stroke="none" opacity="0.45"/>');
    }
  });

  station.crossings.forEach((id) => {
    const x = id === 'W' ? 14 : 106;

    parts.push('<line x1="' + x + '" y1="6" x2="' + x + '" y2="58" stroke-dasharray="3 3" opacity="0.55"/>');
  });

  if (station.north) {
    parts.push('<line x1="14" y1="2" x2="38" y2="' + (y0 - step) + '"/>');
  }

  if (station.line) {
    parts.push('<line x1="100" y1="0" x2="100" y2="64" class="mapLine"/>');
    parts.push('<rect x="96" y="' + (y0 - 4) + '" width="8" height="8" transform="rotate(45 100 ' + y0 + ')" class="mapLine"/>');
  }

  return '<svg viewBox="0 0 120 64" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">' + parts.join('') + '</svg>';
}
