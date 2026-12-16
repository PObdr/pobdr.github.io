import { GEO, KINDS } from './config.js';
import { DAYPARTS, passengerFactor, freightFactor } from './daytime.js';
import { opposite } from './geometry.js';

// Čísla vlaků pro jednotlivé stanice a hustota provozu (1 = střední stanice).
const DEFAULT_PROFILE = { intensity: 1, numbers: { Os: 7100, Sp: 2000, R: 700, Ex: 570, Nex: 70100 } };

const PROFILES = {
  lipova: { intensity: 0.75, numbers: { Os: 4500, Sp: 1700, R: 640, Ex: 550, Nex: 51100 } },
  stredov: { intensity: 1, numbers: { Os: 5100, Sp: 1800, R: 645, Ex: 530, Nex: 52200 } },
  uzlov: { intensity: 1.4, numbers: { Os: 6100, Sp: 1900, R: 650, Ex: 560, Nex: 61500 } }
};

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

// Generátor jízdního řádu: hustota provozu se řídí hodinou dne a vlaky se nesmějí
// potkat na stejné koleji ani na stejném úseku trati. Všechny časy jsou v minutách.
export class ScheduleGenerator {
  constructor(station, seed) {
    this.station = station;
    this.profile = PROFILES[station.id] || DEFAULT_PROFILE;
    this.rng = mulberry32(seed);
    this.counters = { Os: 0, Sp: 0, R: 0, Ex: 0, Nex: 0 };
    this.lineBusy = { W: [], E: [] };
    this.trackBusy = {};
    this.next = null;
  }

  generate(from, to) {
    const out = [];

    if (!this.next) {
      this.next = {
        pair: from + Math.round(this.rng() * 6),
        fast: from + 6 + Math.round(this.rng() * 10),
        freight: from + 2 + Math.round(this.rng() * 20)
      };
    }

    while (true) {
      const keys = ['pair', 'fast', 'freight'];
      const key = keys.reduce((a, b) => (this.next[a] <= this.next[b] ? a : b));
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
      period = clamp(60 / Math.max(0.9, 1.3 * passengerFactor(sec) * f), 14, 70);
    } else if (key === 'fast') {
      period = clamp(60 / Math.max(0.5, passengerFactor(sec) * f), 15, 100);
    } else {
      period = clamp(60 / Math.max(0.7, 1.1 * freightFactor(sec) * f), 14, 80);
    }

    this.next[key] = t + Math.round(period * (0.85 + this.rng() * 0.3));
  }

  prune(from) {
    ['W', 'E'].forEach((side) => {
      this.lineBusy[side] = this.lineBusy[side].filter((item) => item.to > from - 10);
    });

    Object.keys(this.trackBusy).forEach((row) => {
      this.trackBusy[row] = this.trackBusy[row].filter((item) => item.to > from - 10);
    });
  }

  rowsFor(kind) {
    const platform = this.station.tracks.filter((t) => t.platform).map((t) => t.row);
    const side = platform.filter((r) => r !== 0).sort((a, b) => Math.abs(a) - Math.abs(b));
    const main = platform.includes(0) ? [0] : [];

    return kind === 'Os' ? side.concat(main) : main.concat(side);
  }

  // Okna obsazení: úsek trati před vjezdem, úsek trati při odjezdu a kolej.
  plan(kind, side, arr, dwell) {
    const stops = kind !== 'Ex' && kind !== 'Nex';
    const out = opposite(side);
    const lead = 130 * (GEO.vmax / vmaxOf(kind)) / 60;
    const windows = stops
      ? { arrive: [arr - 5, arr - 2], depart: [arr + dwell, arr + dwell + 3.5], track: [arr - 1, arr + dwell + 1.5] }
      : { arrive: [arr - lead - 1, arr - 1], depart: [arr - 0.5, arr + 3.5], track: [arr - 2.5, arr + 2.5] };

    if (overlaps(this.lineBusy[side], windows.arrive[0], windows.arrive[1])) {
      return null;
    }

    if (overlaps(this.lineBusy[out], windows.depart[0], windows.depart[1])) {
      return null;
    }

    const rows = stops ? this.rowsFor(kind) : [0];
    const row = rows.find((r) => !overlaps(this.trackBusy[r] || [], windows.track[0], windows.track[1]));

    if (row === undefined) {
      return null;
    }

    return { kind: kind, side: side, out: out, row: row, arr: arr, dwell: dwell, stops: stops, windows: windows };
  }

  commit(p) {
    const w = p.windows;

    if (!this.trackBusy[p.row]) {
      this.trackBusy[p.row] = [];
    }

    const items = [
      [this.lineBusy[p.side], { from: w.arrive[0], to: w.arrive[1] }],
      [this.lineBusy[p.out], { from: w.depart[0], to: w.depart[1] }],
      [this.trackBusy[p.row], { from: w.track[0], to: w.track[1] }]
    ];

    items.forEach(([list, item]) => list.push(item));

    return () => {
      items.forEach(([list, item]) => list.splice(list.indexOf(item), 1));
    };
  }

  makeDef(p) {
    const base = this.profile.numbers[p.kind];

    this.counters[p.kind] += 1;

    const no = base + this.counters[p.kind] * 2 - (p.side === 'W' ? 1 : 0);
    const track = this.station.tracks.find((t) => t.row === p.row);

    return {
      no: p.kind + ' ' + no,
      kind: p.kind,
      side: p.side,
      time: fmt(p.arr),
      dwell: p.stops ? p.dwell : 0,
      stop: p.stops,
      plan: track.name
    };
  }

  // Dvojice osobních vlaků z obou stran, které se ve stanici křižují.
  pairEvent(t) {
    const first = this.rng() < 0.5 ? 'W' : 'E';
    const second = opposite(first);

    for (let shift = 0; shift <= 8; shift++) {
      const a = t + shift;
      const gap = 1 + Math.floor(this.rng() * 3);
      const b = a + gap;
      const planA = this.plan('Os', first, a, gap + 1 + (this.rng() < 0.5 ? 0 : 1));

      if (!planA) {
        continue;
      }

      const undo = this.commit(planA);
      const planB = this.plan('Os', second, b, 1 + Math.floor(this.rng() * 2));

      if (planB) {
        this.commit(planB);

        return [this.makeDef(planA), this.makeDef(planB)];
      }

      undo();
    }

    return [];
  }

  // Rychlík, spěchaný vlak (zastavují) nebo expres (projíždí).
  fastEvent(t) {
    const r = this.rng();
    const kind = r < 0.25 ? 'Ex' : (r < 0.65 ? 'R' : 'Sp');
    const side = this.rng() < 0.5 ? 'W' : 'E';

    return this.single(kind, side, t, 1 + Math.floor(this.rng() * 2));
  }

  freightEvent(t) {
    return this.single('Nex', this.rng() < 0.5 ? 'W' : 'E', t, 0);
  }

  single(kind, side, t, dwell) {
    for (let shift = 0; shift <= 10; shift++) {
      const p = this.plan(kind, side, t + shift, dwell);

      if (p) {
        this.commit(p);

        return [this.makeDef(p)];
      }
    }

    return [];
  }
}

// Sestaví směnu: výchozí ruční jízdní řád, nebo vygenerovaný podle denní doby.
export function buildSession(station, options) {
  const part = DAYPARTS.find((d) => d.id === options.daypart) || DAYPARTS[0];

  if (part.id === 'default' && options.mode === 'shift') {
    return { station: station, generator: null, until: 0 };
  }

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
