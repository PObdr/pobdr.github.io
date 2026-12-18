// Bublina tutoriálu: zobrazí pokyn u místa, kam má hráč kliknout. Nad cílem (nebo pod ním, není-li nahohře
// místo) je bublina se šipkou a kolem cíle pulzuje rámeček. Bez cíle je bublina uprostřed nahoře nad
// schématem. Cíl je CSS selektor; volá se každý snímek, takže bublina sleduje cíl i při změně velikosti okna.
const GAP = 16;
const MARGIN = 8;
const ARROW_INSET = 18;
const RING_PAD = 6;

function clamp(value, low, high) {
  return Math.min(high, Math.max(low, value));
}

export class TutorialBubble {
  constructor(bubble) {
    this.bubble = bubble;
    this.ring = document.createElement('div');
    this.ring.className = 'tutorialRing hidden';
    document.body.appendChild(this.ring);
    this.key = '';
  }

  hide() {
    this.bubble.classList.add('hidden');
    this.ring.classList.add('hidden');
  }

  show(hint) {
    const key = hint.step + ':' + hint.text;

    if (key !== this.key) {
      this.key = key;
      this.fill(hint);
    }

    this.bubble.classList.remove('hidden');
    this.place(this.rectOf(hint.target));
  }

  fill(hint) {
    const head = document.createElement('small');
    const text = document.createElement('span');

    head.textContent = 'Krok ' + hint.step + '/' + hint.total;
    text.textContent = hint.text;
    this.bubble.replaceChildren(head, text);
  }

  rectOf(target) {
    if (!target) {
      return null;
    }

    const list = document.querySelectorAll(target.selector);

    if (!list.length) {
      return null;
    }

    const rect = list[target.last ? list.length - 1 : 0].getBoundingClientRect();

    return rect.width > 0 && rect.height > 0 ? rect : null;
  }

  place(rect) {
    const bubble = this.bubble;
    const width = bubble.offsetWidth;
    const height = bubble.offsetHeight;

    bubble.classList.remove('over', 'under');

    if (!rect) {
      const top = document.getElementById('scheme').getBoundingClientRect().top;

      this.ring.classList.add('hidden');
      bubble.style.left = Math.round((window.innerWidth - width) / 2) + 'px';
      bubble.style.top = Math.round(top + MARGIN) + 'px';

      return;
    }

    const centerX = rect.left + rect.width / 2;
    const over = rect.top - height - GAP >= MARGIN;
    const left = clamp(centerX - width / 2, MARGIN, window.innerWidth - width - MARGIN);
    const top = over ? rect.top - height - GAP : rect.bottom + GAP;

    bubble.classList.add(over ? 'over' : 'under');
    bubble.style.left = Math.round(left) + 'px';
    bubble.style.top = Math.round(top) + 'px';
    bubble.style.setProperty('--arrow', Math.round(clamp(centerX - left, ARROW_INSET, width - ARROW_INSET)) + 'px');

    this.ring.classList.remove('hidden');
    this.ring.style.left = Math.round(rect.left - RING_PAD) + 'px';
    this.ring.style.top = Math.round(rect.top - RING_PAD) + 'px';
    this.ring.style.width = Math.round(rect.width + 2 * RING_PAD) + 'px';
    this.ring.style.height = Math.round(rect.height + 2 * RING_PAD) + 'px';
  }
}
