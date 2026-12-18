import { GEO, SIG_S } from './config.js';

export function rowY(row) {
  return GEO.y0 + row * GEO.dy;
}

// Strana druhé tratě (U = od severu, D = od jihu), která kříží hlavní kolej.
export function isLineSide(side) {
  return side === 'U' || side === 'D';
}

// Výchozí cílová strana: vlak ze západu odjíždí na východ a naopak; vlak ze severu odjíždí na východ;
// vlak po druhé trati jede na její protilehlý konec.
export function opposite(side) {
  if (side === 'U') {
    return 'D';
  }

  if (side === 'D') {
    return 'U';
  }

  return side === 'W' ? 'E' : (side === 'E' ? 'W' : 'E');
}

// Zobrazené označení strany: západ (Z), východ (V), sever (S) a jih (J). Interně se používají klíče
// W, E, N a u druhé tratě U a D.
export function sideName(side) {
  return { W: 'Z', E: 'V', N: 'S', U: 'S', D: 'J' }[side];
}

export function trackStart(row) {
  if (row === 0) {
    return GEO.xW0;
  }

  return GEO.xW0 + (Math.abs(row) - 1) * GEO.sp + GEO.dx;
}

export function trackEnd(row) {
  if (row === 0) {
    return GEO.xE0 + GEO.dx;
  }

  return GEO.xE0 - (Math.abs(row) - 1) * GEO.sp;
}

// Konec koleje, u kterého stojí odjezdová návěstidla; side = strana, odkud vlak přijel
// (sever se chová jako západ). Na tomto místě zastaví i projíždějící vlak čekající na odjezd.
export function stopX(side, row) {
  if (side === 'W' || side === 'N') {
    return GEO.xE0 - Math.abs(row) * GEO.sp - 25;
  }

  return GEO.xW0 + Math.abs(row) * GEO.sp + GEO.dx + 25;
}

// Střed nástupiště: uprostřed mezi oba konci koleje (shodný pro všechny koleje).
export function platformCenter(row) {
  return (stopX('W', row) + stopX('E', row)) / 2;
}

// Rozsah nástupiště na koleji: kratší než kolej, vycentrované.
export function platformSpan(row) {
  const half = GEO.platformLen / 2;
  const center = platformCenter(row);

  return { from: center - half, to: center + half };
}

// Místo zastavení čela zastavujícího vlaku: vlak stojí uprostřed nástupiště, takže ho zakrývá
// symetricky; čelo je dopředu ve směru jízdy.
export function platformStop(side, row, len) {
  const half = len / 2;

  return platformCenter(row) + (side === 'E' ? -half : half);
}

// Body od okraje mapy po začátek koleje (řetěz výhybek). Severní spojka vede přímo na začátek
// jedné koleje (GEO.northRow), ostatní koleje ze severu dostupné nejsou. U druhé tratě vede příjezd
// od okraje až ke křížení s hlavní koleí.
export function ladder(side, row) {
  if (isLineSide(side)) {
    return [
      { x: GEO.diamond.x, y: GEO.lineEdge[side] },
      { x: GEO.diamond.x, y: GEO.y0 }
    ];
  }

  if (side === 'N') {
    return [
      { x: GEO.northEdge.x, y: GEO.northEdge.y },
      { x: trackStart(GEO.northRow), y: rowY(GEO.northRow) }
    ];
  }

  const pts = [{ x: GEO.edge[side], y: GEO.y0 }];

  if (row === 0) {
    pts.push({ x: side === 'W' ? GEO.xW0 : GEO.xE0 + GEO.dx, y: GEO.y0 });
    return pts;
  }

  const sgn = Math.sign(row);

  for (let k = 1; k <= Math.abs(row); k++) {
    const a = sgn * (k - 1);
    const b = sgn * k;

    if (side === 'W') {
      const x = GEO.xW0 + (k - 1) * GEO.sp;

      pts.push({ x: x, y: rowY(a) }, { x: x + GEO.dx, y: rowY(b) });
    } else {
      const x = GEO.xE0 + GEO.dx - (k - 1) * GEO.sp;

      pts.push({ x: x, y: rowY(a) }, { x: x - GEO.dx, y: rowY(b) });
    }
  }

  return pts;
}

