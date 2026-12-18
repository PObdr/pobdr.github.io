import { GEO } from './config.js';
import {
  rowY,
  trackStart,
  trackEnd,
  stopX,
  posAt,
  pathFrom,
  sideName,
  entrySignal,
  isLineSide
} from './geometry.js';
import { stationLayout } from './layout.js';
import { ROAD_SNOW } from './model.js';
import { fmtTime, parseTime } from './time.js';
import { drawVehicle } from './vehicles.js';
import { carMarkup } from './rolling-stock.js';
import { TimetableBoard } from './board.js';
import { directionText } from './timetable.js';
import { trackLabel } from './labels.js';
import { isTouch } from './mobile.js';
import {
  CROSSING_ACTIVE,
  entrySides,
  entryGreen,
  departureGreen,
  crossingWarning,
  warningMarker,
  warningVisible,
  barriers
} from './signals.js';

const CROSSING_LABELS = {
  open: 'otevřen',
  warning: 'výstraha',
  closing: 'zavírá se',
  closed: 'zavřen',
  opening: 'otevírá se'
};

const ENTRY_LABELS = {
  W: 'Vjezd zleva (Z)',
  E: 'Vjezd zprava (V)',
  N: 'Vjezd ze severu (S)',
  U: 'Druhá trať ze severu (S)',
  D: 'Druhá trať z jihu (J)'
};

// Zpráva na výsledcích, když hra skončila předasítně.
const GAME_OVER_TEXT = {
  gridlock: 'Konec hry: nádraží se zablokovalo, žádný vlak se už nemohl pohnout.'
};

// Na dotykovém zařízení se klikací oblasti ve schématu zvětší tolikrát, aby se do nich trefil prst.
const TOUCH_GROW = 1.7;

function byId(id) {
  return document.getElementById(id);
}

function svgLine(x1, y1, x2, y2) {
  return '<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" stroke="#9aa0a6" stroke-width="4" stroke-linecap="round"/>';
}

// Zamčený úsek: žlutý podklad pod koleí.
function lockSegment(x1, y1, x2, y2) {
  return '<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" stroke="#f1c40f" stroke-width="6" stroke-linecap="round" opacity="0.45"/>';
}

// Trať před vjezdovým návěstidlem (zámek Line): od okraje mapy k návěstidlu.
function approachLock(side) {
  if (isLineSide(side)) {
    const base = entrySignal(side).base;

    return lockSegment(GEO.diamond.x, GEO.lineEdge[side], base.x, base.y);
  }

  if (side === 'N') {
    const base = entrySignal('N').base;

    return lockSegment(GEO.northEdge.x, GEO.northEdge.y, base.x, base.y);
  }

  const edge = side === 'W' ? GEO.railMin : GEO.railMax;

  return lockSegment(edge, GEO.y0, GEO.sig[side], GEO.y0);
}

// Zhlaví stanice (zámek Th): trať od návěstidla ke kolejím a odbočky k jednotlivým kolejím.
function headLock(game, side) {
  if (side === 'N') {
    const base = entrySignal('N').base;

    return lockSegment(base.x, base.y, trackStart(GEO.northRow), rowY(GEO.northRow));
  }

  const mainEnd = side === 'W' ? trackStart(0) : trackEnd(0);
  const parts = [lockSegment(GEO.sig[side], GEO.y0, mainEnd, GEO.y0)];

  game.st.tracks.forEach((t) => {
    if (t.row === 0) {
      return;
    }

    const k = Math.abs(t.row);
    const from = rowY(Math.sign(t.row) * (k - 1));

    if (side === 'W') {
      const x = GEO.xW0 + (k - 1) * GEO.sp;

      parts.push(lockSegment(x, from, x + GEO.dx, rowY(t.row)));
    } else {
      const x = GEO.xE0 + GEO.dx - (k - 1) * GEO.sp;

      parts.push(lockSegment(x, from, x - GEO.dx, rowY(t.row)));
    }
  });

  return parts.join('');
}

