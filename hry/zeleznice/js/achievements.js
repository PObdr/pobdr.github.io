import { icon } from './icons.js';

const STORAGE_KEY = 'zeleznice.v1';

const STATION_PERCENT = 0.6;
const RUSH_PARTS = ['rush-am', 'rush-pm'];
const ALL_KINDS = ['Os', 'Sp', 'R', 'Ex', 'SC', 'Nex'];
const ALL_WEATHER = ['clear', 'rain', 'snow', 'fog'];
const PERFECT_PERCENT = 0.95;
const HOUR = 3600;

// Stanice podle obtížnosti (stejné rozdělení jako v menu, viz levelOf v menu.js). Id úspěchu stanice
// je shodné s id stanice.
const TIERS = [
  ['lipova', 'zahradky', 'ledce'],
  ['stredov', 'brodec', 'sedlec'],
  ['uzlov', 'rozcesti'],
  ['kutna-hora', 'krizov']
];
const ALL_STATIONS = [].concat(...TIERS);

// Barva odemknuté a zamčené ikony (SVG ikony berou barvu z currentColor).
const ICON_UNLOCKED = '#f1c40f';
const ICON_LOCKED = '#7d8896';

// Skupiny v seznamu úspěchů (pořadí zobrazení).
const GROUPS = ['Dlouhodobé', 'Stanice a směny', 'Počasí a denní doba', 'Vlaky a silnice', 'Nekonečný provoz'];

// Celkové počty napříč hrami (ukládá se průběžně): handled (odbavené vlaky), seconds (herní čas ve
// službě), crossed (vlaky přes přejezd), shifts (dokončené směny), perfect (směny s 95 % bodů a víc),
// line (vlaky druhé tratě) a kinds (počty podle druhu vlaku).
function emptyTotals() {
  return { handled: 0, seconds: 0, crossed: 0, shifts: 0, perfect: 0, line: 0, kinds: {} };
}

// Kontext hodnocení (viz controller.js): stationId, daypart, mode, completed, score, percent, handled,
// crossed, hasCrossings, penalty, maxDelay, roadWait, elapsed, kinds (počet odbavených vlaků podle
// druhu v této hře), variants, maxFreightCars, lineHandled, weathers a total (celkové počty napříč
// hrami; doplňuje evaluate). Pole icon je název SVG ikony z icons.js.
function stationMastered(id) {
  return (c) => c.completed && c.stationId === id && c.percent >= STATION_PERCENT;
}

// Úspěch za zvládnutí stanice; popis se skládá z pádu („v Lipové“, „ve Středově“).
function station(group, id, iconName, name, where) {
  return {
    id: id,
    group: group,
    icon: iconName,
    name: name,
    desc: 'Dokonči směnu ' + where + ' s alespoň 60 % bodů.',
    test: stationMastered(id)
  };
}

// Úspěch za zvládnutí všech stanic ze seznamu; postup je počet zvládnutých stanic.
function allOf(group, id, iconName, name, desc, list) {
  return {
    id: id,
    group: group,
    icon: iconName,
    name: name,
    desc: desc,
    test: (c, has) => list.every(has),
    progress: (t, has) => {
      const value = list.filter(has).length;

      return { value: value, max: list.length, text: plain(value, list.length) };
    }
  };
}

function count(map, key) {
  return (map && map[key]) || 0;
}

// Dlouhodobý úspěch: metric(total) vrací aktuální hodnotu, format udává text postupu.
function milestone(group, id, iconName, name, desc, metric, target, format) {
  return {
    id: id,
    group: group,
    icon: iconName,
    name: name,
    desc: desc,
    test: (c) => metric(c.total) >= target,
    progress: (total) => ({ value: metric(total), max: target, text: format(metric(total), target) })
  };
}

function plain(value, max) {
  return Math.min(value, max) + ' / ' + max;
}

