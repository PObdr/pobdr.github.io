const STORAGE_KEY = 'zeleznice.v1';

const STATION_PERCENT = 0.6;
const RUSH_PARTS = ['rush-am', 'rush-pm'];
const ALL_KINDS = ['Os', 'Sp', 'R', 'Ex', 'SC', 'Nex'];
const ALL_WEATHER = ['clear', 'rain', 'snow', 'fog'];

// Kontext hodnocení (viz controller.js): stationId, daypart, mode, completed, score, percent, handled,
// crossed, hasCrossings, penalty, maxDelay, roadWait, elapsed, a statistiky smeny: kinds (počet
// odbavených vlaků podle druhu), variants (podle soupravy), maxFreightCars (nejdelší nákladní vlak),
// lineHandled (vlaky druhé tratě) a weathers (počasí, které během hry byla vidět).
function stationMastered(id) {
  return (c) => c.completed && c.stationId === id && c.percent >= STATION_PERCENT;
}

function count(map, key) {
  return (map && map[key]) || 0;
}

export const ACHIEVEMENTS = [
  {
    id: 'first',
    name: 'První směna',
    desc: 'Dokonči jakoukoli směnu.',
    test: (c) => c.completed
  },
  {
    id: 'crossing',
    name: 'Přes přejezd',
    desc: 'Odbav první vlak přes přejezd.',
    test: (c) => c.crossed >= 1
  },
  {
    id: 'lipova',
    name: 'Lipová zvládnuta',
    desc: 'Dokonči směnu v Lipové s alespoň 60 % bodů.',
    test: stationMastered('lipova')
  },
  {
    id: 'stredov',
    name: 'Středov zvládnut',
    desc: 'Dokonči směnu ve Středově s alespoň 60 % bodů.',
    test: stationMastered('stredov')
  },
  {
    id: 'uzlov',
    name: 'Uzlov zvládnut',
    desc: 'Dokonči směnu v Uzlově s alespoň 60 % bodů.',
    test: stationMastered('uzlov')
  },
  {
    id: 'brodec',
    name: 'Brodec zvládnut',
    desc: 'Dokonči směnu v Brodci s alespoň 60 % bodů.',
    test: stationMastered('brodec')
  },
  {
    id: 'kutna-hora',
    name: 'Kutná Hora zvládnuta',
    desc: 'Dokonči směnu v Kutné Hoře hl. n. s alespoň 60 % bodů.',
    test: stationMastered('kutna-hora')
  },
  {
    id: 'krizov',
    name: 'Křížov zvládnut',
    desc: 'Dokonči směnu v Křížově s alespoň 60 % bodů.',
    test: stationMastered('krizov')
  },
  {
    id: 'network',
    name: 'Dispečer sítě',
    desc: 'Zvládni Lipovou, Středov i Uzlov.',
    test: (c, has) => has('lipova') && has('stredov') && has('uzlov')
  },
  {
    id: 'master',
    name: 'Mistr dispečer',
    desc: 'Zvládni všech šest stanic.',
    test: (c, has) => ['lipova', 'stredov', 'uzlov', 'brodec', 'kutna-hora', 'krizov'].every(has)
  },
  {
    id: 'clean',
    name: 'Čistý štít',
    desc: 'Dokonči směnu bez jediné pokuty podle D1 (alespoň 5 vlaků).',
    test: (c) => c.completed && c.penalty === 0 && c.handled >= 5
  },
  {
    id: 'punctual',
    name: 'Podle jízdního řádu',
    desc: 'Dokonči směnu bez vlaku se zpožděním přes minutu.',
    test: (c) => c.completed && c.maxDelay <= 60 && c.handled >= 5
  },
  {
    id: 'roads',
    name: 'Plynulá silnice',
    desc: 'Dokonči směnu na stanici s přejezdem se zbytečným čekáním aut do 2 auto-minut.',
    test: (c) => c.completed && c.hasCrossings && c.roadWait <= 120
  },
  {
    id: 'roadsFriendly',
    name: 'Auta děkují',
    desc: 'Dokonči směnu na stanici s přejezdem se zbytečným čekáním aut do půl minuty (alespoň 5 vlaků).',
    test: (c) => c.completed && c.hasCrossings && c.roadWait <= 30 && c.handled >= 5
  },
  {
    id: 'night',
    name: 'Noční směnář',
    desc: 'Dokonči noční směnu s alespoň 50 % bodů.',
    test: (c) => c.completed && c.daypart === 'night' && c.percent >= 0.5
  },
  {
    id: 'nightPerfect',
    name: 'Bdělý noční hlídka',
    desc: 'Dokonči noční směnu s alespoň 90 % bodů.',
    test: (c) => c.completed && c.daypart === 'night' && c.percent >= 0.9
  },
  {
    id: 'rush',
    name: 'Ve špičce',
    desc: 'Dokonči ranní nebo odpolední špičku s alespoň 50 % bodů.',
    test: (c) => c.completed && RUSH_PARTS.includes(c.daypart) && c.percent >= 0.5
  },
  {
    id: 'perfect',
    name: 'Dokonalá směna',
    desc: 'Dokonči směnu s alespoň 95 % bodů.',
    test: (c) => c.completed && c.percent >= 0.95
  },
  {
    id: 'rainShift',
    name: 'Pod deštníkem',
    desc: 'Dokonči směnu, během které pršelo, s alespoň 50 % bodů.',
    test: (c) => c.completed && c.weathers.includes('rain') && c.percent >= 0.5
  },
  {
    id: 'snowShift',
    name: 'Sněžná kalamita',
    desc: 'Dokonči směnu, během které sněžilo, s alespoň 50 % bodů.',
    test: (c) => c.completed && c.weathers.includes('snow') && c.percent >= 0.5
  },
  {
    id: 'fogShift',
    name: 'Ve vatě',
    desc: 'Dokonči směnu, během které byla mlha, s alespoň 50 % bodů.',
    test: (c) => c.completed && c.weathers.includes('fog') && c.percent >= 0.5
  },
  {
    id: 'allWeather',
    name: 'Veškeré počasí',
    desc: 'Zažij v jedné hře jasno, déšť, sníh i mlhu (zvol náhodné počasí).',
    test: (c) => ALL_WEATHER.every((w) => c.weathers.includes(w))
  },
  {
    id: 'pendolino',
    name: 'Pendolino na trati',
    desc: 'Odbav Pendolino SC.',
    test: (c) => count(c.kinds, 'SC') >= 1
  },
  {
    id: 'sukafon',
    name: 'Šukafon',
    desc: 'Odbav šukafon, krátký motorový vůz řady 810.',
    test: (c) => count(c.variants, 'sukafon') >= 1
  },
  {
    id: 'longFreight',
    name: 'Nekonečný nákladnák',
    desc: 'Odbav nákladní vlak se 14 vagony.',
    test: (c) => c.maxFreightCars >= 14
  },
  {
    id: 'freight10',
    name: 'Nákladní doprava',
    desc: 'Odbav 10 nákladních vlaků.',
    test: (c) => count(c.kinds, 'Nex') >= 10
  },
  {
    id: 'collector',
    name: 'Sběratel vlaků',
    desc: 'Odbav během jedné hry vlak každého druhu: Os, Sp, R, Ex, SC i Nex.',
    test: (c) => ALL_KINDS.every((k) => count(c.kinds, k) >= 1)
  },
  {
    id: 'line5',
    name: 'Dvě tratě',
    desc: 'Odbav 5 vlaků druhé tratě přes křížení (Křížov).',
    test: (c) => c.lineHandled >= 5
  },
  {
    id: 'fifty',
    name: 'Půlstovka',
    desc: 'Odbav 50 vlaků v nekonečném provozu.',
    test: (c) => c.mode === 'endless' && c.handled >= 50
  },
  {
    id: 'hundred',
    name: 'Stovka',
    desc: 'Odbav 100 vlaků v nekonečném provozu.',
    test: (c) => c.mode === 'endless' && c.handled >= 100
  },
  {
    id: 'cleanMarathon',
    name: 'Čistý maraton',
    desc: 'Odbav 20 vlaků v nekonečném provozu bez jediné pokuty podle D1.',
    test: (c) => c.mode === 'endless' && c.handled >= 20 && c.penalty === 0
  },
  {
    id: 'marathon',
    name: 'Maraton',
    desc: 'Vydrž 2 hodiny herního času v nekonečném provozu.',
    test: (c) => c.mode === 'endless' && c.elapsed >= 7200
  },
  {
    id: 'marathon4',
    name: 'Dlouhá směna',
    desc: 'Vydrž 4 hodiny herního času v nekonečném provozu.',
    test: (c) => c.mode === 'endless' && c.elapsed >= 14400
  }
];

