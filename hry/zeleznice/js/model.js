import { GEO, SIG_S } from './config.js';
import { opposite, buildPath, approachPath, sideName } from './geometry.js';
import { parseTime, fmtTime } from './time.js';
import { createVehicle } from './vehicles.js';
import { trainUnit } from './fleet.js';

// Vzdálenost čela zastaveného vozidla od osy koleje (závora je cca 26 px od osy) a odstup mezi vozidly.
const STOP_DISTANCE = 44;
const VEHICLE_GAP = 8;

// Nejkratší doba výstrahy před spuštěním závor (herní sekundy).
const WARNING_TIME = 6;

// Cestu lze postavit předem pro vlak, který se objeví nejpozději za tuto dobu (herní sekundy).
const EARLY_WINDOW = 20 * 60;

// Po této době čekání u uzavřeného přejezdu řidič vypne motor (herní sekundy).
const ENGINE_OFF_AFTER = 40;

// Křížení tratí se uvolní, až konec vlaku přejede jeho střed o tuto vzdálenost.
const DIAMOND_CLEARANCE = 16;

// Zablokované nádraží: stav se kontroluje v tomto odstupu (herní sekundy) a když trvá aspoň po dobu
// GRIDLOCK_AFTER, hra končí. Dokud se něco hýbe nebo hráč může nějakou cestu postavit, k zablokování
// nedojde.
const GRIDLOCK_CHECK = 5;
const GRIDLOCK_AFTER = 20;

// Sníh na silnici: každý jízdní pruh je rozdělen na úsek (buňky) od y = top; pokryv 0 až 1. Za sněžení
// narůstá (SNOW_BUILD za herní sekundu), jinak taje (SNOW_MELT), sypač ho odhrne. Sypač se mezi
// vozidla dostane s pravděpodobností PLOW_CHANCE při každém vjezdu na silnici, nejvýše jeden na silnici.
export const ROAD_SNOW = { top: -20, cell: 20, count: 22 };
const SNOW_BUILD = 1 / 150;
const SNOW_MELT = 1 / 400;
const SNOW_START = 0.9;
const PLOW_CHANCE = 0.05;

const ENTRY_WORDS = { W: 'zleva', E: 'zprava', N: 'ze severu', U: 'ze severu po druhé trati', D: 'z jihu po druhé trati' };
const APPROACH_WORDS = { W: 'západu', E: 'východu', N: 'severu', U: 'severu po druhé trati', D: 'jihu po druhé trati' };

// Vlak ze západu a severu zastaví u východního konce koleje, vlak z východu u západního. Odjíždí-li
// opačným koncem, než přijel (např. ze západu na sever), musí couvat.
function needsReverse(side, to) {
  const arrivedAtEast = side !== 'E';
  const leavesAtEast = to === 'E';

  return arrivedAtEast !== leavesAtEast;
}

function emptyLane() {
  return new Array(ROAD_SNOW.count).fill(0);
}

// Model hry: žádná práce s DOM, pouze stav a pravidla provozu.
export class Game {
  constructor(station) {
    const rowByName = {};

    station.tracks.forEach((t) => {
      rowByName[t.name] = t.row;
    });

    this.st = station;
    this.now = parseTime(station.start);
    this.owner = {};
    this.crossings = {};
    this.roadSnow = {};
    this.vehicles = [];
    this.logs = [];
    this.records = [];
    this.weather = 'clear';

    // Zbytečné čekání aut (rozhoduje o bodech) a čekání celkem, v auto-sekundách.
    this.roadWait = 0;
    this.roadWaitTotal = 0;
    this.finished = false;

    // gameOver je prázdný, nebo důvod předčasného konce hry (gridlock = zablokované nádraží).
    this.gameOver = '';
    this.stuckFor = 0;
    this.lastGridCheck = this.now;
    this.notice = '';
    this.trains = station.trains.map((d) => this.createTrain(d, rowByName));

    station.crossings.forEach((id) => {
      this.crossings[id] = { id: id, state: 'open', p: 0, timer: 8, warn: 0 };
      this.roadSnow[id] = { A: emptyLane(), B: emptyLane() };
    });

    this.log('Směna začíná ve stanici ' + station.name + '.', 'good');
  }

  // Aktuální počasí (z řadče): ovlivňuje jen sníh na silnicích a sypače. Při prvním sněžení je
  // silnice už z větší části posetá sněhem, aby se hra nemusela čekat, až naměte.
  setWeather(weather) {
    if (weather === this.weather) {
      return;
    }

    this.weather = weather;

    if (weather === 'snow') {
      Object.keys(this.roadSnow).forEach((id) => {
        ['A', 'B'].forEach((lane) => {
          const cells = this.roadSnow[id][lane];

          cells.forEach((c, i) => {
            cells[i] = Math.max(c, SNOW_START);
          });
        });
      });
    }
  }