function lamp(x, y, green) {
  return '<circle cx="' + x + '" cy="' + y + '" r="6" fill="' + (green ? '#2ecc71' : '#e74c3c') + '" stroke="#000"/>';
}

// Kruh kolem vybraného vjezdového návěstidla: na mobilu nejsou vidět tlačítka, takže je to jediná
// zpětná vazba, že se teď má klepnout na kolej.
function selectionRing(x, y) {
  return '<circle cx="' + x + '" cy="' + y + '" r="14" fill="none" stroke="#4aa3ff" stroke-width="3"/>';
}

// Klikací oblast; grow ji zvětší kolem středu (na dotyku).
function hitRect(attr, x, y, w, h, grow) {
  const k = grow || 1;
  const dw = w * (k - 1) / 2;
  const dh = h * (k - 1) / 2;

  return '<rect ' + attr + ' x="' + (x - dw) + '" y="' + (y - dh) + '" width="' + (w + 2 * dw) + '" height="' + (h + 2 * dh) + '" fill="transparent" style="cursor:pointer"/>';
}

function barrierLine(x1, y1, x2, y2, color, extra) {
  return '<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" stroke="' + color + '" stroke-width="5" ' + (extra || '') + '/>';
}

// Červeno-bílá pruhovaná závora v pohledu shora: spuštěná závora je rameno přes silnici,
// zvednutá je vidět jen sloupek.
function drawBarrier(b) {
  const post = '<circle cx="' + b.x + '" cy="' + b.y + '" r="4" fill="#333" stroke="#fff" stroke-width="1"/>';

  if (b.length < 1) {
    return post;
  }

  const end = b.x + b.dir * b.length;

  return barrierLine(b.x, b.y, end, b.y, '#fff') +
    barrierLine(b.x, b.y, end, b.y, '#d32f2f', 'stroke-dasharray="5 5"') +
    post;
}

// Tabulka odbavených vlaků se zpožděním a body; společná pro výsledky i okno pauzy.
function recordsTable(game) {
  if (!game.records.length) {
    return '<p>Zatím nebyl odbaven žádný vlak.</p>';
  }

  const rows = game.records.map((r) => {
    return '<tr><td>' + r.no + '</td><td>' + Math.round(r.delay / 6) / 10 + ' min</td><td>' + r.pts + '</td></tr>';
  }).join('');

  return '<table><thead><tr><th>Vlak</th><th>Zpoždění</th><th>Body</th></tr></thead><tbody>' + rows + '</tbody></table>';
}

// Čekání aut na přejezdech se zobrazí jen u stanic s přejezdem: celkem a z toho zbytečné,
// které se jako jediné odpočítává z bodů (auta čekat musí, když vlak jede nebo se blíží).
function roadWaitLine(game) {
  if (!Object.keys(game.crossings).length) {
    return '';
  }

  const total = Math.round(game.roadWaitTotal / 60);
  const needless = Math.round(game.roadWait / 60);

  return '<p>Čekání aut na přejezdech: ' + total + ' auto-minut, z toho zbytečné: ' + needless + ' (odpočítává se z bodů).</p>';
}

// Pokuty podle D1 celkem; v nekonečném provozu včetně již odstraněných vlaků.
function penaltyTotal(game) {
  return game.penaltyTotal ? game.penaltyTotal() : game.trains.reduce((sum, t) => sum + t.penalty, 0);
}

// Pohled: vykresluje stav modelu do SVG a ovládacího panelu.
export class View {
  constructor() {
    this.board = new TimetableBoard();
    this.logCount = -1;
  }

  /* ---------- Pauza a výsledky ---------- */

  showMenu(visible) {
    byId('overlay').classList.toggle('hidden', !visible);
  }

