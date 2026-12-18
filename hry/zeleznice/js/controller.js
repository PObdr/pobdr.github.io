import { GEO } from './config.js';
import { posAt, isLineSide } from './geometry.js';
import { STATIONS } from './stations.js';
import { Game } from './model.js';
import { EndlessGame } from './session.js';
import { buildSession } from './schedule.js';
import { View } from './view.js';
import { Menu } from './menu.js';
import { mountSoundPanel } from './sound-panel.js';
import { setupMobile, isTouch } from './mobile.js';
import { CountdownLayer } from './countdown.js';
import { DaylightLayer } from './daylight.js';
import {
  WeatherLayer,
  WEATHERS,
  pickWeather,
  weatherLabel,
  weatherName,
  nextWeather,
  weatherSpan
} from './weather.js';
import { StationClock } from './clock.js';
import { DAYPARTS, phaseOf } from './daytime.js';
import { Achievements, achievementIcon } from './achievements.js';
import { Tutorial, TUTORIAL_STATION } from './tutorial.js';
import { calmRoad } from './traffic.js';
import { parseTime } from './time.js';
import { SoundEngine, SOUND_GROUPS } from './audio.js';

const CHECK_EVERY_MS = 3000;

// Houkačka Pozor před nezavřeným přejezdem se opakuje po této době (reálné milisekundy).
const HORN_EVERY_MS = 5000;

// Přejezdový zvonek zvoní jen během výstrahy a spouštění závor; po jejich sklopení ztichí.
const BELL_STATES = ['warning', 'closing'];

// Nejvyšší vzdálenost (v jednotkách schématu), z níž klik trefuje vlak; prst je nepřesnější než myš.
const TRAIN_PICK_MOUSE = 18;
const TRAIN_PICK_TOUCH = 34;

// Ovládací prvky hry; při pauze jsou zablokované, jen rychlost hry zůstává ovladatelná.
const CONTROL_SELECTOR = '[data-sig],[data-row],[data-dep],[data-cross],[data-sidebtn],' +
  '[data-trackbtn],[data-depbtn],[data-crossbtn],[data-cancel]';
const SPEED_SELECTOR = '[data-speed]';
const PAUSE_NOTICE = 'Hra je pozastavena, ovládání je zablokované.';

// Nápis tlačítka u proměnlivého počasí: neprozrazuje, jaké počasí právě je.
const RANDOM_WEATHER_LABEL = 'Počasí';

function byId(id) {
  return document.getElementById(id);
}

// Souřadnice ve schématu (–40 až 1200) přepočte na střádání zvuku vlevo a vpravo.
function panOf(x) {
  return Math.max(-0.8, Math.min(0.8, (x - 580) / 620));
}

// Řadič: propojuje vstupy uživatele, model a pohled a řídí herní smyčku.
export class Controller {
  constructor() {
    this.view = new View();
    this.achievements = new Achievements();
    this.sound = new SoundEngine();
    this.menu = null;
    this.countdown = null;
    this.daylight = null;
    this.weatherLayer = null;
    this.clock = null;
    this.tutorial = null;
    this.game = null;
    this.session = null;
    this.crossed = new Set();
    this.ui = { selectedSide: null, speed: 1, weatherOn: true };
    this.resumeSpeed = 1;
    this.autoPaused = false;
    this.pauseShown = false;
    this.lastTs = 0;
    this.lastCheck = 0;
    this.phaseKey = '';
    this.lastLogCount = 0;
    this.trainStates = {};
    this.hornAt = {};
    this.whistled = new Set();

    this.achievements.onUnlock = () => this.sound.chime();
  }