  // Vlak se objeví tak brzy, aby při včas postavené cestě dorazil na plánovanou kolej přesně podle
  // jízdního řádu. Doba jízdy se počítá simulací, včetně omezení 40 km/h přes výhybky.
  // Pole to je cílová strana vlaku (výchozí protilehlá); určuje, zda bude vlak couvat.
  // Vlak druhé tratě (line) nemá kolej, jen průjezd přes křížení; jeho čas je čas průjezdu křížením.
  // Délku, počet vozů, typ soupravy a nejvyšší rychlost dodává fleet.js (podle d.variant a d.cars).
  createTrain(d, rowByName) {
    const unit = trainUnit(d);
    const line = Boolean(d.line);
    const arrT = parseTime(d.time);
    const vmax = Math.min(unit.kmh, GEO.lineKmh) * GEO.speedScale;
    const len = unit.len;
    const planRow = line ? null : rowByName[d.plan];
    const to = d.to || opposite(d.side);
    const throughRun = this.simulateRun(d.side, 'through', planRow, vmax, len);
    let lead = 130 * (GEO.vmax / vmax);

    if (line) {
      lead = Math.abs(GEO.y0 - GEO.lineEdge[d.side]) / vmax;
    } else if (d.stop) {
      lead = this.simulateRun(d.side, 'enter', planRow, vmax, len);
    }

    return {
      no: d.no,
      kind: d.kind,
      variant: unit.variant,
      cars: unit.cars,
      head: unit.head,
      carLen: unit.carLen,
      line: line,
      side: d.side,
      to: to,
      stop: d.stop,
      reverse: d.stop && needsReverse(d.side, to),
      planName: d.plan,
      planRow: planRow,
      arrT: arrT,
      depT: arrT + d.dwell * 60,
      vmax: vmax,
      idealRun: throughRun,
      spawnT: arrT - lead,
      len: len,
      state: 'waiting',
      s: 0,
      v: 0,
      path: null,
      route: null,
      row: null,
      lineIn: false,
      penalty: 0,
      delay: 0
    };
  }

  /* ---------- Rychlosti a doby jízdy ---------- */

  // Zóna snížené rychlosti 40 km/h: od vjezdového návěstidla (nebo od rozjezdu) do konce výhybek.
  // Hlavní kolej a druhá trať (bez koleje) ji nemají.
  slowZone(row, mode, path, len) {
    if (row === 0 || row === null) {
      return null;
    }

    if (mode === 'depart') {
      return { from: 0, to: path.marks.thOut + len };
    }

    return {
      from: SIG_S,
      to: mode === 'through' ? path.marks.thOut + len : path.length
    };
  }

  // Simulace jedné jízdy se stejnou fyzikou jako ve hře; vrací dobu jízdy v herních sekundách.
  // Režim enter se simuluje jen pro zastavující vlaky, které stojí uprostřed nástupiště.
  simulateRun(side, mode, row, vmax, len) {
    const path = buildPath(side, mode, row, len, undefined, true);
    const zone = this.slowZone(row, mode, path, len);
    const stops = mode === 'enter';
    const slowV = GEO.slowKmh * GEO.speedScale;
    const dt = 0.5;
    let s = 0;
    let v = vmax;
    let time = 0;

    while (time < 4000) {
      let cap = vmax;

      if (zone && s < zone.to) {
        cap = s >= zone.from
          ? Math.min(vmax, slowV)
          : Math.min(vmax, Math.sqrt(slowV * slowV + 2 * GEO.accel * (zone.from - s)));
      }

      const allowed = stops ? Math.sqrt(2 * GEO.accel * Math.max(0, path.length - s)) : Infinity;
      const target = Math.min(cap, allowed);

      v = v < target ? Math.min(target, v + GEO.accel * dt) : Math.max(target, v - GEO.accel * 2 * dt);
      s += v * dt;
      time += dt;

      if (stops && path.length - s < 0.3) {
        return time;
      }

      if (!stops && s - len > path.length + 5) {
        return time;
      }
    }

    return time;
  }

  /* ---------- Hlášení ---------- */

  log(msg, cls) {
    this.logs.unshift({ t: this.now, msg: msg, cls: cls || '' });
  }

  trackName(row) {
    const track = this.st.tracks.find((x) => x.row === row);

    return track ? track.name : String(row);
  }

  // Srozumitelný název zámku pro hlášení hráči: křížení, zhlaví, trať před návěstidlem nebo kolej.
  lockName(resource) {
    if (resource === 'X') {
      return 'křížení tratí';
    }

    if (resource.startsWith('Th')) {
      return 'zhlaví ' + sideName(resource.slice(2));
    }

    if (resource.startsWith('Line')) {
      return 'trať ' + sideName(resource.slice(4));
    }

    return 'kolej ' + this.trackName(parseInt(resource.slice(1), 10));
  }

  totalScore() {
    const sum = this.records.reduce((acc, r) => acc + r.pts, 0);

    return Math.round(sum - this.roadWait * 0.02);
  }