  // Směna ukazuje body z možných (vlaků × 100). Nekonečný provoz nemá pevný počet vlaků (odbavené se
  // odstraňují), proto místo toho ukazuje počet odbavených vlaků a odehranou dobu.
  showResults(game) {
    const over = game.gameOver ? '<p style="color:#ff8a80"><strong>' + GAME_OVER_TEXT[game.gameOver] + '</strong></p>' : '';
    const score = '<strong>' + game.totalScore() + '</strong>';
    const minutes = Math.floor((game.now - parseTime(game.st.start)) / 60);
    const summary = game.endless
      ? 'Celkem bodů: ' + score + ' (odbaveno ' + game.records.length + ' vlaků za ' + minutes + ' min)'
      : 'Celkem bodů: ' + score + ' (z ' + game.trains.length * 100 + ')';

    byId('resultsBody').innerHTML =
      over +
      '<p>' + summary + '</p>' +
      roadWaitLine(game) +
      recordsTable(game);

    byId('results').classList.remove('hidden');
  }

  hideResults() {
    byId('results').classList.add('hidden');
  }

  // Okno pauzy: aktuální statistiky ve stejné formě jako na konci směny. V nekonečném provozu se
  // počet vlaků neuvádí vzhledem k celku.
  showPause(game, endless) {
    const total = endless ? '' : ' z ' + game.trains.length;
    const penalties = penaltyTotal(game);
    const penaltyLine = penalties ? '<p>Pokuty podle D1: ' + penalties + ' b.</p>' : '';

    byId('pauseBody').innerHTML =
      '<p>Herní čas: <strong>' + fmtTime(game.now, false) + '</strong></p>' +
      '<p>Body: <strong>' + game.totalScore() + '</strong> · odbaveno vlaků: <strong>' + game.records.length + '</strong>' + total + '</p>' +
      penaltyLine +
      roadWaitLine(game) +
      recordsTable(game);

    byId('pause').classList.remove('hidden');
  }

  hidePause() {
    byId('pause').classList.add('hidden');
  }

  /* ---------- Statická vrstva ---------- */

  // Statickou scénu tvoří rozložení stanice z layout.js (stejné, ze kterého se kreslí mapky v menu);
  // sem patří jen styl, popisky a oblasti pro klikání (na dotyku větší).
  buildScene(game) {
    const layout = stationLayout(game.st);
    const grow = isTouch() ? TOUCH_GROW : 1;
    const parts = [];
    const hits = [];

    layout.lines.forEach((l) => parts.push(svgLine(l.x1, l.y1, l.x2, l.y2)));

    layout.platforms.forEach((p) => {
      parts.push('<rect x="' + p.x + '" y="' + p.y + '" width="' + p.w + '" height="' + p.h + '" fill="#cfd8dc" opacity="0.8"/>');
    });

    layout.roads.forEach((r) => {
      parts.push('<rect x="' + (r.x - 14) + '" y="0" width="28" height="420" fill="#555" opacity="0.7"/>');
      parts.push('<line x1="' + r.x + '" y1="0" x2="' + r.x + '" y2="420" stroke="#ddd" stroke-width="1" stroke-dasharray="10 8"/>');
      parts.push(svgLine(r.x - 14, GEO.y0, r.x + 14, GEO.y0));
      hits.push(hitRect('data-cross="' + r.id + '"', r.x - 22, GEO.y0 - 60, 44, 120, grow));
    });

    if (layout.diamond) {
      const d = layout.diamond;

      parts.push('<rect x="' + (d.x - 9) + '" y="' + (d.y - 9) + '" width="18" height="18" fill="none" stroke="#cfd8dc" stroke-width="1.5" transform="rotate(45 ' + d.x + ' ' + d.y + ')"/>');
      parts.push('<text x="' + (d.x - 10) + '" y="26" text-anchor="end" fill="#fff" font-size="13">↓ druhá trať (S)</text>');
      parts.push('<text x="' + (d.x - 10) + '" y="412" text-anchor="end" fill="#fff" font-size="13">druhá trať (J) ↑</text>');
    }

    game.st.tracks.forEach((t) => {
      const y = rowY(t.row);

      parts.push(trackLabel(t));
      hits.push(hitRect('data-row="' + t.row + '"', trackStart(t.row), y - 14, trackEnd(t.row) - trackStart(t.row), 28, grow));
      hits.push(hitRect('data-dep="' + t.row + '"', stopX('W', t.row) + 6, y - 26, 26, 20, grow));
      hits.push(hitRect('data-dep="' + t.row + '"', stopX('E', t.row) - 32, y - 26, 26, 20, grow));
    });

    if (game.st.north) {
      parts.push('<text x="205" y="40" text-anchor="end" fill="#fff" font-size="14">sever (S)</text>');
    }

    entrySides(game).forEach((side) => {
      const lampAt = entrySignal(side).lamp;

      hits.push(hitRect('data-sig="' + side + '"', lampAt.x - 20, lampAt.y - 20, 40, 40, grow));
    });

    parts.push('<text x="-30" y="20" fill="#fff" font-size="14">← západ (Z)</text>');
    parts.push('<text x="1190" y="20" fill="#fff" font-size="14" text-anchor="end">východ (V) →</text>');

    byId('stat').innerHTML = parts.join('');
    byId('hits').innerHTML = hits.join('');
    byId('stationName').textContent = 'Stanice ' + game.st.name;
    this.logCount = -1;
  }

