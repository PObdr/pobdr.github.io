import { icon, difficultyIcon, stationMap } from './icons.js';

const STEPS = ['Obtížnost', 'Stanice', 'Režim', 'Čas a počasí'];

const DIFFICULTIES = [
  { id: 'easy', name: 'Lehká', text: 'Málo vlaků a jednoduché cesty.', level: 1 },
  { id: 'medium', name: 'Střední', text: 'Víc kolejí a křižování vlaků.', level: 2 },
  { id: 'hard', name: 'Těžká', text: 'Hustý provoz a pět kolejí.', level: 3 },
  { id: 'expert', name: 'Expert', text: 'Úvrať, druhá trať a křížení.', level: 4 }
];

// Obtížnost stanic; neznámá stanice se zařadí mezi střední.
const STATION_LEVEL = {
  lipova: 'easy',
  stredov: 'medium',
  brodec: 'medium',
  uzlov: 'hard',
  'kutna-hora': 'expert',
  krizov: 'expert'
};

const MODES = [
  { id: 'shift', name: 'Směna', text: 'Asi 40 minut herního času, na konci body.', icon: 'clock' },
  { id: 'endless', name: 'Nekonečný provoz', text: 'Hraje se, dokud hru neukončíš.', icon: 'infinity' }
];

const DAYPART_ICONS = {
  default: 'list',
  night: 'moon',
  'rush-am': 'sunrise',
  midday: 'sun',
  'rush-pm': 'sunset',
  evening: 'dusk'
};

const WEATHER_ICONS = { clear: 'sun', rain: 'rain', snow: 'snow', fog: 'fog', random: 'dice' };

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
// kliknutím na dlaždici; volba obtížnosti rovnou posune na další krok.
export class Menu {
  constructor(config) {
    this.stations = config.stations;
    this.dayparts = config.dayparts;
    this.weathers = config.weathers;
    this.onStart = config.onStart;
    this.state = this.initial();
  }

  initial() {
    return { step: 0, difficulty: null, station: 'random', mode: 'shift', daypart: 'default', weather: 'clear' };
  }

  mount() {
    this.body = document.getElementById('wizardBody');
    this.steps = document.getElementById('wizardSteps');
    this.back = document.getElementById('backBtn');
    this.next = document.getElementById('nextBtn');
    this.hint = document.getElementById('wizardHint');
    this.extras = document.getElementById('menuExtras');

    this.body.addEventListener('click', (event) => {
      const el = event.target.closest('.tile');

      if (el) {
        this.pick(el.getAttribute('data-group'), el.getAttribute('data-value'));
      }
    });

    this.back.addEventListener('click', () => this.go(this.state.step - 1));
    this.next.addEventListener('click', () => this.advance());
    this.render();
  }

  reset() {
    this.state = this.initial();
    this.render();
  }

  levelOf(station) {
    return STATION_LEVEL[station.id] || 'medium';
  }

  pool() {
    return this.stations.filter((s) => this.levelOf(s) === this.state.difficulty);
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
      this.state.station = 'random';
      this.go(1);

      return;
    }

    this.render();
  }

  go(step) {
    this.state.step = Math.max(0, Math.min(STEPS.length - 1, step));
    this.render();
  }

  advance() {
    if (this.state.step === STEPS.length - 1) {
      this.onStart(this.options());

      return;
    }

    this.go(this.state.step + 1);
  }

  /* ---------- Vykreslení ---------- */

  render() {
    const step = this.state.step;
    const last = step === STEPS.length - 1;

    this.steps.innerHTML = STEPS.map((name, i) => {
      const cls = i === step ? ' class="current"' : (i < step ? ' class="done"' : '');

      return '<li' + cls + '><span>' + (i + 1) + '</span>' + name + '</li>';
    }).join('');

    this.body.innerHTML = [this.stepDifficulty, this.stepStation, this.stepMode, this.stepTime][step].call(this);
    this.back.hidden = step === 0;
    this.next.hidden = step === 0;
    this.next.textContent = last ? 'Zahájit směnu' : 'Další';
    this.next.classList.toggle('primary', last);
    this.extras.hidden = step !== 0;
    this.hint.textContent = step === 0 ? 'Vyber obtížnost.' : '';
  }

  stepDifficulty() {
    const counts = {};

    this.stations.forEach((s) => {
      counts[this.levelOf(s)] = (counts[this.levelOf(s)] || 0) + 1;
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
