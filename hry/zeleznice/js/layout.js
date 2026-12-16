import { GEO } from './config.js';
import { rowY, trackStart, trackEnd, platformSpan } from './geometry.js';

// Rozložení stanice jako čistá data: úsečky kolejí, nástupiště, silnice a křížení druhé tratě.
// Podle něj se kreslí scéna ve hře (view.js) i mapky stanic v menu (icons.js), takže nová stanice
// získá obě zobrazení jen tím, že je přidána do stations.js. Druh úseků: main (hlavní kolej a její
// prodloužení na trať), track (ostatní koleje a odbočky), line (druhá trať) a north (severní větev).
export function stationLayout(station) {
  const lines = [];
  const platforms = [];
  const roads = station.crossings.map((id) => ({ id: id, x: GEO.cross[id] }));

  function segment(x1, y1, x2, y2, kind) {
    lines.push({ x1: x1, y1: y1, x2: x2, y2: y2, kind: kind || 'track' });
  }

  segment(GEO.railMin, GEO.y0, trackStart(0), GEO.y0, 'main');
  segment(trackEnd(0), GEO.y0, GEO.railMax, GEO.y0, 'main');

  station.tracks.forEach((t) => {
    const y = rowY(t.row);

    segment(trackStart(t.row), y, trackEnd(t.row), y, t.row === 0 ? 'main' : 'track');

    if (t.platform) {
      const span = platformSpan(t.row);

      platforms.push({ x: span.from, y: t.row < 0 ? y - 20 : y + 8, w: span.to - span.from, h: 12 });
    }

    if (t.row !== 0) {
      const k = Math.abs(t.row);
      const sgn = Math.sign(t.row);
      const xw = GEO.xW0 + (k - 1) * GEO.sp;
      const xe = GEO.xE0 + GEO.dx - (k - 1) * GEO.sp;

      segment(xw, rowY(sgn * (k - 1)), xw + GEO.dx, y);
      segment(xe, rowY(sgn * (k - 1)), xe - GEO.dx, y);
    }
  });

  if (station.north) {
    segment(GEO.northEdge.x, GEO.northEdge.y, trackStart(GEO.northRow), rowY(GEO.northRow), 'north');
  }

  if (station.line) {
    segment(GEO.diamond.x, GEO.lineEdge.U, GEO.diamond.x, GEO.lineEdge.D, 'line');
  }

  return {
    lines: lines,
    platforms: platforms,
    roads: roads,
    diamond: station.line ? { x: GEO.diamond.x, y: GEO.y0 } : null
  };
}
