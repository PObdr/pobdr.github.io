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

// Kroky tutoriálu: každý má text a podmínku, kdy je splněn (podle stavu hry, ne podle pořadí kliknutí).
// Texty tyká hráči, stejně jako menu.
const STEPS = [
  {
    text: 'Zleva se blíží vlak Os 9001. Kliknutím na tlačítko „Vjezd zleva“ (nebo na vjezdové návěstidlo vlevo) vyber stranu vjezdu.',
    done: (s) => s.ui.selectedSide === 'W' || Boolean(s.os.route) || RUNNING_STATES.includes(s.os.state)
  },
  {
    text: 'Vyber kolej 2 (tlačítko „Kolej 2“ nebo kliknutím na kolej). Postaví se cesta a vjezdové návěstidlo se rozsvítí zeleně.',
    done: (s) => Boolean(s.os.route) || RUNNING_STATES.includes(s.os.state)
  },
  {
    text: 'Vlak jede na kolej 2. Počkej, až zastaví u nástupiště.',
    done: (s) => ['stopped', 'departing', 'done'].includes(s.os.state)
  },
  {
    text: 'Vlak odjede nejdříve v čase uvedeném ve sloupci „Odj.“ v jízdním řádu. Jeho cesta vede přes přejezd, proto ho nejdřív zavři tlačítkem „Přejezd V“. Závory se spustí po krátké výstraže.',
    done: (s) => s.game.crossings.E.state === 'closed'
  },
  {
    text: 'Postav odjezdovou cestu tlačítkem „Odjezd z 2“. Vlak odjede, až nastane čas odjezdu a odjezdové návěstidlo svítí zeleně.',
    done: (s) => Boolean(s.os.route && s.os.route.mode === 'depart') || ['departing', 'done'].includes(s.os.state)
  },
  {
    text: 'Vlak odjíždí. Když přejezd přejede, znovu ho otevři, ať auta nečekají zbytečně.',
    done: (s) => s.os.state === 'done' && crossingOpen(s)
  },
  {
    text: 'Zprava přijede nákladní Nex 9002, který stanicí jen projíždí. Zavři přejezd, zvol „Vjezd zprava“ a kolej 1 (hlavní). Projíždějící vlak má jet po hlavní koleji.',
    done: (s) => s.nex.state === 'done'
  },
  {
    text: 'Hotovo! Tlačítkem „Ukončit“ se vrátíš do menu a můžeš zahájit normální směnu.',
    done: () => false
  }
];

// Průvodce tutoriálem: podle stavu hry vybere aktuální krok.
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

    return { step: this.index + 1, total: STEPS.length, text: STEPS[this.index].text };
  }
}