  init() {
    this.menu = new Menu({
      stations: STATIONS,
      dayparts: DAYPARTS,
      weathers: WEATHERS,
      onStart: (options) => this.start(options)
    });
    this.menu.mount();
    this.fillSoundOptions();
    this.achievements.renderList(byId('achList'), byId('achCount'));

    setupMobile({
      onPortrait: () => this.autoPause(),
      onLandscape: () => this.autoResume()
    });

    byId('tutorialBtn').addEventListener('click', () => {
      this.start({ station: TUTORIAL_STATION, daypart: 'default', mode: 'shift', weather: 'clear', tutorial: true });
    });

    byId('againBtn').addEventListener('click', () => {
      this.view.hideResults();
      this.achievements.renderList(byId('achList'), byId('achCount'));
      this.menu.reset();
      this.view.showMenu(true);
    });

    byId('endBtn').addEventListener('click', () => this.finish());
    byId('quitBtn').addEventListener('click', () => this.finish());
    byId('resumeBtn').addEventListener('click', () => this.setSpeed(this.resumeSpeed));

    byId('weatherBtn').addEventListener('click', () => {
      this.ui.weatherOn = !this.ui.weatherOn;
    });

    document.addEventListener('click', (event) => this.onClick(event));
    document.addEventListener('keydown', (event) => this.onKey(event));
    requestAnimationFrame((ts) => this.frame(ts));
  }

  // Mobil otočen na výšku: běžící hra se zastaví a po otočení na šířku se sáma rozběhne. Hra zastavená
  // hráčem se sáma nerozběhne.
  autoPause() {
    if (this.game && this.session && !this.session.ended && this.ui.speed !== 0) {
      this.autoPaused = true;
      this.setSpeed(0);
    }
  }

  autoResume() {
    if (this.autoPaused && this.game && !this.session.ended && this.ui.speed === 0) {
      this.setSpeed(this.resumeSpeed);
    }

    this.autoPaused = false;
  }

  // Nastavení zvuku: dlaždice skupin v menu (sound-panel.js), hlasitost a vypínač v záhlaví.
  fillSoundOptions() {
    const volume = byId('volume');

    mountSoundPanel(byId('soundOptions'), this.sound, SOUND_GROUPS);

    volume.value = Math.round(this.sound.settings.volume * 100);
    volume.addEventListener('input', () => this.sound.setVolume(volume.value / 100));

    byId('soundBtn').addEventListener('click', () => {
      this.sound.setOn(!this.sound.settings.on);
      this.updateSoundButton();
    });

    this.updateSoundButton();
  }

  updateSoundButton() {
    const on = this.sound.settings.on;
    const button = byId('soundBtn');

    button.textContent = on ? '🔊' : '🔇';
    button.classList.toggle('active', on);
    button.title = on ? 'Zvuk zapnutý' : 'Zvuk vypnutý';
  }

  start(options) {
    const station = options.station || STATIONS.find((s) => s.id === options.stationId);
    const built = buildSession(station, options);
    const endless = options.mode === 'endless' && built.generator;

    this.game = endless
      ? new EndlessGame(built.station, built.generator, built.until)
      : new Game(built.station);

    calmRoad(this.game);

    // Zvolené náhodné počasí se během hry mění (weatherMode); ostatní volby zůstávají celý čas stejné.
    // Statistiky směny (kinds, variants, maxFreightCars, lineHandled, seen) plní trackStats.
    const weatherMode = options.weather === 'random';

    this.session = {
      stationId: station.id,
      daypart: options.daypart,
      mode: options.mode,
      weather: pickWeather(options.weather),
      weatherMode: weatherMode,
      weatherUntil: weatherMode ? this.game.now + weatherSpan() : Infinity,
      tutorial: Boolean(options.tutorial),
      key: station.id + ':' + options.daypart + ':' + options.mode,
      startSec: parseTime(built.station.start),
      ended: false,
      kinds: {},
      variants: {},
      maxFreightCars: 0,
      lineHandled: 0,
      seen: new Set(),
      recordIndex: 0
    };

    this.achievements.beginSession();
    this.tutorial = options.tutorial ? new Tutorial() : null;
    this.crossed = new Set();
    this.ui.selectedSide = null;
    this.ui.speed = 1;
    this.ui.weatherOn = true;
    this.resumeSpeed = 1;
    this.autoPaused = false;
    this.pauseShown = false;
    this.phaseKey = '';
    this.lastLogCount = this.game.logs.length;
    this.trainStates = {};
    this.hornAt = {};
    this.whistled = new Set();
    this.sound.unlock();
    this.view.hidePause();
    this.view.showMenu(false);
    this.view.buildScene(this.game);
    this.view.buildPanel(this.game);

    if (!this.countdown) {
      this.countdown = new CountdownLayer(byId('scheme'));
      this.daylight = new DaylightLayer(byId('scheme'), byId('info'));
      this.weatherLayer = new WeatherLayer(byId('scheme'), byId('daylight'));
    }

    if (!this.clock) {
      this.clock = new StationClock(document.querySelector('.topbar'));
    }
  }

