const SVG_NS = 'http://www.w3.org/2000/svg';

function buildTicks() {
  const ticks = [];

  for (let i = 0; i < 60; i++) {
    const major = i % 5 === 0;
    const length = major ? 14 : 6;
    const width = major ? 4.5 : 1.5;

    ticks.push(
      '<line x1="100" y1="10" x2="100" y2="' + (10 + length) + '" stroke="#111" stroke-width="' + width +
      '" transform="rotate(' + i * 6 + ' 100 100)"/>'
    );
  }

  return ticks.join('');
}

// Nádražní hodiny: analogový ciferník s červenou sekundovou ručičkou.
export class StationClock {
  constructor(parent) {
    this.svg = document.createElementNS(SVG_NS, 'svg');
    this.svg.setAttribute('viewBox', '0 0 200 200');
    this.svg.setAttribute('class', 'clock');
    this.svg.setAttribute('role', 'img');
    this.svg.setAttribute('aria-label', 'Nádražní hodiny');

    this.svg.innerHTML =
      '<circle cx="100" cy="100" r="98" fill="#222"/>' +
      '<circle cx="100" cy="100" r="92" fill="#f7f5ee"/>' +
      buildTicks() +
      '<g class="hourHand"><line x1="100" y1="116" x2="100" y2="54" stroke="#111" stroke-width="9" stroke-linecap="round"/></g>' +
      '<g class="minuteHand"><line x1="100" y1="120" x2="100" y2="26" stroke="#111" stroke-width="6" stroke-linecap="round"/></g>' +
      '<g class="secondHand">' +
      '<line x1="100" y1="126" x2="100" y2="34" stroke="#d62828" stroke-width="2.5"/>' +
      '<circle cx="100" cy="34" r="9" fill="#d62828"/>' +
      '</g>' +
      '<circle cx="100" cy="100" r="5" fill="#d62828"/>';

    parent.appendChild(this.svg);

    this.hour = this.svg.querySelector('.hourHand');
    this.minute = this.svg.querySelector('.minuteHand');
    this.second = this.svg.querySelector('.secondHand');
  }

  rotate(element, degrees) {
    element.setAttribute('transform', 'rotate(' + degrees + ' 100 100)');
  }

  render(game) {
    const total = game.now % 43200;
    const hours = total / 3600;
    const minutes = (total % 3600) / 60;
    const seconds = total % 60;

    this.rotate(this.hour, hours * 30);
    this.rotate(this.minute, minutes * 6);
    this.rotate(this.second, seconds * 6);
  }
}
