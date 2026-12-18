import { GEO, KINDS } from './config.js';
import { DAYPARTS, passengerFactor, freightFactor } from './daytime.js';
import { opposite } from './geometry.js';
import { composeTrain } from './fleet.js';

// Čísla vlaků pro jednotlivé stanice a hustota provozu (intensity). Hustota odpovídá obtížnosti stanice:
// lehké stanice mají nejvýše kolem 8 až 9 vlaků za směnu, střední 11 až 14, těžké asi 15 a expertní mají
// navíc vlaky druhé tratě (Křížov) nebo severní větev s couváním (Hora). Hodnoty platí pro ranní hodiny;
// jinak provoz kolíse podle denní doby (daytime.js).
const DEFAULT_PROFILE = { intensity: 3, numbers: { Os: 7100, Sp: 2000, R: 700, Ex: 570, SC: 500, Nex: 70100 } };

const PROFILES = {
  lipova: { intensity: 2.4, numbers: { Os: 4500, Sp: 1700, R: 640, Ex: 550, SC: 510, Nex: 51100 } },
  zahradky: { intensity: 2.2, numbers: { Os: 4600, Sp: 1730, R: 660, Ex: 540, SC: 515, Nex: 53100 } },
  ledce: { intensity: 2, numbers: { Os: 4700, Sp: 1740, R: 662, Ex: 542, SC: 518, Nex: 53200 } },
  stredov: { intensity: 3, numbers: { Os: 5100, Sp: 1800, R: 645, Ex: 530, SC: 520, Nex: 52200 } },
  brodec: { intensity: 3.6, numbers: { Os: 7100, Sp: 2010, R: 700, Ex: 570, SC: 500, Nex: 70100 } },
  sedlec: { intensity: 3.2, numbers: { Os: 7200, Sp: 2020, R: 710, Ex: 580, SC: 525, Nex: 74100 } },
  uzlov: { intensity: 3.8, numbers: { Os: 6100, Sp: 1900, R: 650, Ex: 560, SC: 530, Nex: 61500 } },
  rozcesti: { intensity: 4, numbers: { Os: 6200, Sp: 1910, R: 670, Ex: 563, SC: 535, Nex: 63500 } },
  'kutna-hora': { intensity: 3, numbers: { Os: 5900, Sp: 1960, R: 760, Ex: 572, SC: 545, Nex: 52300 } },
  krizov: { intensity: 2.4, numbers: { Os: 8100, Sp: 2100, R: 800, Ex: 800, SC: 540, Nex: 80300 } }
};

// Vlaky druhé tratě mají čísla posunutá o tuto hodnotu, aby se nepletly s vlaky hlavní tratě.
const LINE_NUMBER_SHIFT = 1000;

// Kolem průjezdu vlaku druhé tratě křížením nemůže jít další vlak druhé tratě (minuty před a po).
const LINE_GAP_BEFORE = 3;
const LINE_GAP_AFTER = 3;

// Rychlíková dávka: podíl expresu (nezastává), Pendolina SC (zastává), rychlíku R a spěchaného Sp.
const FAST_EX = 0.2;
const FAST_SC = 0.35;
const FAST_R = 0.7;

// Nejkratší odstup (minuty) mezi událostmi stejného druhu.
const MIN_PERIOD = { pair: 9, fast: 10, freight: 10, line: 10, north: 9 };

// Osobní vlaky severní větve: dvojice [odkud, kam] a váha. Vlak ze severu nebo na sever jede jen na
// kolej stanice uvedenou v station.north.rows; vlak, který odjíždí opačným koncem koleje, než přijel
// (sever–západ, západ–sever a obrácení západ–západ, východ–východ), couvá a stojí déle.
const NORTH_COMBOS = [
  [['N', 'W'], 2],
  [['N', 'E'], 2],
  [['W', 'N'], 2],
  [['E', 'N'], 2],
  [['W', 'W'], 1],
  [['E', 'E'], 1]
];

// Prodloužení zdržení a obsazení koleje u vlaku, který couvá (minuty).
const REVERSE_EXTRA = 1;
const REVERSE_DEPART_EXTRA = 1.5;

