import { icon } from './icons.js';

// Vzhled dlaždice každé skupiny zvuků: ikona a krátký název; podrobný popis bere z audio.js.
const LOOK = {
  crossing: { icon: 'bell', name: 'Přejezd' },
  horn: { icon: 'horn', name: 'Houkačka' },
  whistle: { icon: 'whistle', name: 'Píšťalka' },
  board: { icon: 'board', name: 'Tabule' },
  ambient: { icon: 'wind', name: 'Počasí a jízda' }
};

// Panel zvuků v menu: každá skupina je dlaždice s ikonou. Zapnutá skupina je zvýrazněná, kliknutím se
// zvýraznění odebere a skupina se vypne; dalším kliknutím se zase zapne. Výchozí je vše zapnuté
// (viz DEFAULTS v audio.js), uložené nastavení se obnoví.
export function mountSoundPanel(box, sound, groups) {
  function render() {
    const tiles = groups.map((g) => {
      const look = LOOK[g.id] || { icon: 'sound', name: g.label };
      const on = Boolean(sound.settings.groups[g.id]);

      return '<button type="button" class="tile' + (on ? ' selected' : ' off') + '" data-sound="' + g.id + '" aria-pressed="' + on + '">' +
        '<span class="tileIcon">' + icon(look.icon, 40) + '</span>' +
        '<strong>' + look.name + '</strong>' +
        '<small>' + g.label + '</small>' +
        '</button>';
    }).join('');

    box.innerHTML = '<p class="panelHint">Kliknutím zvuk vypneš nebo znovu zapneš. Hlasitost a celkové ztlumení jsou v záhlaví hry.</p>' +
      '<div class="tiles sounds">' + tiles + '</div>';
  }

  box.addEventListener('click', (event) => {
    const el = event.target.closest('[data-sound]');

    if (!el) {
      return;
    }

    const id = el.getAttribute('data-sound');

    sound.setGroup(id, !sound.settings.groups[id]);
    render();
  });

  render();
}