  buildPanel(game) {
    byId('entryButtons').innerHTML = entrySides(game).map((side) => {
      return '<button data-sidebtn="' + side + '"></button>';
    }).join('');

    byId('trackButtons').innerHTML = game.st.tracks.map((t) => {
      return '<button data-trackbtn="' + t.row + '">Kolej ' + t.name + (t.platform ? ' 🚉' : '') + '</button>';
    }).join('');

    byId('departButtons').innerHTML = game.st.tracks.map((t) => {
      return '<button data-depbtn="' + t.row + '">Odjezd z ' + t.name + '</button>';
    }).join('');

    byId('crossButtons').innerHTML = Object.keys(game.crossings).map((id) => {
      return '<button data-crossbtn="' + id + '"></button>';
    }).join('');

    this.board.build(game);
  }

  /* ---------- Dynamická vrstva ---------- */

  renderScene(game, ui) {
    const out = [];

    this.drawRoadSnow(game, out);
    this.drawLockedTracks(game, out);
    this.drawPlannedTracks(game, out);
    this.drawRoutes(game, out);
    this.drawSignals(game, out, ui);
    this.drawTrains(game, out);
    this.drawCrossings(game, out);
    byId('dyn').innerHTML = out.join('');
  }

  // Sníh na silnicích: každý jízdní pruh je rozdělen na úsky s vlastním pokryvem (model), který
  // odhrnuje sypač. Sníh leží i na přejezdu; kolej přes přejezd se překreslí nad ním, aby zůstala vidět
  // (kreslí se pod vlaky).
  drawRoadSnow(game, out) {
    Object.keys(game.crossings).forEach((id) => {
      const x = GEO.cross[id];
      let snowy = false;

      ['A', 'B'].forEach((lane) => {
        const left = lane === 'A' ? x - 14 : x;

        game.roadSnow[id][lane].forEach((cover, i) => {
          const y = ROAD_SNOW.top + i * ROAD_SNOW.cell;

          if (cover < 0.04) {
            return;
          }

          snowy = true;
          out.push('<rect x="' + left + '" y="' + y + '" width="14" height="' + (ROAD_SNOW.cell + 0.6) + '" fill="#f4f8fb" opacity="' + (cover * 0.9).toFixed(2) + '"/>');
        });
      });

      if (snowy) {
        out.push(svgLine(x - 14, GEO.y0, x + 14, GEO.y0));
      }
    });
  }