  // Nejdřív možný odjezd: zastavující vlak podle jízdního řádu (nejméně 30 s po zastavení),
  // vlak, který má stanicí jen projít, ihned po postavení odjezdové cesty.
  readyTime(t) {
    if (t.stop) {
      return Math.max(t.depT, t.actualArr + 30);
    }

    return t.actualArr;
  }

  /* ---------- Zámky ---------- */

  lock(train, resources) {
    resources.forEach((r) => {
      this.owner[r] = train.no;
    });
  }

  release(resource, train) {
    if (this.owner[resource] === train.no) {
      delete this.owner[resource];
    }
  }

  findBusy(train, resources) {
    return resources.find((r) => this.owner[r] && this.owner[r] !== train.no);
  }

  // Je-li ve stanici druhá trať a cesta vede přes křížení, přidá zámek X (a jeho uvolnění po
  // průjezdu konce vlaku). Zamyká se tak, aby cesta po hlavní koleji a cesta po druhé trati nikdy
  // neprobíhaly přes křížení najednou.
  withDiamond(path, locks, releases) {
    if (!this.st.line || !path.diamond.length || locks.includes('X')) {
      return;
    }

    locks.push('X');
    releases.push({ res: 'X', s: path.diamond[0].s + DIAMOND_CLEARANCE });
  }

  /* ---------- Stavění cest ---------- */

  // Nejbližší vlak z dané strany, kterému lze postavit vjezd: nejdřív už přijíždějící bez cesty,
  // jinak další naplánovaný vlak, který se brzy objeví (cestu lze postavit předem).
  findEntering(side) {
    const approaching = this.trains.find((x) => x.side === side && x.state === 'approach' && !x.route);

    if (approaching) {
      return approaching;
    }

    return this.trains
      .filter((x) => {
        return x.side === side && x.state === 'waiting' && !x.route && x.spawnT - this.now < EARLY_WINDOW;
      })
      .sort((a, b) => a.arrT - b.arrT)[0] || null;
  }

  // Vlaky ze severu a na sever mohou jen na vybrané koleje stanice (station.north.rows).
  northAllows(t, row) {
    const north = this.st.north;

    return !north || (t.side !== 'N' && t.to !== 'N') || north.rows.includes(row);
  }

  checkNorthTrack(t, row) {
    if (this.northAllows(t, row)) {
      return true;
    }

    this.notice = t.no + ' jede ' + (t.side === 'N' ? 'ze severu' : 'na sever') +
      ' a musí použít kolej ' + this.st.north.rows.map((r) => this.trackName(r)).join(', ') + '.';

    return false;
  }

  // Vjezd na obsazenou kolej je zakázán (D1 čl. 353), proto zámek T<kolej>.
  // Projíždějícímu vlaku se postaví celá cesta, je-li volný i odjezd; jinak jen vjezdová cesta
  // a vlak počká na koleji u odjezdového návěstidla na odjezdovou cestu (nebo mu ji lze postavit
  // ještě za jízdy). Zastavující vlak stojí uprostřed nástupiště.
  setEnterRoute(side, row) {
    const t = this.findEntering(side);

    if (!t) {
      this.notice = 'Pro vjezd ' + ENTRY_WORDS[side] + ' není v nejbližších ' + EARLY_WINDOW / 60 + ' minutách naplánován žádný vlak.';
      return false;
    }

    if (!this.checkNorthTrack(t, row)) {
      return false;
    }

    const out = t.to;
    const locks = ['Th' + side, 'T' + row];
    let mode = 'enter';
    let waitsForExit = false;

    if (!t.stop) {
      const exitLocks = ['Th' + out, 'Line' + out];

      if (this.findBusy(t, exitLocks)) {
        waitsForExit = true;
      } else {
        mode = 'through';
        locks.push(...exitLocks);
      }
    }

    const path = buildPath(side, mode, row, t.len, out, t.stop);
    const releases = [{ res: 'Th' + side, s: path.marks.thIn }];

    if (mode === 'through') {
      releases.push({ res: 'T' + row, s: path.marks.trkOut });
      releases.push({ res: 'Th' + out, s: path.marks.thOut });
    }

    this.withDiamond(path, locks, releases);

    const busy = this.findBusy(t, locks);

    if (busy) {
      this.notice = 'Cestu nelze postavit, zamčeno: ' + this.lockName(busy) + ' (' + this.owner[busy] + ').';
      return false;
    }

    // Odbočení z hlavní koleje: od vjezdového návěstidla nejvýše 40 km/h (D1 čl. 125 a 128).
    const slow = this.slowZone(row, mode, path, t.len);

    t.path = path;
    t.row = row;
    t.route = {
      mode: mode,
      row: row,
      path: path,
      exitSide: mode === 'through' ? out : null,
      locks: locks,
      releases: releases,
      slow: slow
    };
    this.lock(t, locks);

    this.notice = '';
    this.log('Postavena cesta' + (t.state === 'waiting' ? ' předem' : '') + ' pro ' + t.no + ' na kolej ' + this.trackName(row) + '.');

    if (waitsForExit) {
      this.log(t.no + ' vjede na kolej ' + this.trackName(row) + '; odjezdovou cestu můžete postavit ještě za jízdy.');
    }

    if (!t.stop) {
      this.checkThroughRules(t, row);
    }

    return true;
  }

