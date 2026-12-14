import { GEO } from './config.js';
import { posAt, rowY, stopX } from './geometry.js';
import { darkness, hourOf, phaseOf } from './daytime.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

const DEFS =
  '<defs>' +
  '<radialGradient id="glowWhite"><stop offset="0" stop-color="#fff6c8" stop-opacity="0.9"/><stop offset="1" stop-color="#fff6c8" stop-opacity="0"/></radialGradient>' +
  '<radialGradient id="glowRed"><stop offset="0" stop-color="#ff3b30" stop-opacity="0.9"/><stop offset="1" stop-color="#ff3b30" stop-opacity="0"/></radialGradient>' +
  '<radialGradient id="glowGreen"><stop offset="0" stop-color="#2ecc71" stop-opacity="0.9"/><stop offset="1" stop-color="#2ecc71" stop-opacity="0"/></radialGradient>' +
  '<radialGradient id="glowWarm"><stop offset="0" stop-color="#ffd9a0" stop-opacity="0.8"/><stop offset="1" stop-color="#ffd9a0" stop-opacity="0"/></radialGradient>' +
  '</defs>';

function glow(x, y, r, id, opacity) {
  return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="url(#' + id + ')" opacity="' + opacity.toFixed(2) + '"/>';
}

function lamp(x, y, color, lit) {
  const id = color === '#2ecc71' ? 'glowGreen' : 'glowRed';

  return (lit ? glow(x, y, 16, id, 1) : '') +
    '<circle cx="' + x + '" cy="' + y + '" r="6" fill="' + color + '" stroke="#000"/>';
}

// Vrstva denního světla: ztmavení scény, světla návěstidel, přejezdů, vlaků a slunce či měsíc.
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

    if (dark > 0.02) {
      const color = dark > 0.5 ? '#05091f' : '#1a1030';

      parts.push('<rect x="-40" y="0" width="1240" height="420" fill="' + color + '" opacity="' + (dark * 0.62).toFixed(3) + '"/>');
      parts.push(this.platformLights(game, dark));
      parts.push(this.trainLights(game, dark));
      parts.push(this.vehicleLights(game, dark));
      parts.push(this.signalLights(game));
      parts.push(this.crossingLights(game));
    }

    parts.push(this.icon(game.now));
    this.group.innerHTML = parts.join('');
  }

  platformLights(game, dark) {
    const out = [];

    game.st.tracks.forEach((t) => {
      if (!t.platform) {
        return;
      }

      const left = stopX('E', t.row) - 10;
      const right = stopX('W', t.row) + 10;
      const y = rowY(t.row) + (t.row < 0 ? -14 : 14);

      for (let x = left + 20; x < right; x += 90) {
        out.push(glow(x, y, 20, 'glowWarm', dark * 0.8));
      }
    });

    return out.join('');
  }

  trainLights(game, dark) {
    const out = [];

    game.trains.forEach((t) => {
      if (!t.path || t.state === 'waiting' || t.state === 'done') {
        return;
      }

      const head = posAt(t.path, t.s);
      const tail = posAt(t.path, t.s - t.len);

      out.push(glow(head.x + Math.cos(head.a) * 16, head.y + Math.sin(head.a) * 16, 30, 'glowWhite', dark * 0.9));
      out.push(glow(tail.x, tail.y, 9, 'glowRed', dark));
    });

    return out.join('');
  }

  vehicleLights(game, dark) {
    return game.vehicles.map((v) => {
      const dir = v.lane === 'A' ? 1 : -1;
      const x = GEO.cross[v.cx] + (v.lane === 'A' ? -8 : 8);

      return glow(x, v.y + dir * (v.len / 2 + 8), 14, 'glowWhite', dark * 0.8);
    }).join('');
  }

  signalLights(game) {
    const out = [];

    ['W', 'E'].forEach((side) => {
      const green = game.trains.some((t) => t.side === side && t.state === 'approach' && t.route);

      out.push(lamp(GEO.sig[side], GEO.y0 - 30, green ? '#2ecc71' : '#e74c3c', true));
    });

    game.st.tracks.forEach((tr) => {
      const departing = (side) => game.trains.some((t) => {
        return t.route && t.route.mode === 'depart' && t.row === tr.row && t.side === side && t.state !== 'done';
      });

      out.push(lamp(stopX('W', tr.row) + 19, rowY(tr.row) - 16, departing('W') ? '#2ecc71' : '#e74c3c', true));
      out.push(lamp(stopX('E', tr.row) - 19, rowY(tr.row) - 16, departing('E') ? '#2ecc71' : '#e74c3c', true));
    });

    return out.join('');
  }

  crossingLights(game) {
    const out = [];

    Object.keys(game.crossings).forEach((id) => {
      const c = game.crossings[id];
      const x = GEO.cross[id];
      const active = c.state === 'warning' || c.state === 'closing' || c.state === 'closed';
      const flash = active && Math.floor(game.now * 2) % 2 === 0;
      const color = flash ? '#ff3b30' : '#400';

      [[x - 24, GEO.y0 - 40], [x + 24, GEO.y0 + 40]].forEach(([lx, ly]) => {
        out.push((flash ? glow(lx, ly, 16, 'glowRed', 1) : '') +
          '<circle cx="' + lx + '" cy="' + ly + '" r="5" fill="' + color + '"/>');
      });
    });

    return out.join('');
  }

  // Slunce přes den, měsíc v noci; polohu určuje hodina dne.
  icon(sec) {
    const h = hourOf(sec);
    const day = h >= 6 && h < 19;
    const p = day ? (h - 6) / 13 : (((h - 19) % 24) + 24) % 24 / 11;
    const x = 120 + p * 960;
    const y = 42 - Math.sin(p * Math.PI) * 30;

    return '<text x="' + x.toFixed(0) + '" y="' + y.toFixed(0) + '" font-size="24" text-anchor="middle">' + phaseOf(sec).icon + '</text>';
  }
}
