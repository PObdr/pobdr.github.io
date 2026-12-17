import { GEO } from './config.js';
import { posAt, rowY, stopX, platformSpan, platformCenter, entrySignal } from './geometry.js';
import { darkness } from './daytime.js';
import { brakeLightOffsets, beaconY, beaconOn } from './vehicles.js';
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

const SVG_NS = 'http://www.w3.org/2000/svg';

// Osvětlovací stožáry: místo stožárů mimo koleje (nad horní a pod dolní koleí). Hlava stožáru má čtyři
// žárovky vedle sebe v řadě (dx je jejich vodorovný posun od středu) a každá svítí vlastním paprskem:
// krajní šikmě ven, střední téměř rovně. angle je směr ve stupních (90 = dolů, –90 = nahoru), délka
// a šířka jsou v jednotkách schématu. Stožáry jsou vidět neustále, svítí jen v noci.
const MAST_OFFSET_TOP = 46;
const MAST_OFFSET_BOTTOM = 52;
const MAST_LAMPS = [
  { dx: -9, angle: 150, length: 250 },
  { dx: -3, angle: 110, length: 310 },
  { dx: 3, angle: 70, length: 310 },
  { dx: 9, angle: 30, length: 250 }
];
const MAST_BEAM_HALF_WIDTH = 55;

// Maják sypače: dva protilehlé kužely, které se otáčejí dokola (jedno otočení trvá BEACON_SPIN_MS ms)
// a jsou vidět jen v té chvíli, kdy maják právě svítí (blikání určuje vehicles.js, jedno bliknutí
// a zhasnutí trvá 700 ms). Doba otočení nesmí být násobkem ani dělitelem 700 ms, jinak by kužel při
// každém zablesku směrořoval do stejných několika směrů; 1130 ms dává pořád jiný úhel.
const BEACON_SPIN_MS = 1130;
const BEACON_BEAM_LENGTH = 52;
const BEACON_BEAM_HALF_WIDTH = 13;

// Za deště, sněhu a mlhy svítí auta a vlaky i přes den, jako by byla tma tohoto stupně (0 až 1).
// Stanice (návěstidla, přejezdy, nástupiště, stožáry) nesvítí.
const BAD_WEATHER = ['rain', 'snow', 'fog'];
const WEATHER_VEHICLE_LIGHT = 0.6;

const DEFS =
  '<defs>' +
  '<radialGradient id="glowRed"><stop offset="0" stop-color="#ff3b30" stop-opacity="0.9"/><stop offset="1" stop-color="#ff3b30" stop-opacity="0"/></radialGradient>' +
  '<radialGradient id="glowGreen"><stop offset="0" stop-color="#2ecc71" stop-opacity="0.9"/><stop offset="1" stop-color="#2ecc71" stop-opacity="0"/></radialGradient>' +
  '<radialGradient id="glowWarm"><stop offset="0" stop-color="#ffd9a0" stop-opacity="0.8"/><stop offset="1" stop-color="#ffd9a0" stop-opacity="0"/></radialGradient>' +
  '<radialGradient id="glowAmber"><stop offset="0" stop-color="#ffa94d" stop-opacity="0.85"/><stop offset="1" stop-color="#ffa94d" stop-opacity="0"/></radialGradient>' +
  '<linearGradient id="coneWhite" x1="0" y1="0" x2="1" y2="0">' +
  '<stop offset="0" stop-color="#fff6c8" stop-opacity="0.85"/><stop offset="1" stop-color="#fff6c8" stop-opacity="0"/>' +
  '</linearGradient>' +
  '<linearGradient id="coneAmber" x1="0" y1="0" x2="1" y2="0">' +
  '<stop offset="0" stop-color="#ffb347" stop-opacity="0.7"/><stop offset="1" stop-color="#ffb347" stop-opacity="0"/>' +
  '</linearGradient>' +
  '</defs>';

// Tma musí zakrýt i okraje mimo výřez schématu, kudy vlaky přijíždějí.
const OVERLAY = '<rect x="-3000" y="-3000" width="7400" height="6400" fill="';

function glow(x, y, r, id, opacity) {
  return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="url(#' + id + ')" opacity="' + opacity.toFixed(2) + '"/>';
}

function dot(x, y) {
  return '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="1.8" fill="#fff6c8"/>';
}

// Brzdové světlo: červený bod bez kuželu.
function brakeDot(x, y) {
  return glow(x, y, 5, 'glowRed', 0.9) +
    '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="1.5" fill="#ff3b30"/>';
}

// Světelný kužel z bodu (x, y) ve směru angle (radiány); středový bod lze vynechat. Barva kuželu je
// dána přechodem gradient (výchozí bílé světlo).
function cone(x, y, angle, length, halfWidth, opacity, withDot, gradient) {
  const deg = angle * 180 / Math.PI;
  const shape = 'M0 0 L' + length + ' ' + (-halfWidth) + ' Q' + (length + 8) + ' 0 ' + length + ' ' + halfWidth + ' Z';

  return '<path d="' + shape + '" fill="url(#' + (gradient || 'coneWhite') + ')" opacity="' + opacity.toFixed(2) + '" ' +
    'transform="translate(' + x.toFixed(1) + ' ' + y.toFixed(1) + ') rotate(' + deg.toFixed(1) + ')"/>' +
    (withDot ? dot(x, y) : '');
}

