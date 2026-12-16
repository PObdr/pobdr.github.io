const STORAGE_KEY = 'zeleznice.v1';

const STATION_PERCENT = 0.6;
const RUSH_PARTS = ['rush-am', 'rush-pm'];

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
    test: (c) => c.completed && c.stationId === 'lipova' && c.percent >= STATION_PERCENT
  },
  {
    id: 'stredov',
    name: 'Středov zvládnut',
    desc: 'Dokonči směnu ve Středově s alespoň 60 % bodů.',
    test: (c) => c.completed && c.stationId === 'stredov' && c.percent >= STATION_PERCENT
  },
  {
    id: 'uzlov',
    name: 'Uzlov zvládnut',
    desc: 'Dokonči směnu v Uzlově s alespoň 60 % bodů.',
    test: (c) => c.completed && c.stationId === 'uzlov' && c.percent >= STATION_PERCENT
  },
  {
    id: 'network',
    name: 'Dispečer sítě',
    desc: 'Zvládni Lipovou, Středov i Uzlov.',
    test: (c, has) => has('lipova') && has('stredov') && has('uzlov')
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
    id: 'night',
    name: 'Noční směnář',
    desc: 'Dokonči noční směnu s alespoň 50 % bodů.',
    test: (c) => c.completed && c.daypart === 'night' && c.percent >= 0.5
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
    id: 'fifty',
    name: 'Půlstovka',
    desc: 'Odbav 50 vlaků v nekonečném provozu.',
    test: (c) => c.mode === 'endless' && c.handled >= 50
  },
  {
    id: 'marathon',
    name: 'Maraton',
    desc: 'Vydrž 2 hodiny herního času v nekonečném provozu.',
    test: (c) => c.mode === 'endless' && c.elapsed >= 7200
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