  /* ---------- Konec směny a úspěchy ---------- */

  context(final) {
    const g = this.game;
    const s = this.session;
    const score = g.totalScore();
    const trains = g.trains;

    return {
      stationId: s.stationId,
      daypart: s.daypart,
      mode: s.mode,
      final: final,
      completed: final && s.mode === 'shift' && trains.every((t) => t.state === 'done'),
      score: score,
      percent: trains.length ? score / (trains.length * 100) : 0,
      handled: g.records.length,
      crossed: this.crossed.size,
      hasCrossings: Object.keys(g.crossings).length > 0,
      penalty: g.penaltyTotal ? g.penaltyTotal() : trains.reduce((sum, t) => sum + t.penalty, 0),
      maxDelay: g.records.reduce((m, r) => Math.max(m, r.delay), 0),
      roadWait: g.roadWait,
      elapsed: g.now - s.startSec,
      kinds: s.kinds,
      variants: s.variants,
      maxFreightCars: s.maxFreightCars,
      lineHandled: s.lineHandled,
      weathers: Array.from(s.seen)
    };
  }

  // Statistiky směny: každý nově odbavený vlak (záznam v g.records) se započítá podle druhu a soupravy;
  // zaznamenává se i počasí, které bylo právě vidět.
  trackStats() {
    const g = this.game;
    const s = this.session;

    s.seen.add(this.activeWeather());

    while (s.recordIndex < g.records.length) {
      const record = g.records[s.recordIndex];
      const train = g.trains.find((t) => t.no === record.no);

      s.recordIndex += 1;

      if (!train) {
        continue;
      }

      s.kinds[train.kind] = (s.kinds[train.kind] || 0) + 1;
      s.variants[train.variant] = (s.variants[train.variant] || 0) + 1;

      if (train.kind === 'Nex') {
        s.maxFreightCars = Math.max(s.maxFreightCars, train.cars);
      }

      if (train.line) {
        s.lineHandled += 1;
      }
    }
  }

  finish() {
    if (!this.game || this.session.ended) {
      return;
    }

    const g = this.game;

    this.session.ended = true;
    this.ui.speed = 0;
    g.stopped = true;
    g.finished = true;

    this.view.showResults(g);

    // Tutoriál se nezapočítává do úspěchů ani rekordů.
    if (this.session.tutorial) {
      return;
    }

    const ctx = this.context(true);

    this.achievements.finishShift(ctx);

    const fresh = this.achievements.evaluate(ctx);
    const best = this.achievements.recordBest(this.session.key, ctx.score);

    this.decorateResults(ctx, fresh, best);
  }

  decorateResults(ctx, fresh, best) {
    const body = byId('resultsBody');
    const first = body.querySelector('p');
    const minutes = Math.floor(ctx.elapsed / 60);
    let extra = '<p class="record">Rekord: ' + best.best + ' b.' + (best.isNew ? ' – nový rekord!' : '') + '</p>';

    if (this.session.mode === 'endless' && first) {
      first.innerHTML = 'Celkem bodů: <strong>' + ctx.score + '</strong> (odbaveno ' + ctx.handled + ' vlaků za ' + minutes + ' min)';
    }

    if (fresh.length) {
      extra += '<h3>Nové úspěchy</h3><ul class="achList">' + fresh.map((a) => {
        return '<li>' + achievementIcon(a, 22, true) + ' ' + a.name + '<small>' + a.desc + '</small></li>';
      }).join('') + '</ul>';
    }

    body.insertAdjacentHTML('beforeend', extra);
  }

  // Vlak, jehož konec už minul přejezd stanice, se počítá jako odbavený přes přejezd.
  // Cesta počítá přejezdy na obou zhlavích, proto se berou jen ty, které stanice skutečně má.
  countCrossings() {
    const crossings = this.game.crossings;

    this.game.trains.forEach((t) => {
      if (this.crossed.has(t.no) || !t.path || !t.route) {
        return;
      }

      if (t.path.cross.some((c) => crossings[c.id] && t.s - t.len > c.s + 16)) {
        this.crossed.add(t.no);
      }
    });
  }