  // Cesta vlaku po druhé trati: jen přes křížení s hlavní koleí. Zamkne křížení a trať na
  // protilehlé straně, takže se po jedné trati nemůže potkat dvojice vlaků.
  setLineRoute(side) {
    const t = this.findEntering(side);

    if (!t) {
      this.notice = 'Pro vjezd ' + ENTRY_WORDS[side] + ' není v nejbližších ' + EARLY_WINDOW / 60 + ' minutách naplánován žádný vlak.';
      return false;
    }

    const out = t.to;
    const locks = ['X', 'Line' + out];
    const busy = this.findBusy(t, locks);

    if (busy) {
      this.notice = 'Cestu nelze postavit, zamčeno: ' + this.lockName(busy) + ' (' + this.owner[busy] + ').';
      return false;
    }

    const path = buildPath(side, 'through', null, t.len, out, false);

    t.path = path;
    t.row = null;
    t.route = {
      mode: 'through',
      row: null,
      path: path,
      exitSide: out,
      locks: locks,
      releases: [{ res: 'X', s: path.diamond[0].s + DIAMOND_CLEARANCE }],
      slow: null
    };
    this.lock(t, locks);

    this.notice = '';
    this.log('Postavena cesta' + (t.state === 'waiting' ? ' předem' : '') + ' pro ' + t.no + ' po druhé trati přes křížení.');

    return true;
  }

  // Křižování a předjíždění (D1 čl. 372 odst. 5 a 6).
  checkThroughRules(t, row) {
    if (row !== 0) {
      t.penalty += 30;
      this.log(t.no + ': projíždějící vlak má jet po hlavní koleji (D1 čl. 372), −30 b.', 'bad');
    }

    const endangers = this.trains.some((o) => {
      const track = this.st.tracks.find((x) => x.row === o.row);

      return o !== t && o.state === 'stopped' && track && track.platform && Math.abs(o.row - row) === 1;
    });

    if (endangers) {
      t.penalty += 30;
      this.log(t.no + ' projíždí kolem nástupiště se stojícím vlakem, ohrožení cestujících (D1 čl. 372), −30 b.', 'bad');
    }
  }

  // Vlak na dané koleji, kterému lze postavit odjezd: stojící vlak, nebo projíždějící vlak,
  // který má zatím jen vjezdovou cestu a ještě nezastavil.
  findDepartable(row) {
    const stopped = this.trains.find((x) => x.state === 'stopped' && x.row === row && !x.route);

    if (stopped) {
      return stopped;
    }

    return this.trains.find((x) => {
      const entering = x.state === 'approach' || x.state === 'entering';

      return entering && x.row === row && !x.stop && x.route && x.route.mode === 'enter';
    }) || null;
  }

  setDepartRoute(row) {
    const t = this.findDepartable(row);

    if (!t) {
      this.notice = 'Na koleji ' + this.trackName(row) + ' nestojí vlak čekající na odjezd.';
      return false;
    }

    if (t.state !== 'stopped') {
      return this.extendToThrough(t);
    }

    // Vlak odjíždí na svou cílovou stranu; odjíždí-li opačným koncem koleje, než přijel, couvá.
    const out = t.to;
    const locks = ['Th' + out, 'Line' + out];
    const path = buildPath(t.side, t.reverse ? 'reverse' : 'depart', row, t.len, out, t.stop);
    const releases = [
      { res: 'T' + row, s: path.marks.trkOut },
      { res: 'Th' + out, s: path.marks.thOut }
    ];

    this.withDiamond(path, locks, releases);

    const busy = this.findBusy(t, locks);

    if (busy) {
      this.notice = 'Odjezd nelze, zamčeno: ' + this.lockName(busy) + ' (' + this.owner[busy] + ').';
      return false;
    }

    // Odjezd z jiné než hlavní koleje: do poslední výhybky nejvýše 40 km/h (D1 čl. 126).
    const slow = this.slowZone(row, 'depart', path, t.len);

    t.prev = { path: t.path, s: t.s };
    t.path = path;
    t.s = 0;
    t.readyT = this.readyTime(t);
    t.route = {
      mode: 'depart',
      row: row,
      path: path,
      exitSide: out,
      locks: locks,
      slow: slow,
      releases: releases
    };

    this.lock(t, locks);
    this.notice = '';
    this.log('Postavena odjezdová cesta pro ' + t.no + ' (' + sideName(t.side) + '–' + sideName(out) + ')' +
      (t.reverse ? ', vlak couvá' : '') +
      (t.readyT > this.now ? ', odjede v ' + fmtTime(t.readyT, false) + '.' : '.'));

    return true;
  }

