import { posAt } from './geometry.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

function formatLeft(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);

  return m + ':' + String(s).padStart(2, '0');
}

// Vrstva SVG s odpočtem do odjezdu nad každým vlakem stojícím ve stanici.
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
      if (t.state !== 'stopped') {
        return;
      }

      const left = game.readyTime(t) - game.now;
      const middle = posAt(t.path, t.s - t.len / 2);
      const ready = left <= 0;
      const text = ready ? 'Lze vypravit' : 'odjezd za ' + formatLeft(left);
      const color = ready ? '#2ecc71' : '#ffd166';

      out.push('<text x="' + middle.x + '" y="' + (middle.y - 14) + '" fill="' + color + '" font-size="13" font-weight="bold" text-anchor="middle" stroke="#000" stroke-width="3" paint-order="stroke">' + text + '</text>');
    });

    this.group.innerHTML = out.join('');
  }
}