// Dráha: body, kumulativní délky, značky, polohy přejezdů pozemních komunikací (cross) a polohy
// křížení s druhou traťí (diamond), obojí jako vzdálenost od začátku dráhy.
export function makePath(pts, marks) {
  const cum = [0];

  for (let i = 1; i < pts.length; i++) {
    cum.push(cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
  }

  const markDist = {};

  Object.keys(marks).forEach((key) => {
    markDist[key] = cum[marks[key]];
  });

  const cross = [];
  const diamond = [];
  const dx = GEO.diamond.x;

  ['W', 'E'].forEach((id) => {
    const cx = GEO.cross[id];

    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      const flat = Math.abs(a.y - GEO.y0) < 0.1 && Math.abs(b.y - GEO.y0) < 0.1;

      if (flat && cx >= Math.min(a.x, b.x) && cx <= Math.max(a.x, b.x)) {
        cross.push({ id: id, s: cum[i] + Math.abs(cx - a.x) });
      }
    }
  });

  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const flat = Math.abs(a.y - GEO.y0) < 0.1 && Math.abs(b.y - GEO.y0) < 0.1;
    const vertical = Math.abs(a.x - dx) < 0.1 && Math.abs(b.x - dx) < 0.1;

    if (flat && dx >= Math.min(a.x, b.x) && dx <= Math.max(a.x, b.x)) {
      diamond.push({ s: cum[i] + Math.abs(dx - a.x) });
    } else if (vertical && GEO.y0 >= Math.min(a.y, b.y) && GEO.y0 <= Math.max(a.y, b.y)) {
      diamond.push({ s: cum[i] + Math.abs(GEO.y0 - a.y) });
    }
  }

  return { pts: pts, cum: cum, length: cum[cum.length - 1], marks: markDist, cross: cross, diamond: diamond };
}

// Celá druhá trať od jednoho okraje k druhému; vlak jen projíždí přes křížení.
function linePath(side) {
  const x = GEO.diamond.x;

  return makePath([
    { x: x, y: GEO.lineEdge[side] },
    { x: x, y: GEO.lineEdge[opposite(side)] }
  ], {});
}

// Režimy: enter (vjezd a zastavení), through (průjezd), depart (odjezd) a reverse (odjezd po
// couvání, když vlak odjíždí opačným koncem koleje, než přijel). Pro stop a reverse je potřeba
// délka vlaku. exitSide je cílová strana (výchozí protilehlá). Zastavující vlak (atPlatform)
// stojí uprostřed nástupiště, projíždějící vlak čekající na odjezd stojí u odjezdového návěstidla.
// Vlak na druhé trati (U, D) má vždy jen průjezdovou cestu.
export function buildPath(side, mode, row, len, exitSide, atPlatform) {
  if (isLineSide(side)) {
    return linePath(side);
  }

  const exitTo = exitSide || opposite(side);
  const stopAt = atPlatform ? platformStop(side, row, len) : stopX(side, row);
  const stop = { x: stopAt, y: rowY(row) };
  const marks = {};
  let pts = [];

  if (mode === 'enter' || mode === 'through') {
    pts = ladder(side, row);
    marks.thIn = pts.length - 1;

    if (mode === 'enter') {
      pts.push(stop);
      return makePath(pts, marks);
    }
  } else if (mode === 'reverse') {
    const dir = side === 'E' ? -1 : 1;

    pts = [{ x: stop.x - dir * len, y: stop.y }];
  } else {
    pts = [stop];
  }

  const exit = ladder(exitTo, row).reverse();

  marks.trkOut = pts.length;
  pts = pts.concat(exit);
  marks.thOut = pts.length - 2;

  return makePath(pts, marks);
}

export function approachPath(side) {
  return makePath(ladder(side, 0), {});
}

export function posAt(path, s) {
  const pts = path.pts;
  const cum = path.cum;
  let i = 0;

  if (s >= path.length) {
    i = pts.length - 2;
  } else if (s > 0) {
    while (cum[i + 1] < s) {
      i++;
    }
  }

  const a = pts[i];
  const b = pts[i + 1];
  const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  const ux = (b.x - a.x) / len;
  const uy = (b.y - a.y) / len;
  const d = s - cum[i];

  return { x: a.x + ux * d, y: a.y + uy * d, a: Math.atan2(uy, ux) };
}

export function pathFrom(path, s) {
  const out = [];

  if (s < path.length) {
    const p = posAt(path, Math.max(0, s));

    out.push(p.x + ',' + p.y);
  }

  for (let i = 0; i < path.pts.length; i++) {
    if (path.cum[i] > s) {
      out.push(path.pts[i].x + ',' + path.pts[i].y);
    }
  }

  return out.join(' ');
}

// Vjezdové návěstidlo strany: místo, odkud vede sloupek (base), a poloha lampy (lamp).
// Severní návěstidlo stojí na spojce ve vzdálenosti SIG_S od jejího začátku, vpravo od ní (dál od
// západního přejezdu). Návěstidla druhé tratě stojí stejně daleko od okraje, lampa je vlevo (U) nebo
// vpravo (D).
export function entrySignal(side) {
  if (side === 'N' || isLineSide(side)) {
    const p = posAt(approachPath(side), SIG_S);
    const shift = (side === 'D' || side === 'N') ? 26 : -26;

    return { base: { x: p.x, y: p.y }, lamp: { x: p.x + shift, y: p.y } };
  }

  const x = GEO.sig[side];

  return { base: { x: x, y: GEO.y0 }, lamp: { x: x, y: GEO.y0 - 30 } };
}