  // Vjezdová cesta projíždějícího vlaku se za jízdy prodlouží na průjezd; vlak nezastaví.
  // Dráha se shoduje až po konec koleje, proto zůstává poloha vlaku s beze změny.
  extendToThrough(t) {
    const out = t.to;
    const route = t.route;
    const exitLocks = ['Th' + out, 'Line' + out];
    const path = buildPath(t.side, 'through', t.row, t.len, out);
    const newReleases = [
      { res: 'T' + t.row, s: path.marks.trkOut },
      { res: 'Th' + out, s: path.marks.thOut }
    ];
    const locks = route.locks.concat(exitLocks.filter((r) => !route.locks.includes(r)));

    this.withDiamond(path, locks, newReleases);

    const busy = this.findBusy(t, locks);

    if (busy) {
      this.notice = 'Odjezd nelze, zamčeno: ' + this.lockName(busy) + ' (' + this.owner[busy] + ').';
      return false;
    }

    const checked = route.slow ? route.slow.checked : false;
    const zone = this.slowZone(t.row, 'through', path, t.len);
    const added = locks.filter((r) => !route.locks.includes(r));

    if (zone && checked) {
      zone.checked = true;
    }

    t.path = path;
    route.mode = 'through';
    route.path = path;
    route.exitSide = out;
    route.locks = locks;
    route.releases.push(...newReleases);
    route.slow = zone;

    if (t.state === 'entering') {
      t.state = 'running';
    }

    this.lock(t, added);
    this.notice = '';
    this.log('Postavena odjezdová cesta pro ' + t.no + ', vlak projede bez zastavení.');

    return true;
  }

  // Zrušit lze cestu vlaku, který se ještě neobjevil, stojícího vlaku a vlaku daleko před návěstidlem.
  canCancel(t) {
    if (!t.route) {
      return false;
    }

    return t.state === 'waiting' || t.state === 'stopped' || (t.state === 'approach' && t.s < SIG_S - 120);
  }

  cancelRoute(no) {
    const t = this.trains.find((x) => x.no === no);

    if (!t || !this.canCancel(t)) {
      this.notice = 'Cestu už nelze zrušit.';
      return;
    }

    t.route.locks.forEach((r) => this.release(r, t));

    if (t.state === 'waiting') {
      t.path = null;
      t.row = null;
    } else if (t.state === 'approach') {
      t.path = approachPath(t.side);
    } else {
      this.owner['T' + t.row] = t.no;
      t.path = t.prev.path;
      t.s = t.prev.s;
    }

    t.route = null;
    this.log('Zrušena cesta pro ' + t.no + '.');
  }

  /* ---------- Zablokované nádraží ---------- */

  // Dalo by se vlaku, který čeká před návěstidlem, postavit vjezd na některou kolej (nebo na druhé trati
  // přes křížení)? Zkouší se jen zámky, nic se nestává.
  canEnter(t) {
    if (t.line) {
      return !this.findBusy(t, ['X', 'Line' + t.to]);
    }

    return this.st.tracks.some((track) => {
      if (!this.northAllows(t, track.row)) {
        return false;
      }

      const locks = ['Th' + t.side, 'T' + track.row];
      const path = buildPath(t.side, 'enter', track.row, t.len, t.to, t.stop);

      this.withDiamond(path, locks, []);

      return !this.findBusy(t, locks);
    });
  }

  // Dalo by se stojícímu vlaku postavit odjezdová cesta?
  canDepart(t) {
    const locks = ['Th' + t.to, 'Line' + t.to];
    const path = buildPath(t.side, t.reverse ? 'reverse' : 'depart', t.row, t.len, t.to, t.stop);

    this.withDiamond(path, locks, []);

    return !this.findBusy(t, locks);
  }

  // Nádraží je zablokované, když se žádný vlak nepohybuje ani nemá postavenou cestu a zároveň ani jeden
  // čekající vlak (stojící na koleji nebo před návěstidlem) nemůže dostat cestu, protože ji brání zámky
  // ostatních. Hráč už nemá čím pohnout.
  isGridlocked() {
    const live = this.trains.filter((t) => t.state !== 'waiting' && t.state !== 'done');

    if (live.some((t) => t.route || ['entering', 'running', 'departing'].includes(t.state))) {
      return false;
    }

    const waiting = live.filter((t) => t.state === 'stopped' || t.state === 'approach');

    if (!waiting.length) {
      return false;
    }

    return waiting.every((t) => (t.state === 'stopped' ? !this.canDepart(t) : !this.canEnter(t)));
  }