function showToast(achievement) {
  const box = document.getElementById('toasts');

  if (!box) {
    return;
  }

  const toast = document.createElement('div');

  toast.className = 'toast';
  toast.innerHTML = '🏆 <strong>' + achievement.name + '</strong><small>' + achievement.desc + '</small>';
  box.appendChild(toast);
  setTimeout(() => toast.remove(), 6000);
}

// Úspěchy a rekordy; ukládají se v prohlížeči (localStorage).
export class Achievements {
  constructor() {
    this.data = this.load();
    this.onUnlock = null;
  }

  load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : {};

      return { unlocked: parsed.unlocked || {}, best: parsed.best || {} };
    } catch (error) {
      return { unlocked: {}, best: {} };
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

  evaluate(context) {
    const fresh = [];
    const has = (id) => this.isUnlocked(id);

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

  renderList(listEl, countEl) {
    const done = ACHIEVEMENTS.filter((a) => this.isUnlocked(a.id)).length;

    listEl.innerHTML = ACHIEVEMENTS.map((a) => {
      const locked = this.isUnlocked(a.id) ? '' : ' class="locked"';
      const icon = this.isUnlocked(a.id) ? '🏆' : '🔒';

      return '<li' + locked + '>' + icon + ' ' + a.name + '<small>' + a.desc + '</small></li>';
    }).join('');

    countEl.textContent = done + '/' + ACHIEVEMENTS.length;
  }
}