function lamp(x, y, green) {
  const color = green ? '#2ecc71' : '#e74c3c';

  return glow(x, y, 14, green ? 'glowGreen' : 'glowRed', 1) +
    '<circle cx="' + x + '" cy="' + y + '" r="6" fill="' + color + '" stroke="#000"/>';
}

// Světlo na ramenu závory; svítí jen ve své fázi blikání.
function barrierLamp(x, y, lit) {
  if (!lit) {
    return '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="2" fill="#400"/>';
  }

  return glow(x, y, 9, 'glowRed', 1) +
    '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="2" fill="#ff3b30"/>';
}

// Blikající otáčivý maják sypače: kužely se otočí podle reálného času vždy, ale vykreslí se jen při
// rozsvícení majáku, takže při každém zablesku směručí trochu jinam.
function rotatingBeacon(x, y, level) {
  if (!beaconOn()) {
    return '';
  }

  const spin = (Date.now() % BEACON_SPIN_MS) / BEACON_SPIN_MS * Math.PI * 2;

  return glow(x, y, 14, 'glowAmber', level * 0.7) +
    cone(x, y, spin, BEACON_BEAM_LENGTH, BEACON_BEAM_HALF_WIDTH, level * 0.9, false, 'coneAmber') +
    cone(x, y, spin + Math.PI, BEACON_BEAM_LENGTH, BEACON_BEAM_HALF_WIDTH, level * 0.9, false, 'coneAmber');
}

// Stožáry leží mimo koleje: nad horní koleí u západího a východního zhlaví, uprostřed pod dolní.
function mastPositions(game) {
  const rows = game.st.tracks.map((t) => t.row);
  const top = rowY(Math.min(...rows)) - MAST_OFFSET_TOP;
  const bottom = rowY(Math.max(...rows)) + MAST_OFFSET_BOTTOM;

  return [
    { x: GEO.xW0 - 30, y: top, dir: 1 },
    { x: platformCenter(0), y: bottom, dir: -1 },
    { x: GEO.xE0 + 50, y: top, dir: 1 }
  ];
}

// Vrstva světla: stožáry (vidět i ve dne), ztmavení v noci a světla stožárů, návěstidel, přejezdů,
// vlaků a aut. Auta a vlaky svítí i za děště, sněhu a mlhy.
export class DaylightLayer {
  constructor(svg, before) {
    this.group = document.createElementNS(SVG_NS, 'g');
    this.group.setAttribute('id', 'daylight');
    this.group.setAttribute('pointer-events', 'none');
    svg.insertBefore(this.group, before);
  }

  render(game) {
    const dark = darkness(game.now);
    const parts = [DEFS];
    const moverLevel = BAD_WEATHER.includes(game.weather) ? Math.max(dark, WEATHER_VEHICLE_LIGHT) : dark;

    parts.push(this.mastBodies(game));

    if (dark > 0.02) {
      const color = dark > 0.5 ? '#05091f' : '#1a1030';

      parts.push(OVERLAY + color + '" opacity="' + (dark * 0.62).toFixed(3) + '"/>');
      parts.push(this.mastLights(game, dark));
      parts.push(this.platformLights(game, dark));
    }

    if (moverLevel > 0.02) {
      parts.push(this.trainLights(game, moverLevel));
      parts.push(this.vehicleLights(game, moverLevel));
    }

    if (dark > 0.02) {
      parts.push(this.signalLights(game));
      parts.push(this.crossingLights(game));
    }

    this.group.innerHTML = parts.join('');
  }

  // Tělesa stožárů: tmavá hlava se čtyřmi žárovkami, které jsou ve dne zhasnuté. Vidět jsou neustále.
  mastBodies(game) {
    const out = [];

    mastPositions(game).forEach((m) => {
      out.push('<rect x="' + (m.x - 12) + '" y="' + (m.y - 3.5) + '" width="24" height="7" rx="2" fill="#2b2b2b" stroke="#777"/>');

      MAST_LAMPS.forEach((l) => {
        out.push('<circle cx="' + (m.x + l.dx) + '" cy="' + m.y + '" r="2.2" fill="#8a8a8a"/>');
      });
    });

    return out.join('');
  }

  // Světla stožárů v noci: každá ze čtyř žárovek svítí vlastním paprskem jiným směrem, takže společně
  // osvětlí stáče. Dolní stožár svítí nahoru (zrcadlově).
  mastLights(game, dark) {
    const out = [];

    mastPositions(game).forEach((m) => {
      out.push(glow(m.x, m.y, 36, 'glowAmber', dark));

      MAST_LAMPS.forEach((l) => {
        const angle = m.dir * l.angle * Math.PI / 180;
        const lx = m.x + l.dx;

        out.push(cone(lx, m.y, angle, l.length, MAST_BEAM_HALF_WIDTH, dark * 0.5, false, 'coneAmber'));
        out.push('<circle cx="' + lx + '" cy="' + m.y + '" r="2.2" fill="#ffb347"/>');
      });
    });

    return out.join('');
  }