  // Zamčené úseky: koleje (zámek T), zhlaví stanice (Th), přibližovací trať před návěstidlem (Line)
  // a křížení tratí (zámek X).
  drawLockedTracks(game, out) {
    game.st.tracks.forEach((t) => {
      if (game.owner['T' + t.row]) {
        out.push(lockSegment(trackStart(t.row), rowY(t.row), trackEnd(t.row), rowY(t.row)));
      }
    });

    entrySides(game).forEach((side) => {
      if (game.owner['Line' + side]) {
        out.push(approachLock(side));
      }

      if (game.owner['Th' + side]) {
        out.push(headLock(game, side));
      }
    });

    if (game.owner.X) {
      out.push('<circle cx="' + GEO.diamond.x + '" cy="' + GEO.y0 + '" r="20" fill="#f1c40f" opacity="0.4"/>');
    }
  }

  // Požadovaná kolej vlaku, který čeká před návěstidlem na cestu, je označená modrou čárkovanou čárou.
  // Vlaky druhé tratě kolej nemají.
  drawPlannedTracks(game, out) {
    entrySides(game).forEach((side) => {
      const train = game.findEntering(side);

      if (!train || train.state !== 'approach' || train.planRow === null) {
        return;
      }

      const y = rowY(train.planRow);

      out.push('<line x1="' + trackStart(train.planRow) + '" y1="' + y + '" x2="' + trackEnd(train.planRow) + '" y2="' + y + '" stroke="#4aa3ff" stroke-width="8" stroke-dasharray="10 8" opacity="0.6"/>');
    });
  }

  drawRoutes(game, out) {
    game.trains.forEach((t) => {
      if (t.route && t.path && t.state !== 'done') {
        out.push('<polyline points="' + pathFrom(t.path, t.s - t.len) + '" fill="none" stroke="#3ddc84" stroke-width="6" opacity="0.5" stroke-linejoin="round"/>');
      }
    });
  }

  // Návěstidla: vjezdová na každé straně a odjezdová u každé koleje (viz signals.js);
  // vybrané vjezdové návěstidlo má modrý kruh.
  drawSignals(game, out, ui) {
    entrySides(game).forEach((side) => {
      const signal = entrySignal(side);

      out.push('<line x1="' + signal.base.x + '" y1="' + signal.base.y + '" x2="' + signal.lamp.x + '" y2="' + signal.lamp.y + '" stroke="#ccc" stroke-width="3"/>');
      out.push(lamp(signal.lamp.x, signal.lamp.y, entryGreen(game, side)));

      if (ui && ui.selectedSide === side) {
        out.push(selectionRing(signal.lamp.x, signal.lamp.y));
      }
    });

    game.st.tracks.forEach((tr) => {
      out.push(lamp(stopX('W', tr.row) + 19, rowY(tr.row) - 16, departureGreen(game, tr.row, 'W')));
      out.push(lamp(stopX('E', tr.row) - 19, rowY(tr.row) - 16, departureGreen(game, tr.row, 'E')));
    });
  }

  // Každé vozidlo vlaku se vykreslí podle soupravy a pozice (čelo soupravy, vložené vozy, vagony).
  // Délka čelního vozidla a ostatních vozů se liší podle typu soupravy (fleet.js). Popisek ukazuje
  // číslo vlaku, cílovou stranu a u vlaků před zastavením i požadovanou kolej.
  drawTrains(game, out) {
    game.trains.forEach((t) => {
      if (t.state === 'waiting' || t.state === 'done') {
        return;
      }

      for (let i = 0; i <= t.cars; i++) {
        const offset = i === 0 ? t.head / 2 : t.head + (i - 1) * t.carLen + t.carLen / 2;
        const p = posAt(t.path, t.s - offset);
        const deg = p.a * 180 / Math.PI;

        out.push('<g transform="translate(' + p.x + ' ' + p.y + ') rotate(' + deg + ')" stroke="rgba(0, 0, 0, 0.55)" stroke-width="0.6">' + carMarkup(t, i) + '</g>');
      }

      const head = posAt(t.path, t.s);
      const arriving = (t.state === 'approach' || t.state === 'entering') && !t.line;
      const text = t.no + ' → ' + sideName(t.to) + (arriving ? ' · kolej ' + t.planName : '');

      out.push('<text x="' + head.x + '" y="' + (head.y - 12) + '" fill="#fff" font-size="11" text-anchor="middle">' + text + '</text>');
    });
  }