// Herní čas se ukládá v sekundách (value i max), zobrazuje se v hodinách.
function hours(value, max) {
  return (Math.min(value, max) / HOUR).toFixed(1).replace('.', ',') + ' / ' + (max / HOUR) + ' h';
}

const G = GROUPS;
const handled = (t) => t.handled;
const shifts = (t) => t.shifts;
const seconds = (t) => t.seconds;
const perfect = (t) => t.perfect;
const crossed = (t) => t.crossed;
const lineTotal = (t) => t.line;
const kindTotal = (kind) => (t) => count(t.kinds, kind);

export const ACHIEVEMENTS = [
  // Dlouhodobé: počítají se napříč hrami.
  milestone(G[0], 'trains100', 'ticket', 'Učeň výpravcího', 'Odbav celkem 100 vlaků (napříč hrami).', handled, 100, plain),
  milestone(G[0], 'trains200', 'signal', 'Výpravcí', 'Odbav celkem 200 vlaků.', handled, 200, plain),
  milestone(G[0], 'trains500', 'medal', 'Starší výpravcí', 'Odbav celkem 500 vlaků.', handled, 500, plain),
  milestone(G[0], 'trains1000', 'station', 'Přednosta stanice', 'Odbav celkem 1000 vlaků.', handled, 1000, plain),
  milestone(G[0], 'trains5000', 'trophy', 'Generální ředitel', 'Odbav celkem 5000 vlaků.', handled, 5000, plain),
  milestone(G[0], 'shifts5', 'calendar', 'Pravidelná docházka', 'Dokonči celkem 5 směn.', shifts, 5, plain),
  milestone(G[0], 'shifts25', 'calendarGrid', 'Stálý zaměstnanec', 'Dokonči celkem 25 směn.', shifts, 25, plain),
  milestone(G[0], 'shifts100', 'bricks', 'Sto směn', 'Dokonči celkem 100 směn.', shifts, 100, plain),
  milestone(G[0], 'perfect5', 'star', 'Pětkrát dokonale', 'Dokonči 5 směn s alespoň 95 % bodů.', perfect, 5, plain),
  milestone(G[0], 'time1', 'hourglass', 'Hodina ve službě', 'Strav celkem 1 hodinu herního času ve službě.', seconds, HOUR, hours),
  milestone(G[0], 'time10', 'stopwatch', 'Deset hodin ve službě', 'Strav celkem 10 hodin herního času ve službě.', seconds, 10 * HOUR, hours),
  milestone(G[0], 'time50', 'dial', 'Padesát hodin ve službě', 'Strav celkem 50 hodin herního času ve službě.', seconds, 50 * HOUR, hours),

  // Stanice a směny.
  {
    id: 'first',
    group: G[1],
    icon: 'train',
    name: 'První směna',
    desc: 'Dokonči jakoukoli směnu.',
    test: (c) => c.completed
  },
  station(G[1], 'lipova', 'tree', 'Lipová zvládnuta', 'v Lipové'),
  station(G[1], 'zahradky', 'sprout', 'Zahrádky zvládnuty', 'v Zahrádkách'),
  station(G[1], 'ledce', 'loop', 'Ledce zvládnuty', 'v Ledcích'),
  station(G[1], 'stredov', 'town', 'Středov zvládnut', 've Středově'),
  station(G[1], 'brodec', 'ford', 'Brodec zvládnut', 'v Brodci'),
  station(G[1], 'sedlec', 'tower', 'Sedlec zvládnut', 'v Sedlci'),
  station(G[1], 'uzlov', 'shuffle', 'Uzlov zvládnut', 'v Uzlově'),
  station(G[1], 'rozcesti', 'signpost', 'Rozcestí zvládnuto', 'na Rozcestí'),
  station(G[1], 'kutna-hora', 'church', 'Kutná Hora zvládnuta', 'v Kutné Hoře hl. n.'),
  station(G[1], 'krizov', 'cross', 'Křížov zvládnut', 'v Křížově'),
  allOf(G[1], 'tierEasy', 'diff1', 'Lokálky zvládnuty', 'Zvládni všechny stanice lehké obtížnosti.', TIERS[0]),
  allOf(G[1], 'tierMedium', 'diff2', 'Hlavní tratě zvládnuty', 'Zvládni všechny stanice střední obtížnosti.', TIERS[1]),
  allOf(G[1], 'tierHard', 'diff3', 'Uzly zvládnuty', 'Zvládni všechny stanice těžké obtížnosti.', TIERS[2]),
  allOf(G[1], 'tierExpert', 'diff4', 'Expert zvládnut', 'Zvládni obě stanice obtížnosti Expert.', TIERS[3]),
  {
    id: 'network',
    group: G[1],
    icon: 'map',
    name: 'Dispečer sítě',
    desc: 'Zvládni alespoň jednu stanici z každé obtížnosti.',
    test: (c, has) => TIERS.every((tier) => tier.some(has)),
    progress: (t, has) => {
      const value = TIERS.filter((tier) => tier.some(has)).length;

      return { value: value, max: TIERS.length, text: plain(value, TIERS.length) };
    }
  },
  allOf(G[1], 'master', 'crown', 'Mistr dispečer', 'Zvládni všech ' + ALL_STATIONS.length + ' stanic.', ALL_STATIONS),
  {
    id: 'clean',
    group: G[1],
    icon: 'sparkle',
    name: 'Čistý štít',
    desc: 'Dokonči směnu bez jediné pokuty podle D1 (alespoň 5 vlaků).',
    test: (c) => c.completed && c.penalty === 0 && c.handled >= 5
  },
  {
    id: 'punctual',
    group: G[1],
    icon: 'checkClock',
    name: 'Podle jízdního řádu',
    desc: 'Dokonči směnu bez vlaku se zpožděním přes minutu.',
    test: (c) => c.completed && c.maxDelay <= 60 && c.handled >= 5
  },
  {
    id: 'perfect',
    group: G[1],
    icon: 'bullseye',
    name: 'Dokonalá směna',
    desc: 'Dokonči směnu s alespoň 95 % bodů.',
    test: (c) => c.completed && c.percent >= PERFECT_PERCENT
  },

  // Počasí a denní doba.
  {
    id: 'night',
    group: G[2],
    icon: 'moon',
    name: 'Noční směnář',
    desc: 'Dokonči noční směnu s alespoň 50 % bodů.',
    test: (c) => c.completed && c.daypart === 'night' && c.percent >= 0.5
  },
  {
    id: 'nightPerfect',
    group: G[2],
    icon: 'owl',
    name: 'Bdělá noční hlídka',
    desc: 'Dokonči noční směnu s alespoň 90 % bodů.',
    test: (c) => c.completed && c.daypart === 'night' && c.percent >= 0.9
  },
  {
    id: 'rush',
    group: G[2],
    icon: 'alarm',
    name: 'Ve špičce',
    desc: 'Dokonči ranní nebo odpolední špičku s alespoň 50 % bodů.',
    test: (c) => c.completed && RUSH_PARTS.includes(c.daypart) && c.percent >= 0.5
  },
  {
    id: 'rainShift',
    group: G[2],
    icon: 'rain',
    name: 'Pod deštníkem',
    desc: 'Dokonči směnu, během které pršelo, s alespoň 50 % bodů.',
    test: (c) => c.completed && c.weathers.includes('rain') && c.percent >= 0.5
  },
  {
    id: 'snowShift',
    group: G[2],
    icon: 'snow',
    name: 'Sněžná kalamita',
    desc: 'Dokonči směnu, během které sněžilo, s alespoň 50 % bodů.',
    test: (c) => c.completed && c.weathers.includes('snow') && c.percent >= 0.5
  },
  {
    id: 'fogShift',
    group: G[2],
    icon: 'fog',
    name: 'Ve vatě',
    desc: 'Dokonči směnu, během které byla mlha, s alespoň 50 % bodů.',
    test: (c) => c.completed && c.weathers.includes('fog') && c.percent >= 0.5
  },
  {
    id: 'allWeather',
    group: G[2],
    icon: 'rainbow',
    name: 'Veškeré počasí',
    desc: 'Zažij v jedné hře jasno, déšť, sníh i mlhu (zvol náhodné počasí).',
    test: (c) => ALL_WEATHER.every((w) => c.weathers.includes(w))
  },

  // Vlaky a silnice.
  {
    id: 'crossing',
    group: G[3],
    icon: 'crossing',
    name: 'Přes přejezd',
    desc: 'Odbav první vlak přes přejezd.',
    test: (c) => c.crossed >= 1
  },
  {
    id: 'roads',
    group: G[3],
    icon: 'car',
    name: 'Plynulá silnice',
    desc: 'Dokonči směnu na stanici s přejezdem se zbytečným čekáním aut do 2 auto-minut.',
    test: (c) => c.completed && c.hasCrossings && c.roadWait <= 120
  },
  {
    id: 'roadsFriendly',
    group: G[3],
    icon: 'thumb',
    name: 'Auta děkují',
    desc: 'Dokonči směnu na stanici s přejezdem se zbytečným čekáním aut do půl minuty (alespoň 5 vlaků).',
    test: (c) => c.completed && c.hasCrossings && c.roadWait <= 30 && c.handled >= 5
  },
  milestone(G[3], 'crossed100', 'pedestrian', 'Ochránce přejezdů', 'Odbav celkem 100 vlaků přes přejezd.', crossed, 100, plain),
  milestone(G[3], 'crossed500', 'stop', 'Strážce přejezdů', 'Odbav celkem 500 vlaků přes přejezd.', crossed, 500, plain),
  {
    id: 'pendolino',
    group: G[3],
    icon: 'bullet',
    name: 'Pendolino na trati',
    desc: 'Odbav Pendolino SC.',
    test: (c) => count(c.kinds, 'SC') >= 1
  },
  milestone(G[3], 'pendolino10', 'bulletFast', 'Linka Pendolino', 'Odbav celkem 10 Pendolin.', kindTotal('SC'), 10, plain),
  {
    id: 'sukafon',
    group: G[3],
    icon: 'bus',
    name: 'Šukafon',
    desc: 'Odbav šukafon, krátký motorový vůz řady 810.',
    test: (c) => count(c.variants, 'sukafon') >= 1
  },
  {
    id: 'longFreight',
    group: G[3],
    icon: 'freight',
    name: 'Nekonečný nákladnák',
    desc: 'Odbav nákladní vlak se 14 vagony.',
    test: (c) => c.maxFreightCars >= 14
  },
  {
    id: 'freight10',
    group: G[3],
    icon: 'box',
    name: 'Nákladní doprava',
    desc: 'Odbav 10 nákladních vlaků v jedné hře.',
    test: (c) => count(c.kinds, 'Nex') >= 10
  },
  milestone(G[3], 'freight100', 'truck', 'Nákladní magnát', 'Odbav celkem 100 nákladních vlaků.', kindTotal('Nex'), 100, plain),
  {
    id: 'collector',
    group: G[3],
    icon: 'suitcase',
    name: 'Sběratel vlaků',
    desc: 'Odbav během jedné hry vlak každého druhu: Os, Sp, R, Ex, SC i Nex.',
    test: (c) => ALL_KINDS.every((k) => count(c.kinds, k) >= 1)
  },
  {
    id: 'line5',
    group: G[3],
    icon: 'repeat',
    name: 'Dvě tratě',
    desc: 'Odbav 5 vlaků druhé tratě přes křížení (Křížov).',
    test: (c) => c.lineHandled >= 5
  },
  milestone(G[3], 'line50', 'rails', 'Pán křižovatky', 'Odbav celkem 50 vlaků druhé tratě.', lineTotal, 50, plain),

  // Nekonečný provoz.
  {
    id: 'fifty',
    group: G[4],
    icon: 'flag',
    name: 'Půlstovka',
    desc: 'Odbav 50 vlaků v nekonečném provozu.',
    test: (c) => c.mode === 'endless' && c.handled >= 50
  },
  {
    id: 'hundred',
    group: G[4],
    icon: 'ribbon',
    name: 'Stovka',
    desc: 'Odbav 100 vlaků v nekonečném provozu.',
    test: (c) => c.mode === 'endless' && c.handled >= 100
  },
  {
    id: 'cleanMarathon',
    group: G[4],
    icon: 'shield',
    name: 'Čistý maraton',
    desc: 'Odbav 20 vlaků v nekonečném provozu bez jediné pokuty podle D1.',
    test: (c) => c.mode === 'endless' && c.handled >= 20 && c.penalty === 0
  },
  {
    id: 'marathon',
    group: G[4],
    icon: 'infinity',
    name: 'Maraton',
    desc: 'Vydrž 2 hodiny herního času v nekonečném provozu.',
    test: (c) => c.mode === 'endless' && c.elapsed >= 7200
  },
  {
    id: 'marathon4',
    group: G[4],
    icon: 'clock',
    name: 'Dlouhá směna',
    desc: 'Vydrž 4 hodiny herního času v nekonečném provozu.',
    test: (c) => c.mode === 'endless' && c.elapsed >= 14400
  }
];