  // Kontrola zablokování v pravidelných odstupech; při trvalém zablokování hra končí.
  checkGridlock() {
    if (this.finished || this.now - this.lastGridCheck < GRIDLOCK_CHECK) {
      return;
    }

    const elapsed = this.now - this.lastGridCheck;

    this.lastGridCheck = this.now;

    if (!this.isGridlocked()) {
      this.stuckFor = 0;

      return;
    }

    if (this.stuckFor === 0) {
      this.log('Nádraží je zablokované: žádný vlak se nemůže pohnout.', 'bad');
    }

    this.stuckFor += elapsed;

    if (this.stuckFor >= GRIDLOCK_AFTER) {
      this.gameOver = 'gridlock';
      this.finished = true;
      this.log('Konec hry: nádraží se zablokovalo.', 'bad');
    }
  }

  /* ---------- Přejezdy a silnice ---------- */

  crossingBusy(id) {
    return this.trains.some((t) => {
      if (!t.route || !t.path || t.state === 'done') {
        return false;
      }

      return t.path.cross.some((c) => c.id === id && t.s - t.len < c.s + 16 && t.s > c.s - 300);
    });
  }

  // Na přejezdu je nějaké vozidlo: čelo už minulo stopčáru před závorou a konec ještě nevyjel za druhou závoru.
  zoneOccupied(id) {
    return this.vehicles.some((v) => {
      if (v.cx !== id) {
        return false;
      }

      const dir = v.lane === 'A' ? 1 : -1;
      const half = v.len / 2;
      const entry = GEO.y0 - dir * STOP_DISTANCE;
      const exit = GEO.y0 + dir * STOP_DISTANCE;
      const front = v.y + dir * half;
      const rear = v.y - dir * half;

      return (front - entry) * dir > 0.5 && (rear - exit) * dir < 0;
    });
  }

  // Zavírání: nejdřív výstraha (blikání, závory nahoře), závory se spustí až po vyjetí vozidel.
  toggleCrossing(id) {
    const c = this.crossings[id];

    if (c.state === 'open' || c.state === 'opening') {
      c.state = 'warning';
      c.warn = 0;
      return;
    }

    if (this.crossingBusy(id)) {
      this.notice = 'Přejezd ' + sideName(id) + ' nelze otevřít, blíží se nebo projíždí vlak.';
      return;
    }

    c.state = 'opening';
  }

  stepCrossing(c, dt) {
    if (c.state === 'warning') {
      c.p = Math.max(0, c.p - dt / 4);
      c.warn += dt;

      if (c.warn >= WARNING_TIME && !this.zoneOccupied(c.id)) {
        c.state = 'closing';
      }
    } else if (c.state === 'closing') {
      c.p = Math.min(1, c.p + dt / 6);

      if (c.p >= 1) {
        c.state = 'closed';
      }
    } else if (c.state === 'opening') {
      c.p = Math.max(0, c.p - dt / 4);

      if (c.p <= 0) {
        c.state = 'open';
      }
    }

    c.timer -= dt;

    if (c.timer <= 0) {
      c.timer = 14 + Math.random() * 16;
      this.spawnVehicles(c.id);
    }
  }

  hasPlow(crossingId) {
    return this.vehicles.some((v) => v.cx === crossingId && v.type === 'plow');
  }

  // Na každé straně silnice se objeví jedno vozidlo, je-li u okraje volné místo. Za sněžení to
  // občas bude sypač (nejvýše jeden na silnici).
  spawnVehicles(crossingId) {
    [['A', -40], ['B', 460]].forEach(([lane, y]) => {
      const occupied = this.vehicles.some((o) => {
        return o.cx === crossingId && o.lane === lane && Math.abs(o.y - y) < 60;
      });

      if (!occupied) {
        const plow = this.weather === 'snow' && !this.hasPlow(crossingId) && Math.random() < PLOW_CHANCE;

        this.vehicles.push(createVehicle(crossingId, lane, y, plow ? 'plow' : undefined));
      }
    });
  }

  // Sníh na silnicích: za sněžení přibývá, jinak taje.
  stepRoadSnow(dt) {
    const snowing = this.weather === 'snow';

    Object.keys(this.roadSnow).forEach((id) => {
      ['A', 'B'].forEach((lane) => {
        const cells = this.roadSnow[id][lane];

        for (let i = 0; i < cells.length; i++) {
          cells[i] = snowing ? Math.min(1, cells[i] + dt * SNOW_BUILD) : Math.max(0, cells[i] - dt * SNOW_MELT);
        }
      });
    });
  }

  // Sypač odhrne sníh ve svém jízdním pruhu od zadní hrany po radlici před sebou.
  plowRoad(v) {
    const lanes = this.roadSnow[v.cx];
    const dir = v.lane === 'A' ? 1 : -1;
    const a = v.y - dir * v.len / 2;
    const b = v.y + dir * (v.len / 2 + 4);
    const from = Math.min(a, b);
    const to = Math.max(a, b);

    if (!lanes) {
      return;
    }

    lanes[v.lane].forEach((c, i) => {
      const center = ROAD_SNOW.top + (i + 0.5) * ROAD_SNOW.cell;

      if (center >= from && center <= to) {
        lanes[v.lane][i] = 0;
      }
    });
  }

