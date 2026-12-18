// Tutoriálová stanice: jeden zastavující vlak zleva a jeden průjezdový zprava, přejezd na východním zhlaví.
export const TUTORIAL_STATION = {
  id: 'tutorial',
  name: 'Tutoriál',
  description: '',
  start: '07:56',
  crossings: ['E'],
  tracks: [
    { row: 0, name: '1', platform: false },
    { row: 1, name: '2', platform: true }
  ],
  trains: [
    { no: 'Os 9001', kind: 'Os', side: 'W', time: '08:00', dwell: 1, stop: true, plan: '2' },
    { no: 'Nex 9002', kind: 'Nex', side: 'E', time: '08:09', dwell: 0, stop: false, plan: '1' }
  ]
};

const RUNNING_STATES = ['entering', 'stopped', 'departing', 'running', 'done'];

function crossingOpen(s) {
  const state = s.game.crossings.E.state;

  return state === 'open' || state === 'opening';
}

// Cíle bubliny: oblasti pro klikání ve schématu (průhledné obdélníky v #hits), takže bublina funguje
// stejně na počítači i na mobilu, kde jsou tlačítka v panelu skrytá. Pole last vybere poslední z více
// shodných oblastí (odjezdové návěstidlo na východním konci koleje).
const TARGET = {
  entryW: { selector: '[data-sig="W"]' },
  entryE: { selector: '[data-sig="E"]' },
  track1: { selector: '[data-row="0"]' },
  track2: { selector: '[data-row="1"]' },
  departE: { selector: '[data-dep="1"]', last: true },
  crossing: { selector: '[data-cross="E"]' },
  end: { selector: '#endBtn' }
};

// Poslední krok: nákladní vlak z prava. Nejdřív se zavře přejezd, pak se vybere vjezdové návěstidlo
// a nakonec hlavní kolej; potom už vlak jen projede.
function freightPhase(s) {
  if (s.nex.route || RUNNING_STATES.includes(s.nex.state)) {
    return 'wait';
  }

  if (s.game.crossings.E.state !== 'closed') {
    return 'crossing';
  }

  return s.ui.selectedSide === 'E' ? 'track' : 'entry';
}

const FREIGHT_STEP = {
  wait: { text: 'Cesta je postavená. Počkej, až nákladní vlak projede.', target: null },
  crossing: { text: 'Zprava přijede nákladní Nex 9002, který stanicí jen projíždí. Nejdřív zavři přejezd.', target: TARGET.crossing },
  entry: { text: 'Teď klikni na pravé vjezdové návěstidlo.', target: TARGET.entryE },
  track: { text: 'Vyber hlavní kolej 1: projíždějící vlak má jet po hlavní koleji.', target: TARGET.track1 }
};

// Kroky tutoriálu: každý má text, cíl bubliny (null = bublina bez šipky) a podmínku, kdy je splněn
// (podle stavu hry, ne podle pořadí kliknutí). Text i cíl může být funkce stavu. Texty tyká hráči,
// stejně jako menu.
const STEPS = [
  {
    text: 'Zleva se blíží vlak Os 9001. Klikni na vjezdové návěstidlo, kterým ho pustíš dovnitř.',
    target: TARGET.entryW,
    done: (s) => s.ui.selectedSide === 'W' || Boolean(s.os.route) || RUNNING_STATES.includes(s.os.state)
  },
  {
    text: 'Teď klikni na kolej 2. Postaví se cesta a návěstidlo se rozsvítí zeleně.',
    target: TARGET.track2,
    done: (s) => Boolean(s.os.route) || RUNNING_STATES.includes(s.os.state)
  },
  {
    text: 'Vlak jede na kolej 2. Počkej, až zastaví u nástupiště.',
    target: null,
    done: (s) => ['stopped', 'departing', 'done'].includes(s.os.state)
  },
  {
    text: 'Vlak odjede nejdříve v čase ze sloupce „Odj.“ v jízdním řádu. Jeho cesta vede přes přejezd, proto ho nejdřív zavři kliknutím na silnici.',
    target: TARGET.crossing,
    done: (s) => s.game.crossings.E.state === 'closed'
  },
  {
    text: 'Klikni na odjezdové návěstidlo koleje 2. Vlak odjede, až nastane čas odjezdu.',
    target: TARGET.departE,
    done: (s) => Boolean(s.os.route && s.os.route.mode === 'depart') || ['departing', 'done'].includes(s.os.state)
  },
  {
    text: 'Vlak odjíždí. Až přejezd přejede, klikni na silnici a znovu ho otevři, ať auta nečekají zbytečně.',
    target: TARGET.crossing,
    done: (s) => s.os.state === 'done' && crossingOpen(s)
  },
  {
    text: (s) => FREIGHT_STEP[freightPhase(s)].text,
    target: (s) => FREIGHT_STEP[freightPhase(s)].target,
    done: (s) => s.nex.state === 'done'
  },
  {
    text: 'Hotovo! Klikni na „Ukončit“, vrať se do menu a zahaj normální směnu.',
    target: TARGET.end,
    done: () => false
  }
];

function resolve(value, state) {
  return typeof value === 'function' ? value(state) : value;
}

// Průvodce tutoriálem: podle stavu hry vybere aktuální krok a vrátí jeho text a cíl bubliny.
export class Tutorial {
  constructor() {
    this.index = 0;
  }

  hint(game, ui) {
    const find = (no) => game.trains.find((t) => t.no === no);
    const state = { game: game, ui: ui, os: find('Os 9001'), nex: find('Nex 9002') };

    while (this.index < STEPS.length - 1 && STEPS[this.index].done(state)) {
      this.index += 1;
    }

    const step = STEPS[this.index];

    return {
      step: this.index + 1,
      total: STEPS.length,
      text: resolve(step.text, state),
      target: resolve(step.target, state)
    };
  }
}