// SVG ikona úspěchu v dané velikosti, zlatá (odemknutý) nebo šedá (zamčený). Zamčená ikona má v rohu
// malý zámek.
export function achievementIcon(a, size, unlocked) {
  if (unlocked) {
    return '<span style="color:' + ICON_UNLOCKED + ';display:inline-flex">' + icon(a.icon, size) + '</span>';
  }

  return '<span style="position:relative;display:inline-flex;color:' + ICON_LOCKED + '">' +
    '<span style="opacity:0.55;display:inline-flex">' + icon(a.icon, size) + '</span>' +
    '<span style="position:absolute;right:-5px;bottom:-4px;display:inline-flex;color:#c5ccd6">' + icon('lock', Math.round(size * 0.42)) + '</span></span>';
}

function showToast(achievement) {
  const box = document.getElementById('toasts');

  if (!box) {
    return;
  }

  const toast = document.createElement('div');

  toast.className = 'toast';
  toast.innerHTML = achievementIcon(achievement, 22, true) + ' <strong>' + achievement.name + '</strong><small>' + achievement.desc + '</small>';
  box.appendChild(toast);
  setTimeout(() => toast.remove(), 6000);
}

// Dlaždice úspěchu: ikona, název a popis; zamčený je šedý se zámkem. Je-li u úspěchu postup, pod
// popisem je ukazatel a hodnota (splněný má plný zelený).
function tileHtml(a, unlocked, progress) {
  let bar = '';

  if (progress) {
    const share = unlocked ? 100 : Math.min(100, Math.round(progress.value / progress.max * 100));
    const color = unlocked ? '#3ddc84' : '#4aa3ff';
    const label = unlocked ? 'splněno' : progress.text;

    bar = '<span style="display:block;width:100%;height:6px;margin-top:8px;border-radius:3px;overflow:hidden;background:rgba(255,255,255,0.15)">' +
      '<span style="display:block;height:100%;width:' + share + '%;background:' + color + '"></span></span>' +
      '<small style="margin-top:3px">' + label + '</small>';
  }

  return '<div class="tile achTile' + (unlocked ? '' : ' locked') + '" style="cursor:default' + (unlocked ? '' : ';opacity:0.8') + '">' +
    '<span class="tileIcon">' + achievementIcon(a, 40, unlocked) + '</span>' +
    '<strong>' + a.name + '</strong><small>' + a.desc + '</small>' + bar + '</div>';
}