  // Úspěchy se kontrolují průběžně, aby se oznámení objevilo hned po splnění. Při každé kontrole se
  // započítají i celkové statistiky pro dlouhodobé úspěchy, takže se neztratí ani při zavření prohlížeče.
  checkLive(now) {
    if (!this.game || this.session.ended || this.session.tutorial) {
      return;
    }

    if (now - this.lastCheck > CHECK_EVERY_MS) {
      const ctx = this.context(false);

      this.lastCheck = now;
      this.achievements.sync(ctx);
      this.achievements.evaluate(ctx);
    }
  }

  updateTutorial() {
    const banner = byId('tutorial');

    if (!this.tutorial || this.session.ended) {
      banner.classList.add('hidden');
      return;
    }

    const hint = this.tutorial.hint(this.game, this.ui);

    banner.classList.remove('hidden');
    banner.textContent = 'Krok ' + hint.step + '/' + hint.total + ': ' + hint.text;
  }

  /* ---------- Akce uživatele ---------- */

  // Vlak druhé tratě nemá kolej, takže se jeho cesta postaví hned po výběru návěstidla.
  selectSide(side) {
    if (isLineSide(side)) {
      this.ui.selectedSide = null;
      this.game.setLineRoute(side);

      return;
    }

    this.ui.selectedSide = this.ui.selectedSide === side ? null : side;
    this.game.notice = this.ui.selectedSide ? 'Vyberte kolej pro vjezd.' : '';
  }

  chooseTrack(row) {
    if (!this.ui.selectedSide) {
      this.game.notice = 'Nejdřív vyberte vjezdové návěstidlo (Z, V nebo S).';
      return;
    }

    this.game.setEnterRoute(this.ui.selectedSide, row);
    this.ui.selectedSide = null;
  }

  // Vlak pod kurzorem nebo prstem; vlaky jsou ve vrstvě, která se překresluje, proto hledáme podle
  // souřadnic.
  trainAt(event) {
    const svg = byId('scheme');
    const point = svg.createSVGPoint();

    point.x = event.clientX;
    point.y = event.clientY;

    const p = point.matrixTransform(svg.getScreenCTM().inverse());
    let best = null;
    let bestDist = isTouch() ? TRAIN_PICK_TOUCH : TRAIN_PICK_MOUSE;

    this.game.trains.forEach((t) => {
      if (!t.path || t.state === 'waiting' || t.state === 'done') {
        return;
      }

      for (let offset = 0; offset <= t.len; offset += 10) {
        const q = posAt(t.path, t.s - offset);
        const d = Math.hypot(q.x - p.x, q.y - p.y);

        if (d < bestDist) {
          best = t;
          bestDist = d;
        }
      }
    });

    return best;
  }

  onTrainClick(t) {
    if (t.state === 'approach' && !t.route) {
      this.selectSide(t.side);

      if (this.ui.selectedSide) {
        this.game.notice = t.no + ': vyberte kolej pro vjezd.';
      }
    } else if (this.game.findDepartable(t.row) === t) {
      this.game.setDepartRoute(t.row);
    } else if (this.game.canCancel(t)) {
      this.game.notice = 'Cesta pro ' + t.no + ' je postavena. Zrušit ji můžete v jízdním řádu.';
    } else {
      this.game.notice = t.no + ' už jede, cestu nelze měnit.';
    }
  }

  // Při pauze nelze nic stavět ani zavírat, jen změnit rychlost hry.
  blockedByPause(target) {
    if (this.ui.speed !== 0 || this.session.ended || target.closest(SPEED_SELECTOR)) {
      return false;
    }

    return Boolean(target.closest('#scheme') || target.closest(CONTROL_SELECTOR));
  }

  onClick(event) {
    if (!this.game) {
      return;
    }

    if (this.blockedByPause(event.target)) {
      this.game.notice = PAUSE_NOTICE;
      return;
    }

    if (event.target.closest('#scheme')) {
      const train = this.trainAt(event);
      const choosing = this.ui.selectedSide && !(train && train.state === 'approach');

      if (train && !choosing) {
        this.onTrainClick(train);
        return;
      }
    }

    const el = event.target.closest(CONTROL_SELECTOR + ',' + SPEED_SELECTOR);

    if (!el) {
      return;
    }

    const attrs = {};

    Array.from(el.attributes).forEach((a) => {
      attrs[a.name] = a.value;
    });

    this.dispatch(attrs);
  }

