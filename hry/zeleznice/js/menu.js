import { icon, difficultyIcon, stationMap } from './icons.js';
import { opposite } from './geometry.js';
import { DEFAULT_DAYPART } from './daytime.js';

const BASE_STEPS = ['Obtížnost', 'Stanice', 'Režim', 'Čas a počasí'];

const DIFFICULTIES = [
  { id: 'easy', name: 'Lehká', text: 'Málo vlaků a jednoduché cesty.', level: 1 },
  { id: 'medium', name: 'Střední', text: 'Víc kolejí a křižování vlaků.', level: 2 },
  { id: 'hard', name: 'Těžká', text: 'Hustý provoz a pět kolejí.', level: 3 },
  { id: 'expert', name: 'Expert', text: 'Úvrať, druhá trať a křížení.', level: 4 }
];

// Hranice skóre složitosti stanice pro zařazení do obtížnosti (viz complexity).
const LEVEL_LIMITS = [
  { id: 'easy', below: 13.5 },
  { id: 'medium', below: 16.5 },
  { id: 'hard', below: 20 }
];

const MODES = [
  { id: 'shift', name: 'Směna', text: 'Asi 40 minut herního času, na konci body.', icon: 'clock' },
  { id: 'endless', name: 'Nekonečný provoz', text: 'Hraje se, dokud hru neukončíš.', icon: 'infinity' }
];

const DAYPART_ICONS = {
  night: 'moon',
  'rush-am': 'sunrise',
  midday: 'sun',
  'rush-pm': 'sunset',
  evening: 'dusk'
};

const WEATHER_ICONS = { clear: 'sun', rain: 'rain', snow: 'snow', fog: 'fog', random: 'dice' };

// Skupiny, jejichž výběr samostatně dokončí krok a rovnou posune dál. Krok s více skupinami
// (denní doba a počasí) se takto neposouvá a pokračuje se tlačítkem.
const ADVANCING_GROUPS = ['difficulty', 'station', 'mode'];

// Panely vedle průvodce: název panelu a prvek v index.html.
const PANELS = {
  sound: { title: 'Zvuky', element: 'panelSound' },
  ach: { title: 'Úspěchy', element: 'panelAch' },
  help: { title: 'Jak hrát', element: 'panelHelp' }
};

const DEFAULT_TITLE = 'Nová hra';

// Vlak, který odjíždí opačným koncem koleje, než přijel, couvá (stejná podmínka jako v modelu).
function reverses(train) {
  if (!train.stop || train.line) {
    return false;
  }

  const to = train.to || opposite(train.side);

  return (train.side !== 'E') !== (to === 'E');
}

// Složitost stanice z jejích dat: počet kolejí a přejezdů, severní větev, druhá trať, couvání
// a hustota ručního jízdního řádu. Použije se jen u stanice bez pole difficulty (easy, medium, hard,
// expert), které hodnotu přepíše.
export function complexity(station) {
  return station.tracks.length * 2 +
    station.crossings.length * 1.5 +
    station.trains.length * 0.5 +
    (station.north ? 4 : 0) +
    (station.line ? 5 : 0) +
    station.trains.filter(reverses).length * 0.3;
}

export function levelOf(station) {
  if (station.difficulty) {
    return station.difficulty;
  }

  const score = complexity(station);
  const found = LEVEL_LIMITS.find((l) => score < l.below);

  return found ? found.id : 'expert';
}

function tile(group, value, selected, iconHtml, title, text) {
  return '<button type="button" class="tile' + (selected ? ' selected' : '') + '" data-group="' + group + '" data-value="' + value + '">' +
    '<span class="tileIcon">' + iconHtml + '</span>' +
    '<strong>' + title + '</strong>' +
    (text ? '<small>' + text + '</small>' : '') +
    '</button>';
}

// Rozdělí popisek jako „Ranní špička (svitání)“ na název a upřesnění.
function splitLabel(label) {
  const match = label.match(/^(.*?)\s*\((.*)\)$/);

  return match ? { name: match[1], text: match[2] } : { name: label, text: '' };
}