  // Přejezdy: závory, výstražné lampy, silniční vozidla a vykřičník u přejezdu s postavenou cestou.
  drawCrossings(game, out) {
    Object.keys(game.crossings).forEach((id) => {
      const c = game.crossings[id];
      const x = GEO.cross[id];
      const flash = CROSSING_ACTIVE.includes(c.state) && Math.floor(game.now * 2) % 2 === 0;
      const lampFill = flash ? '#ff3b30' : '#400';

      barriers(id, c.p).forEach((b) => out.push(drawBarrier(b)));
      out.push('<circle cx="' + (x - 24) + '" cy="' + (GEO.y0 - 40) + '" r="5" fill="' + lampFill + '"/>');
      out.push('<circle cx="' + (x + 24) + '" cy="' + (GEO.y0 + 40) + '" r="5" fill="' + lampFill + '"/>');
    });

    game.vehicles.forEach((v) => {
      out.push(drawVehicle(v, GEO.cross[v.cx] + (v.lane === 'A' ? -8 : 8)));
    });

    if (warningVisible()) {
      Object.keys(game.crossings).forEach((id) => {
        if (crossingWarning(game, id)) {
          out.push(warningMarker(id));
        }
      });
    }
  }

  /* ---------- Panel ---------- */

  updatePanel(game, ui) {
    byId('score').textContent = game.totalScore();
    byId('notice').textContent = game.notice;

    this.updateButtons(game, ui);
    this.board.update(game);
    this.updateLog(game);
  }

  // Tlačítka vjezdu ukazují nejbližší vlak se směrem a požadovanou kolejí, i když se zatím neobjevil
  // (cestu lze postavit předem). Požadovaná kolej je po výběru strany zvýrazněná. Vlak druhé tratě
  // kolej nemá, jeho tlačítko rovnou postaví cestu přes křížení.
  updateButtons(game, ui) {
    const target = ui.selectedSide ? game.findEntering(ui.selectedSide) : null;

    document.querySelectorAll('[data-sidebtn]').forEach((b) => {
      const side = b.getAttribute('data-sidebtn');
      const train = game.findEntering(side);
      const early = train && train.state === 'waiting' ? ', předem ' + fmtTime(train.arrT, false) : '';
      const where = train && !train.line ? ', kolej ' + train.planName : '';
      const info = train ? ' – ' + train.no + ' (' + directionText(train) + where + early + ')' : '';

      b.classList.toggle('active', ui.selectedSide === side);
      b.textContent = ENTRY_LABELS[side] + info;
    });

    document.querySelectorAll('[data-trackbtn]').forEach((b) => {
      const row = parseInt(b.getAttribute('data-trackbtn'), 10);

      b.disabled = !ui.selectedSide;
      b.classList.toggle('planned', Boolean(target) && target.planRow === row);
    });

    document.querySelectorAll('[data-depbtn]').forEach((b) => {
      const row = parseInt(b.getAttribute('data-depbtn'), 10);

      b.disabled = !game.findDepartable(row);
    });

    document.querySelectorAll('[data-crossbtn]').forEach((b) => {
      const c = game.crossings[b.getAttribute('data-crossbtn')];

      b.textContent = 'Přejezd ' + sideName(c.id) + ': ' + CROSSING_LABELS[c.state];
      b.classList.toggle('active', CROSSING_ACTIVE.includes(c.state));
    });

    document.querySelectorAll('[data-speed]').forEach((b) => {
      b.classList.toggle('active', parseInt(b.getAttribute('data-speed'), 10) === ui.speed);
    });
  }

  updateLog(game) {
    if (game.logs.length === this.logCount) {
      return;
    }

    this.logCount = game.logs.length;

    byId('log').innerHTML = game.logs.slice(0, 40).map((e) => {
      return '<li class="' + e.cls + '">' + fmtTime(e.t, false) + ' – ' + e.msg + '</li>';
    }).join('');
  }
}