  platformLights(game, dark) {
    const out = [];

    game.st.tracks.forEach((t) => {
      if (!t.platform) {
        return;
      }

      const span = platformSpan(t.row);
      const y = rowY(t.row) + (t.row < 0 ? -14 : 14);

      for (let x = span.from + 20; x < span.to; x += 90) {
        out.push(glow(x, y, 20, 'glowWarm', dark * 0.8));
      }
    });

    return out.join('');
  }

  // Čelní světla vlaku jako kužel ve směru jízdy, zadní světlo jako červený bod. Parametr level je síla
  // světla (v noci tma, za špatného počasí nejméně WEATHER_VEHICLE_LIGHT).
  trainLights(game, level) {
    const out = [];

    game.trains.forEach((t) => {
      if (!t.path || t.state === 'waiting' || t.state === 'done') {
        return;
      }

      const head = posAt(t.path, t.s);
      const tail = posAt(t.path, t.s - t.len);

      out.push(cone(head.x + Math.cos(head.a) * 2, head.y + Math.sin(head.a) * 2, head.a, 70, 20, level * 0.9, true));
      out.push(glow(tail.x, tail.y, 8, 'glowRed', level));
    });

    return out.join('');
  }

  // Auta mají dvě světla, každé s vlastním kuželem; motorka jedno světlo a užší kužel. Parametr level
  // je síla světla (v noci tma, za špatného počasí nejméně WEATHER_VEHICLE_LIGHT). S vypnutým motorem
  // nesvítí čelová světla; brzdová světla jsou červené body vzadu. Sypač má navíc blikající otáčivý
  // oranžový maják, který funguje i když stojí.
  vehicleLights(game, level) {
    return game.vehicles.map((v) => {
      const dir = v.lane === 'A' ? 1 : -1;
      const x = GEO.cross[v.cx] + (v.lane === 'A' ? -8 : 8);
      const front = v.y + dir * (v.len / 2);
      const rear = v.y - dir * (v.len / 2);
      const angle = dir * Math.PI / 2;
      const brakes = brakeLightOffsets(v).map((dx) => brakeDot(x + dx * dir, rear)).join('');
      const beacon = v.type === 'plow' ? rotatingBeacon(x, beaconY(v), level) : '';

      if (v.engineOff) {
        return beacon;
      }

      if (v.type === 'motorcycle') {
        return cone(x, front, angle, 30, 5, level * 0.9, true) + brakes;
      }

      const large = v.type === 'truck' || v.type === 'bus' || v.type === 'plow';
      const length = large ? 50 : 40;
      const offset = v.width / 2 - 1.5;
      const halfWidth = v.width * 0.6;

      return cone(x - offset, front, angle, length, halfWidth, level * 0.75, true) +
        cone(x + offset, front, angle, length, halfWidth, level * 0.75, true) + brakes + beacon;
    }).join('');
  }

  signalLights(game) {
    const out = [];

    entrySides(game).forEach((side) => {
      const lampAt = entrySignal(side).lamp;

      out.push(lamp(lampAt.x, lampAt.y, entryGreen(game, side)));
    });

    game.st.tracks.forEach((tr) => {
      out.push(lamp(stopX('W', tr.row) + 19, rowY(tr.row) - 16, departureGreen(game, tr.row, 'W')));
      out.push(lamp(stopX('E', tr.row) - 19, rowY(tr.row) - 16, departureGreen(game, tr.row, 'E')));
    });

    return out.join('');
  }

  // Světla přejezdu: blikající lampy u silnice a střídavě blikající světla na ramenech závor,
  // která svítí jen ze strany, odkud přijíždějí auta.
  crossingLights(game) {
    const out = [];
    const flashPhase = Math.floor(game.now * 2) % 2 === 0;

    Object.keys(game.crossings).forEach((id) => {
      const c = game.crossings[id];
      const x = GEO.cross[id];
      const active = CROSSING_ACTIVE.includes(c.state);
      const flash = active && flashPhase;
      const color = flash ? '#ff3b30' : '#400';

      [[x - 24, GEO.y0 - 40], [x + 24, GEO.y0 + 40]].forEach(([lx, ly]) => {
        out.push((flash ? glow(lx, ly, 14, 'glowRed', 1) : '') +
          '<circle cx="' + lx + '" cy="' + ly + '" r="5" fill="' + color + '"/>');
      });

      barriers(id, c.p).forEach((b) => {
        if (!active || b.length < 8) {
          return;
        }

        const y = b.y + b.face * 4;

        out.push(barrierLamp(b.x + b.dir * b.length, y, flashPhase));
        out.push(barrierLamp(b.x + b.dir * b.length / 2, y, !flashPhase));
      });

      if (warningVisible() && crossingWarning(game, id)) {
        out.push(warningMarker(id));
      }
    });

    return out.join('');
  }
}