// Průvodce začátkem hry: obtížnost, stanice, režim a nakonec denní doba s počasím. Výběr se dělá
// kliknutím na dlaždici; obtížnost, stanice i režim po kliknutí rovnou posunou dál, poslední krok
// (dvě skupiny) ne. Denní doby jsou řazené podle začátku a předvybraná je DEFAULT_DAYPART. Má-li
// obtížnost jedinou stanici, vybere se sama a krok se přeskočí. Na prvním kroku jsou ikonová
// tlačítka, která místo průvodce otevřou panel (zvuky, úspěchy, nápověda).
export class Menu {
  constructor(config) {
    this.stations = config.stations;
    this.dayparts = config.dayparts.slice().sort((a, b) => a.start.localeCompare(b.start));
    this.weathers = config.weathers;
    this.onStart = config.onStart;
    this.state = this.initial();
  }

  initial() {
    return { step: 0, panel: null, difficulty: null, station: 'random', mode: 'shift', daypart: DEFAULT_DAYPART, weather: 'clear' };
  }

  mount() {
    this.title = document.getElementById('wizardTitle');
    this.body = document.getElementById('wizardBody');
    this.steps = document.getElementById('wizardSteps');
    this.back = document.getElementById('backBtn');
    this.next = document.getElementById('nextBtn');
    this.hint = document.getElementById('wizardHint');
    this.extras = document.getElementById('menuExtras');

    document.querySelectorAll('[data-icon]').forEach((el) => {
      el.innerHTML = icon(el.getAttribute('data-icon'), 30);
    });

    this.body.addEventListener('click', (event) => {
      const el = event.target.closest('.tile');

      if (el) {
        this.pick(el.getAttribute('data-group'), el.getAttribute('data-value'));
      }
    });

    this.extras.addEventListener('click', (event) => {
      const el = event.target.closest('[data-panel]');

      if (el) {
        this.openPanel(el.getAttribute('data-panel'));
      }
    });

    this.back.addEventListener('click', () => {
      if (this.state.panel) {
        this.openPanel(null);
      } else {
        this.go(this.previousStep());
      }
    });

    this.next.addEventListener('click', () => this.advance());

    // Řadič přepisuje počet splněných úspěchů a tlačítko ho má ukazovat i bez nového vykreslení menu.
    new MutationObserver(() => this.updateAchievementButton()).observe(document.getElementById('achCount'), {
      childList: true,
      characterData: true,
      subtree: true
    });

    this.render();
  }

  reset() {
    this.state = this.initial();
    this.render();
  }

  openPanel(name) {
    this.state.panel = name;
    this.render();
  }

  pool() {
    return this.stations.filter((s) => levelOf(s) === this.state.difficulty);
  }

  // Obtížnost s jedinou stanicí: volba stanice se přeskočí.
  single() {
    return this.state.difficulty !== null && this.pool().length === 1;
  }

  previousStep() {
    return this.state.step === 2 && this.single() ? 0 : this.state.step - 1;
  }

  // Hodnoty vybrané hráčem; náhodná stanice se vybere až teď z vybrané obtížnosti.
  options() {
    const s = this.state;
    const pool = this.pool();
    const station = s.station === 'random' ? pool[Math.floor(Math.random() * pool.length)] : this.stations.find((x) => x.id === s.station);

    return { stationId: station.id, daypart: s.daypart, weather: s.weather, mode: s.mode };
  }

  pick(group, value) {
    this.state[group] = value;

    if (group === 'difficulty') {
      const pool = this.pool();

      this.state.station = pool.length === 1 ? pool[0].id : 'random';
      this.go(pool.length === 1 ? 2 : 1);

      return;
    }

    if (ADVANCING_GROUPS.includes(group)) {
      this.go(this.state.step + 1);

      return;
    }

    this.render();
  }

  go(step) {
    this.state.step = Math.max(0, Math.min(BASE_STEPS.length - 1, step));
    this.render();
  }

  advance() {
    if (this.state.step === BASE_STEPS.length - 1) {
      this.onStart(this.options());

      return;
    }

    this.go(this.state.step + 1);
  }

  /* ---------- Vykreslení ---------- */

  // Názvy kroků; přeskočený krok stanice ukazuje jméno vybrané stanice.
  stepNames() {
    const names = BASE_STEPS.slice();

    if (this.single()) {
      names[1] = this.pool()[0].name;
    }

    return names;
  }

  // Ikonové tlačítko Úspěchy ukazuje počet splněných (text doplňuje řadič do prvku achCount).
  updateAchievementButton() {
    const count = document.getElementById('achCount').textContent;
    const label = document.getElementById('achBtnCount');

    label.textContent = count ? ' ' + count : '';
  }

