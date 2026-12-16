// Sekvence lístků na bubnu jednoho znaku; pořadí je pevné a bubnem se otáčí jen dopředu.
const SEQUENCE = Array.from(' 0123456789:+-.ABCDEFGHIJKLMNOPQRSTUVWXYZÁČĎÉĚÍŇÓŘŠŤÚŮÝŽ');

// Doba překlopení jednoho lístku (ms) a zpoždění rozběhu mezi sousedními znaky (ms).
const STEP_MS = 70;
const WAVE_MS = 25;

function half(className) {
  const el = document.createElement('span');
  const glyph = document.createElement('i');

  el.className = 'half ' + className;
  glyph.textContent = ' ';
  el.appendChild(glyph);

  return { el: el, glyph: glyph };
}

// Index znaku v sekvenci; neznámý znak se přidá na konec.
function indexOf(char) {
  let index = SEQUENCE.indexOf(char);

  if (index < 0) {
    SEQUENCE.push(char);
    index = SEQUENCE.length - 1;
  }

  return index;
}

// Jeden znak pragotronu: horní a spodní polovina a dvě překlápěné poloviny lístku.
// Změna znaku prochází všemi lístky mezi stávajícím a cílovým znakem, jeden po druhém.
export class FlapChar {
  constructor() {
    this.index = 0;
    this.target = 0;
    this.busy = false;

    this.top = half('top');
    this.bottom = half('bottom');
    this.fallTop = half('top fall');
    this.fallBottom = half('bottom fall');

    this.el = document.createElement('span');
    this.el.className = 'flap';
    this.el.style.setProperty('--step', STEP_MS + 'ms');

    [this.top, this.bottom, this.fallTop, this.fallBottom].forEach((layer) => {
      this.el.appendChild(layer.el);
    });
  }

  setTarget(char, delay) {
    this.target = indexOf(char);

    if (!this.busy) {
      this.busy = true;
      setTimeout(() => this.step(), delay);
    }
  }

  // Nastaví znak okamžitě bez překlápění (např. úvodní obsah tabule). Proběhlá animace se dokončí
  // sama, proto se cíl i aktuální index nastaví na stejnou hodnotu.
  setNow(char) {
    const index = indexOf(char);

    this.index = index;
    this.target = index;

    [this.top, this.bottom, this.fallTop, this.fallBottom].forEach((layer) => {
      layer.glyph.textContent = char;
    });
  }

  step() {
    if (this.index === this.target) {
      this.busy = false;
      return;
    }

    const old = SEQUENCE[this.index];

    this.index = (this.index + 1) % SEQUENCE.length;

    const next = SEQUENCE[this.index];

    this.top.glyph.textContent = next;
    this.fallTop.glyph.textContent = old;
    this.fallBottom.glyph.textContent = next;

    this.el.classList.remove('go');
    void this.el.offsetWidth;
    this.el.classList.add('go');

    setTimeout(() => {
      this.bottom.glyph.textContent = next;
      this.el.classList.remove('go');
      this.step();
    }, STEP_MS);
  }
}

// Řada znaků jedné buňky tabule; počet znaků je pevný, kratší text se doplní mezerami.
export class FlapLine {
  constructor(parent, width) {
    this.chars = [];

    for (let i = 0; i < width; i++) {
      const flap = new FlapChar();

      parent.appendChild(flap.el);
      this.chars.push(flap);
    }
  }

  pad(text) {
    return text.toUpperCase().padEnd(this.chars.length, ' ').slice(0, this.chars.length);
  }

  setText(text) {
    const padded = this.pad(text);

    this.chars.forEach((flap, i) => {
      flap.setTarget(padded[i], i * WAVE_MS);
    });
  }

  setTextNow(text) {
    const padded = this.pad(text);

    this.chars.forEach((flap, i) => {
      flap.setNow(padded[i]);
    });
  }
}