  // Čekání auta se počítá vždy do celku, ale do bodů jen tehdy, je-li zbytečné. Auta čekat musí, když
  // přes přejezd jede nebo se blíží vlak s postavenou cestou, a po dobu otevírání závor.
  countRoadWait(v, dt) {
    this.roadWaitTotal += dt;

    if (this.crossings[v.cx].state === 'opening' || this.crossingBusy(v.cx)) {
      return;
    }

    this.roadWait += dt;
  }

  // Vozidlo s vypnutým motorem nastartuje až po otevření závor, s malým zpožděním.
  stepStoppedEngine(v, crossing, dt) {
    if (crossing.state === 'open') {
      v.startDelay -= dt;

      if (v.startDelay <= 0) {
        v.engineOff = false;
        v.waited = 0;
      }
    }
  }

  stepVehicles(dt) {
    this.vehicles.forEach((v) => {
      const crossing = this.crossings[v.cx];
      const dir = v.lane === 'A' ? 1 : -1;
      const half = v.len / 2;
      const onRoad = v.y > -10 && v.y < 430;

      if (v.engineOff) {
        this.stepStoppedEngine(v, crossing, dt);

        if (onRoad) {
          this.countRoadWait(v, dt);
        }

        return;
      }

      const stopFront = GEO.y0 - dir * STOP_DISTANCE;
      let ny = v.y + dir * v.speed * dt;

      // Před výstrahou a uzavřeným přejezdem zastaví čelo vozidla před závorou;
      // vozidla, která už stopčáru minula, přejezd opustí.
      if (crossing.state !== 'open') {
        const frontNow = v.y + dir * half;
        const frontNext = ny + dir * half;

        if ((stopFront - frontNow) * dir >= -0.01 && (stopFront - frontNext) * dir < 0) {
          ny = stopFront - dir * half;
        }
      }

      // Vozidla nepředjíždějí, drží odstup za tím, které jede před nimi.
      this.vehicles.forEach((o) => {
        if (o !== v && o.cx === v.cx && o.lane === v.lane && (o.y - v.y) * dir > 0) {
          const limit = o.y - dir * (o.len / 2 + half + VEHICLE_GAP);

          if ((ny - limit) * dir > 0) {
            ny = limit;
          }
        }
      });

      if ((ny - v.y) * dir < 0) {
        ny = v.y;
      }

      const moved = Math.abs(ny - v.y);
      const waiting = moved < 0.01;

      // Brzdová světla svítí, když vozidlo jede pomaleji, než by chtělo.
      v.braking = moved < v.speed * dt * 0.9;
      v.waited = waiting ? v.waited + dt : 0;
      v.y = ny;

      if (v.type === 'plow') {
        this.plowRoad(v);
      }

      if (waiting && onRoad) {
        this.countRoadWait(v, dt);
      }

      if (v.waited > ENGINE_OFF_AFTER && crossing.state !== 'open') {
        v.engineOff = true;
        v.braking = false;
        v.startDelay = 1.5 + Math.random() * 3;
      }
    });

    this.vehicles = this.vehicles.filter((v) => v.y > -60 && v.y < 480);
  }

  /* ---------- Vlaky ---------- */

  // Vlak s cestou postavenou předem se objeví rovnou na této cestě.
  spawnTrains() {
    this.trains.forEach((t) => {
      if (t.state !== 'waiting' || this.now < t.spawnT || this.owner['Line' + t.side]) {
        return;
      }

      t.state = 'approach';
      t.s = 0;
      t.v = t.vmax;
      t.path = t.route ? t.route.path : approachPath(t.side);
      t.lineIn = true;
      this.owner['Line' + t.side] = t.no;
      this.log(t.no + ' se blíží od ' + APPROACH_WORDS[t.side] + '.');
    });
  }

  recordTrain(t, delay) {
    const over = Math.max(0, delay - 30);
    const pts = Math.max(20, 100 - Math.round(over / 6)) - t.penalty;

    t.delay = delay;
    this.records.push({ no: t.no, delay: delay, pts: pts });
    this.log(t.no + ': zpoždění ' + Math.round(delay / 6) / 10 + ' min, ' + pts + ' b.', delay > 90 ? 'bad' : 'good');
  }

  releaseAll(t) {
    if (t.route) {
      t.route.locks.forEach((r) => this.release(r, t));
    }
  }