  showPanels(panel) {
    Object.keys(PANELS).forEach((key) => {
      document.getElementById(PANELS[key].element).hidden = key !== panel;
    });
  }

  render() {
    const step = this.state.step;
    const panel = this.state.panel;
    const last = step === BASE_STEPS.length - 1;
    const skipped = this.single() ? 1 : -1;

    this.steps.innerHTML = this.stepNames().map((name, i) => {
      const done = i < step || (i === skipped && step > 1);
      const cls = i === step ? ' class="current"' : (done ? ' class="done"' : '');

      return '<li' + cls + '><span>' + (i + 1) + '</span>' + name + '</li>';
    }).join('');

    this.body.innerHTML = [this.stepDifficulty, this.stepStation, this.stepMode, this.stepTime][step].call(this);
    this.title.textContent = panel ? PANELS[panel].title : DEFAULT_TITLE;
    this.steps.hidden = Boolean(panel);
    this.body.hidden = Boolean(panel);
    this.showPanels(panel);
    this.back.hidden = !panel && step === 0;
    this.back.textContent = panel ? 'Zpět do menu' : 'Zpět';
    this.next.hidden = Boolean(panel) || step < BASE_STEPS.length - 1;
    this.next.textContent = 'Zahájit směnu';
    this.next.classList.toggle('primary', last);
    this.extras.hidden = step !== 0 || Boolean(panel);
    this.hint.textContent = this.hintText();
    this.updateAchievementButton();
  }

  // Nápověda u tlačítek: každý krok, který se po kliknutí posune sám, to říká.
  hintText() {
    if (this.state.panel) {
      return '';
    }

    return ['Vyber obtížnost.', 'Vyber stanici.', 'Vyber režim.', ''][this.state.step];
  }

  stepDifficulty() {
    const counts = {};

    this.stations.forEach((s) => {
      counts[levelOf(s)] = (counts[levelOf(s)] || 0) + 1;
    });

    return '<div class="tiles">' + DIFFICULTIES.map((d) => {
      const n = counts[d.id] || 0;
      const stations = n === 1 ? '1 stanice' : (n < 5 ? n + ' stanice' : n + ' stanic');

      return tile('difficulty', d.id, this.state.difficulty === d.id, difficultyIcon(d.level, 44), d.name, d.text + ' (' + stations + ')');
    }).join('') + '</div>';
  }

  stepStation() {
    const random = tile('station', 'random', this.state.station === 'random', icon('dice', 44), 'Náhodná', 'Stanici vybere hra.');
    const stations = this.pool().map((s) => {
      return tile('station', s.id, this.state.station === s.id, '<span class="stationMap">' + stationMap(s) + '</span>', s.name, s.description);
    }).join('');

    return '<div class="tiles stations">' + random + stations + '</div>';
  }

  stepMode() {
    return '<div class="tiles">' + MODES.map((m) => {
      return tile('mode', m.id, this.state.mode === m.id, icon(m.icon, 44), m.name, m.text);
    }).join('') + '</div>';
  }

  stepTime() {
    const dayparts = this.dayparts.map((d) => {
      const label = splitLabel(d.label);

      return tile('daypart', d.id, this.state.daypart === d.id, icon(DAYPART_ICONS[d.id], 36), label.name, label.text);
    }).join('');
    const weathers = this.weathers.concat([{ id: 'random', label: 'Náhodné' }]).map((w) => {
      return tile('weather', w.id, this.state.weather === w.id, icon(WEATHER_ICONS[w.id], 36), w.label, '');
    }).join('');

    return '<h3 class="groupTitle">Denní doba</h3><div class="tiles small">' + dayparts + '</div>' +
      '<h3 class="groupTitle">Počasí</h3><div class="tiles small">' + weathers + '</div>' +
      '<p class="summary">' + this.summary() + '</p>';
  }

  // Shrnutí všech voleb na posledním kroku.
  summary() {
    const s = this.state;
    const station = s.station === 'random' ? 'Náhodná stanice' : this.stations.find((x) => x.id === s.station).name;
    const level = DIFFICULTIES.find((d) => d.id === s.difficulty).name;
    const mode = MODES.find((m) => m.id === s.mode).name;
    const daypart = splitLabel(this.dayparts.find((d) => d.id === s.daypart).label).name;
    const weather = s.weather === 'random' ? 'Náhodné' : this.weathers.find((w) => w.id === s.weather).label;

    return [level, station, mode, daypart, weather].join(' · ');
  }
}