  // Esc zastaví běžící hru a v pauze ji znovu rozběhne původní rychlostí.
  onKey(event) {
    const menuOpen = !byId('overlay').classList.contains('hidden');

    if (event.key !== 'Escape' || !this.game || this.session.ended || menuOpen) {
      return;
    }

    this.setSpeed(this.ui.speed === 0 ? this.resumeSpeed : 0);
  }

  dispatch(a) {
    if ('data-sig' in a) {
      this.selectSide(a['data-sig']);
    } else if ('data-sidebtn' in a) {
      this.selectSide(a['data-sidebtn']);
    } else if ('data-row' in a) {
      this.chooseTrack(parseInt(a['data-row'], 10));
    } else if ('data-trackbtn' in a) {
      this.chooseTrack(parseInt(a['data-trackbtn'], 10));
    } else if ('data-dep' in a) {
      this.game.setDepartRoute(parseInt(a['data-dep'], 10));
    } else if ('data-depbtn' in a) {
      this.game.setDepartRoute(parseInt(a['data-depbtn'], 10));
    } else if ('data-cross' in a) {
      this.game.toggleCrossing(a['data-cross']);
    } else if ('data-crossbtn' in a) {
      this.game.toggleCrossing(a['data-crossbtn']);
    } else if ('data-cancel' in a) {
      this.game.cancelRoute(a['data-cancel']);
    } else if ('data-speed' in a) {
      this.setSpeed(parseInt(a['data-speed'], 10));
    }
  }

  // Rychlost 0 je pauza; původní rychlost se zapamatuje, aby „Pokračovat“ vrátilo hru tam, kde byla.
  setSpeed(speed) {
    if (speed === 0 && this.ui.speed !== 0) {
      this.resumeSpeed = this.ui.speed;
    }

    this.ui.speed = speed;

    if (speed !== 0 && this.game.notice === PAUSE_NOTICE) {
      this.game.notice = '';
    }
  }

  // Okno pauzy se zobrazí při zastavené běžící hře a skryje po pokračování nebo ukončení.
  updatePause() {
    const paused = this.ui.speed === 0 && !this.session.ended;

    if (paused === this.pauseShown) {
      return;
    }

    this.pauseShown = paused;

    if (paused) {
      this.view.showPause(this.game, this.session.mode === 'endless');
      byId('resumeBtn').focus();
    } else {
      this.view.hidePause();
    }
  }

  /* ---------- Zvuky ---------- */

  // Vlak stojí před přejezdem, který není zavřený (zastavuje 35 px před ním).
  waitingAtCrossing(t) {
    if (!t.route || !t.path || t.v > 0.05 || t.state === 'stopped' || t.state === 'done') {
      return false;
    }

    return t.path.cross.some((c) => {
      const crossing = this.game.crossings[c.id];

      return crossing && crossing.state !== 'closed' && t.s > c.s - 60 && t.s < c.s - 20;
    });
  }

  // Průměrná hlasitost hukotu podle rychlosti jedoucích vlaků (0–1).
  rollingLevel() {
    const total = this.game.trains.reduce((sum, t) => {
      const moving = t.state !== 'waiting' && t.state !== 'done' && t.state !== 'stopped';

      return moving ? sum + t.v : sum;
    }, 0);

    return Math.min(1, total / 12);
  }

  // Píšťalka zazní jednou za vlak: u zastavujícího vlaku ve chvíli, kdy je podle jízdního řádu
  // připraven k odjezdu (i bez postavené cesty, aby hráče upozornila), jinak při rozjezdu.
  // Houkačka (návěst Pozor) se naopak ozývá jen před nezavřeným přejezdem.
  updateWhistle(t, previous) {
    const ready = t.state === 'stopped' && t.stop && this.game.now >= this.game.readyTime(t);
    const departing = previous === 'stopped' && t.state === 'departing';

    if (!(ready || departing) || this.whistled.has(t.no)) {
      return;
    }

    this.whistled.add(t.no);
    this.sound.whistle(panOf(posAt(t.path, Math.max(0, t.s)).x));
  }