  // Hlášení „vlak vjel celý“ (D1 čl. 307).
  arrive(t) {
    const track = this.st.tracks.find((x) => x.row === t.row);
    const late = this.now - t.arrT;

    this.releaseAll(t);
    this.owner['T' + t.row] = t.no;
    t.route = null;
    t.state = 'stopped';
    t.actualArr = this.now;

    if (!t.stop) {
      this.log('Vlak ' + t.no + ' vjel celý na kolej ' + track.name + ' a čeká na odjezdovou cestu.');
    } else if (!track.platform) {
      t.penalty += 40;
      this.log('Vlak ' + t.no + ' vjel celý na kolej ' + track.name + ' bez nástupiště (−40 b.).', 'bad');
    } else if (late > 30) {
      this.log('Vlak ' + t.no + ' vjel celý na kolej ' + track.name + ' se zpožděním ' + Math.round(late / 6) / 10 + ' min.', 'bad');
    } else {
      this.log('Vlak ' + t.no + ' vjel celý na kolej ' + track.name + ' načas.', 'good');
    }
  }

  // Nejvyšší dovolená rychlost: rychlost vlaku, v zóně odbočení 40 km/h; před zónou plynulé zpomalení.
  speedCap(t) {
    const zone = t.route && t.route.slow;

    if (!zone || t.s >= zone.to) {
      return t.vmax;
    }

    const slow = GEO.slowKmh * GEO.speedScale;

    if (t.s >= zone.from) {
      return Math.min(t.vmax, slow);
    }

    return Math.min(t.vmax, Math.sqrt(slow * slow + 2 * GEO.accel * (zone.from - t.s)));
  }

  // Vjezd do zóny odbočení vyšší rychlostí než 40 km/h (D1 čl. 125).
  checkSpeeding(t) {
    const zone = t.route && t.route.slow;
    const limit = GEO.slowKmh * GEO.speedScale;

    if (!zone || zone.checked || t.s < zone.from) {
      return;
    }

    zone.checked = true;

    if (t.v > limit * 1.15) {
      t.penalty += 20;
      this.log(t.no + ' vjel do výhybek rychlostí ' + Math.round(t.v / GEO.speedScale) + ' km/h, limit ' + GEO.slowKmh + ' km/h (D1 čl. 125), −20 b.', 'bad');
    }
  }

  stepTrain(t, dt) {
    if (t.state === 'waiting' || t.state === 'done') {
      return;
    }

    if (t.state === 'stopped') {
      t.v = 0;

      if (t.route && this.now >= t.readyT) {
        t.state = 'departing';
        this.recordTrain(t, Math.max(0, this.now - t.depT));
      }

      return;
    }

    let limit = Infinity;

    if (t.state === 'approach' && !t.route) {
      limit = SIG_S - 10;
    } else if (t.route && t.route.mode === 'enter') {
      limit = t.path.length;
    }

    t.path.cross.forEach((c) => {
      const crossing = this.crossings[c.id];

      if (crossing && crossing.state !== 'closed' && t.s < c.s - 34.5) {
        limit = Math.min(limit, c.s - 35);
      }
    });

    const dist = limit - t.s;
    const allowed = Math.sqrt(2 * GEO.accel * Math.max(0, dist));
    const target = Math.min(this.speedCap(t), allowed);

    if (t.v < target) {
      t.v = Math.min(target, t.v + GEO.accel * dt);
    } else {
      t.v = Math.max(target, t.v - GEO.accel * 2 * dt);
    }

    t.s += t.v * dt;
    this.checkSpeeding(t);

    if (limit !== Infinity && limit - t.s < 0.3) {
      t.s = limit;
      t.v = 0;
    }

    if (t.lineIn && t.s - t.len > SIG_S + 20) {
      t.lineIn = false;
      this.release('Line' + t.side, t);
    }

    if (t.state === 'approach' && t.route && t.s > SIG_S + 2) {
      t.state = t.route.mode === 'enter' ? 'entering' : 'running';
    }

    if (t.route) {
      t.route.releases.forEach((r) => {
        if (!r.done && t.s - t.len > r.s) {
          r.done = true;
          this.release(r.res, t);

          // Hlášení „vlak odjel celý“ (D1 čl. 308).
          if (r.res === 'Th' + t.route.exitSide) {
            this.log('Vlak ' + t.no + ' odjel celý.');
          }
        }
      });
    }

    if (t.state === 'entering' && t.s >= t.path.length - 0.3) {
      this.arrive(t);
      return;
    }

    if ((t.state === 'running' || t.state === 'departing') && t.s - t.len > t.path.length + 5) {
      this.finishTrain(t);
    }
  }

  finishTrain(t) {
    if (t.route.mode === 'through') {
      this.recordTrain(t, Math.max(0, this.now - t.spawnT - t.idealRun));
    }

    this.releaseAll(t);
    t.route = null;
    t.state = 'done';
  }

  tick(dt) {
    this.now += dt;
    this.spawnTrains();

    Object.keys(this.crossings).forEach((id) => this.stepCrossing(this.crossings[id], dt));

    this.stepRoadSnow(dt);
    this.stepVehicles(dt);
    this.trains.forEach((t) => this.stepTrain(t, dt));
    this.checkGridlock();

    if (!this.finished && this.trains.every((t) => t.state === 'done')) {
      this.finished = true;
    }
  }
}
