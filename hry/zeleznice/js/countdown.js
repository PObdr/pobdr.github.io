import { GEO } from './config.js';
import { posAt } from './geometry.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
const LABEL_STYLE = 'font-size="13" font-weight="bold" text-anchor="middle" stroke="#000" stroke-width="3" paint-order="stroke"';

function formatLeft(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);

  return m + ':' + String(s).padStart(2, '0');
}

function label(x, y, color, text) {
  return '<text x="' + x + '" y="' + y + '" fill="' + color + '" ' + LABEL_STYLE + '>' + text + '</text>';
}

// Vrstva SVG s informacemi nad vlaky: odpočet do odjezdu a aktuální rychlost.
export class CountdownLayer {
  constructor(svg) {
    this.group = document.createElementNS(SVG_NS, 'g');
    this.group.setAttribute('id', 'info');
    this.group.setAttribute('pointer-events', 'none');
    svg.insertBefore(this.group, document.getElementById('hits'));
  }

  render(game) {
    const out = [];

    game.trains.forEach((t) => {
      if (t.state === 'stopped') {
        out.push(this.countdown(game, t));
      } else if (t.state !== 'waiting' && t.state !== 'done' && t.v > 0.05) {
        out.push(this.speed(t));
      }
    });

    this.group.innerHTML = out.join('');
  }

  countdown(game, t) {
    const left = game.readyTime(t) - game.now;
    const middle = posAt(t.path, t.s - t.len / 2);
    const ready = left <= 0;
    const text = ready ? 'Lze vypravit' : 'odjezd za ' + formatLeft(left);

    return label(middle.x, middle.y - 14, ready ? '#2ecc71' : '#ffd166', text);
  }

  speed(t) {
    const kmh = Math.round(t.v / GEO.speedScale);
    const head = posAt(t.path, t.s);
    const slow = kmh <= GEO.slowKmh;

    return label(head.x, head.y + 24, slow ? '#ffb347' : '#e8eaed', kmh + ' km/h');
  }
}