// Úspěchy a rekordy; ukládají se v prohlížeči (localStorage), včetně celkových počtů napříč hrami.
export class Achievements {
  constructor() {
    this.data = this.load();
    this.onUnlock = null;
    this.committed = null;
  }

  load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      const totals = Object.assign(emptyTotals(), parsed.totals);

      totals.kinds = Object.assign({}, parsed.totals && parsed.totals.kinds);

      return { unlocked: parsed.unlocked || {}, best: parsed.best || {}, totals: totals };
    } catch (error) {
      return { unlocked: {}, best: {}, totals: emptyTotals() };
    }
  }

  save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
    } catch (error) {
      // Úložiště nemusí být dostupné, hra funguje i bez ukládání.
    }
  }

  isUnlocked(id) {
    return Boolean(this.data.unlocked[id]);
  }

  // Začátek nové hry: statistiky hry se počítají znovu od nuly.
  beginSession() {
    this.committed = { handled: 0, elapsed: 0, crossed: 0, line: 0, kinds: {} };
  }

  // Přičte do celkových počtů přírůstek statistik hry od poslední synchronizace (ctx = kontext hodnocení).
  sync(ctx) {
    const done = this.committed || (this.committed = { handled: 0, elapsed: 0, crossed: 0, line: 0, kinds: {} });
    const t = this.data.totals;

    t.handled += ctx.handled - done.handled;
    t.seconds += Math.max(0, ctx.elapsed - done.elapsed);
    t.crossed += ctx.crossed - done.crossed;
    t.line += ctx.lineHandled - done.line;

    Object.keys(ctx.kinds).forEach((kind) => {
      t.kinds[kind] = count(t.kinds, kind) + ctx.kinds[kind] - count(done.kinds, kind);
    });

    this.committed = {
      handled: ctx.handled,
      elapsed: Math.max(done.elapsed, ctx.elapsed),
      crossed: ctx.crossed,
      line: ctx.lineHandled,
      kinds: Object.assign({}, ctx.kinds)
    };
    this.save();
  }

  // Konec směny: počítá se dokončená a dokonalá směna.
  finishShift(ctx) {
    this.sync(ctx);

    if (ctx.completed) {
      this.data.totals.shifts += 1;

      if (ctx.percent >= PERFECT_PERCENT) {
        this.data.totals.perfect += 1;
      }

      this.save();
    }
  }

  // Úspěchy se vyhodnocují v pořadí seznamu a odemknutý úspěch platí hned pro další v tomtéž průchodu,
  // takže úspěchy za skupiny stanic stojí v seznamu až za úspěchy jednotlivých stanic.
  evaluate(context) {
    const fresh = [];
    const has = (id) => this.isUnlocked(id);

    context.total = this.data.totals;

    ACHIEVEMENTS.forEach((a) => {
      if (!has(a.id) && a.test(context, has)) {
        this.data.unlocked[a.id] = Date.now();
        fresh.push(a);
        showToast(a);

        if (this.onUnlock) {
          this.onUnlock(a);
        }
      }
    });

    if (fresh.length) {
      this.save();
    }

    return fresh;
  }

  recordBest(key, score) {
    const previous = this.data.best[key];
    const isNew = previous === undefined || score > previous;

    if (isNew) {
      this.data.best[key] = score;
      this.save();
    }

    return { best: isNew ? score : previous, isNew: isNew && previous !== undefined };
  }

  // Seznam úspěchů jako dlaždice rozdělené do skupin (listEl může být jakýkoli prvek).
  renderList(listEl, countEl) {
    const has = (id) => this.isUnlocked(id);
    const done = ACHIEVEMENTS.filter((a) => has(a.id)).length;

    listEl.innerHTML = GROUPS.map((group) => {
      const tiles = ACHIEVEMENTS.filter((a) => a.group === group).map((a) => {
        return tileHtml(a, has(a.id), a.progress ? a.progress(this.data.totals, has) : null);
      }).join('');

      return '<h3 class="groupTitle">' + group + '</h3><div class="tiles small">' + tiles + '</div>';
    }).join('');

    countEl.textContent = done + '/' + ACHIEVEMENTS.length;
  }
}