  // Zvuky se odvozují ze změn stavu hry; model o nich nic neví.
  updateSound(ts) {
    const g = this.game;
    const sound = this.sound;

    sound.setActive(this.ui.speed !== 0 && !this.session.ended);

    Object.keys(g.crossings).forEach((id) => {
      const ringing = BELL_STATES.includes(g.crossings[id].state);

      sound.bell(id, ringing, panOf(GEO.cross[id]));
    });

    g.trains.forEach((t) => {
      const previous = this.trainStates[t.no];

      this.trainStates[t.no] = t.state;

      if (t.path) {
        this.updateWhistle(t, previous);
      }

      if (this.waitingAtCrossing(t) && ts - (this.hornAt[t.no] || -Infinity) > HORN_EVERY_MS) {
        this.hornAt[t.no] = ts;
        sound.horn(panOf(posAt(t.path, t.s).x));
      }
    });

    const fresh = g.logs.length - this.lastLogCount;

    for (let i = 0; i < fresh; i++) {
      if (g.logs[i].msg.includes('\u2212')) {
        sound.buzzer();
        break;
      }
    }

    this.lastLogCount = g.logs.length;

    if (this.view.board.takeChanges() > 0) {
      sound.flap();
    }

    sound.ambient(this.activeWeather());
    sound.rolling(this.rollingLevel());
  }

  /* ---------- Herní smyčka ---------- */

  frame(ts) {
    const real = Math.min(0.1, (ts - this.lastTs) / 1000 || 0);

    this.lastTs = ts;

    if (this.game) {
      this.updateWeather();
      this.game.setWeather(this.activeWeather());
      this.advance(real);
      this.trackStats();
      this.countCrossings();
      this.view.renderScene(this.game, this.ui);
      this.countdown.render(this.game);
      this.weatherLayer.render(this.game, this.activeWeather());
      this.daylight.render(this.game);
      this.clock.render(this.game);
      this.view.updatePanel(this.game, this.ui);
      this.updatePhase();
      this.updateWeatherButton();
      this.updateTutorial();
      this.updatePause();
      this.updateSound(ts);
      this.checkLive(ts);
    }

    requestAnimationFrame((next) => this.frame(next));
  }

  // Náhodné počasí: po uplynutí úseku (herní čas) přejde do dalšího počasí a zapíše to do deníku.
  updateWeather() {
    const s = this.session;

    if (!s.weatherMode || s.ended || this.game.now < s.weatherUntil) {
      return;
    }

    s.weather = nextWeather(s.weather);
    s.weatherUntil = this.game.now + weatherSpan();
    this.game.log('Počasí se mění: ' + weatherName(s.weather).toLowerCase() + '.');
  }

  // Počasí, které se právě zobrazuje: vybrané počasí, pokud ho hráč nevypnul.
  activeWeather() {
    return this.ui.weatherOn ? this.session.weather : 'clear';
  }

  // Tlačítko počasí je vidět jen tehdy, když je vybrané jiné než jasné počasí. U proměnlivého počasí
  // je vidět neustále a má jen nápis „Počasí“, aby neprozrazoval, jaké zrovna je.
  updateWeatherButton() {
    const button = byId('weatherBtn');
    const random = this.session.weatherMode;
    const name = random ? RANDOM_WEATHER_LABEL : weatherLabel(this.session.weather);

    button.classList.toggle('hidden', !name);
    button.classList.toggle('active', this.ui.weatherOn);
    button.textContent = name ? name + ': ' + (this.ui.weatherOn ? 'zap' : 'vyp') : '';
  }

  // Záhlaví ukazuje denní dobu a při zapnutém počasí i počasí (u proměnlivého počasí ne).
  updatePhase() {
    const weather = this.session.weatherMode ? '' : weatherLabel(this.activeWeather());
    const label = phaseOf(this.game.now).label + (weather ? ' · ' + weather : '');

    if (label !== this.phaseKey) {
      this.phaseKey = label;
      byId('phase').textContent = label;
    }
  }

  advance(realSeconds) {
    const game = this.game;

    if (game.finished || this.ui.speed === 0) {
      return;
    }

    let left = realSeconds * GEO.timeScale * this.ui.speed;

    while (left > 0) {
      const step = Math.min(0.5, left);

      game.tick(step);
      left -= step;
    }

    if (game.finished) {
      this.finish();
    }
  }
}