function mulberry32(seed) {
  let a = seed;

  return () => {
    a = (a + 0x6D2B79F5) | 0;

    let t = Math.imul(a ^ (a >>> 15), 1 | a);

    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;

    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp(value, low, high) {
  return Math.min(high, Math.max(low, value));
}

function pad(n) {
  return String(n).padStart(2, '0');
}

// Minuty od půlnoci na HH:MM; hodina může přesáhnout 24 (nekonečný režim).
function fmt(min) {
  return pad(Math.floor(min / 60)) + ':' + pad(min % 60);
}

function toMinutes(str) {
  const parts = str.split(':');

  return parseInt(parts[0], 10) * 60 + parseInt(parts[1], 10);
}

function overlaps(list, from, to) {
  return list.some((item) => from < item.to && to > item.from);
}

function vmaxOf(kind) {
  return Math.min(KINDS[kind].kmh, GEO.lineKmh) * GEO.speedScale;
}

// Vlak ze západu a severu zastaví u východního konce koleje, vlak z východu u západního. Odjíždí-li
// opačným koncem, couvá (stejná podmínka jako needsReverse v model.js).
function reverses(side, to) {
  return (side !== 'E') !== (to === 'E');
}

function pickWeighted(list, rng) {
  const total = list.reduce((sum, item) => sum + item[1], 0);
  let roll = rng() * total;

  for (const item of list) {
    roll -= item[1];

    if (roll < 0) {
      return item[0];
    }
  }

  return list[0][0];
}

// Generátor jízdního řádu: hustota provozu se řídí hodinou dne a obtížností stanice (profil) a vlaky
// se nesmějí potkat na stejné koleji ani na stejném úseku tratě. Všechny časy jsou v minutách.
// Stanice s druhou tratí (station.line) dostane navíc průjezdy vlaků po druhé trati, stanice se severní
// větví (station.north) osobní vlaky ze severu a na sever, včetně couvajících. Každý vlak dostane
// náhodnou soupravu (typ a počet vozů) podle druhu, viz fleet.js.
export class ScheduleGenerator {
  constructor(station, seed) {
    this.station = station;
    this.profile = PROFILES[station.id] || DEFAULT_PROFILE;
    this.rng = mulberry32(seed);
    this.counters = { Os: 0, Sp: 0, R: 0, Ex: 0, SC: 0, Nex: 0, line: 0 };
    this.lineBusy = { W: [], E: [], N: [] };
    this.trackBusy = {};
    this.secondLineBusy = [];
    this.keys = ['pair', 'fast', 'freight'];

    if (station.line) {
      this.keys.push('line');
    }

    if (station.north) {
      this.keys.push('north');
    }

    this.next = null;
  }

  numberBase(kind) {
    return this.profile.numbers[kind] || DEFAULT_PROFILE.numbers[kind];
  }

  generate(from, to) {
    const out = [];

    if (!this.next) {
      this.next = {
        pair: from + Math.round(this.rng() * 6),
        fast: from + 6 + Math.round(this.rng() * 10),
        freight: from + 2 + Math.round(this.rng() * 20),
        line: from + 3 + Math.round(this.rng() * 8),
        north: from + 2 + Math.round(this.rng() * 8)
      };
    }

    while (true) {
      const key = this.keys.reduce((a, b) => (this.next[a] <= this.next[b] ? a : b));
      const t = this.next[key];

      if (t >= to) {
        break;
      }

      out.push(...this[key + 'Event'](t));
      this.reschedule(key, t);
    }

    this.prune(from);

    return out;
  }

  reschedule(key, t) {
    const sec = t * 60;
    const f = this.profile.intensity;
    let period;

    if (key === 'pair') {
      period = 60 / Math.max(0.9, 1.3 * passengerFactor(sec) * f);
    } else if (key === 'fast') {
      period = 60 / Math.max(0.5, passengerFactor(sec) * f);
    } else if (key === 'line') {
      period = 60 / Math.max(0.8, 1.2 * passengerFactor(sec) * f);
    } else if (key === 'north') {
      period = 60 / Math.max(1, 1.1 * passengerFactor(sec) * f);
    } else {
      period = 60 / Math.max(0.7, 1.1 * freightFactor(sec) * f);
    }

    period = clamp(period, MIN_PERIOD[key], key === 'fast' ? 100 : 80);

    this.next[key] = t + Math.round(period * (0.85 + this.rng() * 0.3));
  }

  prune(from) {
    Object.keys(this.lineBusy).forEach((side) => {
      this.lineBusy[side] = this.lineBusy[side].filter((item) => item.to > from - 10);
    });

    Object.keys(this.trackBusy).forEach((row) => {
      this.trackBusy[row] = this.trackBusy[row].filter((item) => item.to > from - 10);
    });

    this.secondLineBusy = this.secondLineBusy.filter((item) => item.to > from - 10);
  }

  // Koleje s nástupištěm pro zastavující vlak. Vlaky ze severu a na sever jezdí jen po kolejích
  // station.north.rows; ostatní vlaky tyto koleje nepoužívají, aby severní větev zůstala volná.
  rowsFor(kind, north) {
    const northRows = this.station.north ? this.station.north.rows : [];
    const platform = this.station.tracks.filter((t) => t.platform).map((t) => t.row);

    if (north) {
      return platform.filter((r) => northRows.includes(r));
    }

    const usable = platform.filter((r) => !northRows.includes(r));
    const side = usable.filter((r) => r !== 0).sort((a, b) => Math.abs(a) - Math.abs(b));
    const main = usable.includes(0) ? [0] : [];

    return kind === 'Os' ? side.concat(main) : main.concat(side);
  }

  // Okna obsazení: úsek tratě před vjezdem, úsek tratě při odjezdu (strana to) a kolej. Vlak, který
  // couvá, stojí a obsazuje kolej a odjezdový úsek o něco déle.
  plan(kind, side, to, arr, dwell) {
    const stops = kind !== 'Ex' && kind !== 'Nex';
    const north = side === 'N' || to === 'N';
    const back = stops && reverses(side, to);
    const lead = 130 * (GEO.vmax / vmaxOf(kind)) / 60;
    const extra = back ? REVERSE_DEPART_EXTRA : 0;
    const windows = stops
      ? {
        arrive: [arr - 5, arr - 2],
        depart: [arr + dwell, arr + dwell + 3.5 + extra],
        track: [arr - 1, arr + dwell + 1.5 + extra]
      }
      : { arrive: [arr - lead - 1, arr - 1], depart: [arr - 0.5, arr + 3.5], track: [arr - 2.5, arr + 2.5] };

    if (overlaps(this.lineBusy[side], windows.arrive[0], windows.arrive[1])) {
      return null;
    }

    if (overlaps(this.lineBusy[to], windows.depart[0], windows.depart[1])) {
      return null;
    }

    const rows = stops ? this.rowsFor(kind, north) : [0];
    const row = rows.find((r) => !overlaps(this.trackBusy[r] || [], windows.track[0], windows.track[1]));

    if (row === undefined) {
      return null;
    }

    return { kind: kind, side: side, to: to, row: row, arr: arr, dwell: dwell, stops: stops, windows: windows };
  }

  commit(p) {
    const w = p.windows;

    if (!this.trackBusy[p.row]) {
      this.trackBusy[p.row] = [];
    }

    const items = [
      [this.lineBusy[p.side], { from: w.arrive[0], to: w.arrive[1] }],
      [this.lineBusy[p.to], { from: w.depart[0], to: w.depart[1] }],
      [this.trackBusy[p.row], { from: w.track[0], to: w.track[1] }]
    ];

    items.forEach(([list, item]) => list.push(item));

    return () => {
      items.forEach(([list, item]) => list.splice(list.indexOf(item), 1));
    };
  }

  makeDef(p) {
    const base = this.numberBase(p.kind);

    this.counters[p.kind] += 1;

    const no = base + this.counters[p.kind] * 2 - (p.side === 'W' || p.side === 'N' ? 1 : 0);
    const track = this.station.tracks.find((t) => t.row === p.row);
    const unit = composeTrain(p.kind, this.rng, p.stops);

    return {
      no: p.kind + ' ' + no,
      kind: p.kind,
      variant: unit.variant,
      cars: unit.cars,
      side: p.side,
      to: p.to,
      time: fmt(p.arr),
      dwell: p.stops ? p.dwell : 0,
      stop: p.stops,
      plan: track.name
    };
  }

  // Dvojice osobních vlaků z obou stran, které se ve stanici křížují.
  pairEvent(t) {
    const first = this.rng() < 0.5 ? 'W' : 'E';
    const second = opposite(first);

    for (let shift = 0; shift <= 8; shift++) {
      const a = t + shift;
      const gap = 1 + Math.floor(this.rng() * 3);
      const b = a + gap;
      const planA = this.plan('Os', first, second, a, gap + 1 + (this.rng() < 0.5 ? 0 : 1));

      if (!planA) {
        continue;
      }

      const undo = this.commit(planA);
      const planB = this.plan('Os', second, first, b, 1 + Math.floor(this.rng() * 2));

      if (planB) {
        this.commit(planB);

        return [this.makeDef(planA), this.makeDef(planB)];
      }

      undo();
    }

    return [];
  }

  // Rychlíková dávka: expres (projíždí), Pendolino SC, rychlík R a spěchaný Sp (zastavují).
  fastEvent(t) {
    const r = this.rng();
    let kind = 'Sp';

    if (r < FAST_EX) {
      kind = 'Ex';
    } else if (r < FAST_SC) {
      kind = 'SC';
    } else if (r < FAST_R) {
      kind = 'R';
    }

    const side = this.rng() < 0.5 ? 'W' : 'E';

    return this.single(kind, side, t, 1 + Math.floor(this.rng() * 2));
  }

  freightEvent(t) {
    return this.single('Nex', this.rng() < 0.5 ? 'W' : 'E', t, 0);
  }

  // Osobní vlak severní větve nebo obrácení vlaku (západ–západ, východ–východ). Vlak, který couvá,
  // stojí o minutu déle.
  northEvent(t) {
    const combo = pickWeighted(NORTH_COMBOS, this.rng);
    const side = combo[0];
    const to = combo[1];
    const dwell = 2 + (reverses(side, to) ? REVERSE_EXTRA : 0);

    for (let shift = 0; shift <= 10; shift++) {
      const p = this.plan('Os', side, to, t + shift, dwell);

      if (p) {
        this.commit(p);

        return [this.makeDef(p)];
      }
    }

    return [];
  }

  // Vlak druhé tratě: náhodný směr, druh osobní, rychlík nebo nákladní; vlaky druhé tratě se
  // nesmějí potkat ani sledovat tak těsně, aby se kryly na křížení.
  lineEvent(t) {
    const r = this.rng();
    const kind = r < 0.25 ? 'Nex' : (r < 0.4 ? 'R' : 'Os');
    const side = this.rng() < 0.5 ? 'U' : 'D';

    for (let shift = 0; shift <= 10; shift++) {
      const at = t + shift;

      if (!overlaps(this.secondLineBusy, at - LINE_GAP_BEFORE, at + LINE_GAP_AFTER)) {
        this.secondLineBusy.push({ from: at - LINE_GAP_BEFORE, to: at + LINE_GAP_AFTER });

        return [this.makeLineDef(kind, side, at)];
      }
    }

    return [];
  }

  makeLineDef(kind, side, at) {
    this.counters.line += 1;

    const no = this.numberBase(kind) + LINE_NUMBER_SHIFT + this.counters.line * 2 - (side === 'U' ? 1 : 0);
    const unit = composeTrain(kind, this.rng, false);

    return {
      no: kind + ' ' + no,
      kind: kind,
      variant: unit.variant,
      cars: unit.cars,
      side: side,
      to: opposite(side),
      time: fmt(at),
      dwell: 0,
      stop: false,
      plan: 'B',
      line: true
    };
  }

  single(kind, side, t, dwell) {
    for (let shift = 0; shift <= 10; shift++) {
      const p = this.plan(kind, side, opposite(side), t + shift, dwell);

      if (p) {
        this.commit(p);

        return [this.makeDef(p)];
      }
    }

    return [];
  }
}

// Sestaví směnu: jízdní řád se vždy generuje podle denní doby (výchozí ranní směna začíná v čase
// stanice). Výjimkou je tutoriál, který má pevně zadané dva vlaky.
export function buildSession(station, options) {
  if (options.tutorial) {
    return { station: station, generator: null, until: 0 };
  }

  const part = DAYPARTS.find((d) => d.id === options.daypart) || DAYPARTS[0];
  const startStr = part.start || station.start;
  const from = toMinutes(startStr) + 6;
  const to = from + (options.mode === 'endless' ? 45 : 42);
  const generator = new ScheduleGenerator(station, Date.now() % 2147483647);
  const trains = generator.generate(from, to);

  return {
    station: Object.assign({}, station, { start: startStr, trains: trains }),
    generator: generator,
    until: to
  };
}
