import { GEO } from './config.js';
import { posAt } from './geometry.js';
import { STATIONS } from './stations.js';
import { Game } from './model.js';
import { EndlessGame } from './session.js';
import { buildSession } from './schedule.js';
import { LiveView } from './board.js';
import { CountdownLayer } from './countdown.js';
import { DaylightLayer } from './daylight.js';
import { StationClock } from './clock.js';
import { DAYPARTS, phaseOf } from './daytime.js';
import { Achievements } from './achievements.js';
import { calmRoad } from './traffic.js';
import { parseTime } from './time.js';

const CHECK_EVERY_MS = 3000;

function byId(id) {
  return document.getElementById(id);
}

// Řadič: propojuje vstupy uživatele, model a pohled a řídí herní smyčku.
export class Controller {
  constructor() {
    this.view = new LiveView();
    this.achievements = new Achievements();
    this.countdown = null;
    this.daylight = null;
    this.clock = null;
    this.game = null;
    this.session = null;
    this.ui = { selectedSide: null, speed: 1 };
    this.lastTs = 0;
    this.lastCheck = 0;
    this.phaseKey = '';
  }

  init() {
    this.view.renderMenu(STATIONS);
    this.fillDayparts();
    this.achievements.renderList(byId('achList'), byId('achCount'));

    byId('startBtn').addEventListener('click', () => {
      this.start(this.readOptions());
    });

    byId('againBtn').addEventListener('click', () => {
      this.view.hideResults();
      this.achievements.renderList(byId('achList'), byId('achCount'));
      this.view.showMenu(true);
    });

    byId('endBtn').addEventListener('click', () => this.finish());

    document.addEventListener('click', (event) => this.onClick(event));
    requestAnimationFrame((ts) => this.frame(ts));
  }

  fillDayparts() {
    byId('daypart').innerHTML = DAYPARTS.map((d) => {
      return '<option value="' + d.id + '">' + d.label + '</option>';
    }).join('');
  }

  readOptions() {
    return {
      stationId: this.view.selectedStationId(),
      daypart: byId('daypart').value,
      mode: document.querySelector('input[name="mode"]:checked').value
    };
  }

  start(options) {
    const station = STATIONS.find((s) => s.id === options.stationId);
    const built = buildSession(station, options);
    const endless = options.mode === 'endless' && built.generator;

    this.game = endless
      ? new EndlessGame(built.station, built.generator, built.until)
      : new Game(built.station);

    calmRoad(this.game);

    this.session = {
      stationId: options.stationId,
      daypart: options.daypart,
      mode: options.mode,
      key: options.stationId + ':' + options.daypart + ':' + options.mode,
      startSec: parseTime(built.station.start),
      ended: false
    };

    this.ui.selectedSide = null;
    this.ui.speed = 1;
    this.phaseKey = '';
    this.view.showMenu(false);
    this.view.buildScene(this.game);
    this.view.buildPanel(this.game);

    if (!this.countdown) {
      this.countdown = new CountdownLayer(byId('scheme'));
      this.daylight = new DaylightLayer(byId('scheme'), byId('info'));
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
      penalty: g.penaltyTotal ? g.penaltyTotal() : trains.reduce((sum, t) => sum + t.penalty, 0),
      maxDelay: g.records.reduce((m, r) => Math.max(m, r.delay), 0),
      roadWait: g.roadWait,
      elapsed: g.now - s.startSec
    };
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

    const ctx = this.context(true);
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
        return '<li>🏆 ' + a.name + '<small>' + a.desc + '</small></li>';
      }).join('') + '</ul>';
    }

    body.insertAdjacentHTML('beforeend', extra);
  }

  // V nekonečném provozu se úspěchy kontrolují průběžně.
  checkLive(now) {
    if (!this.game || this.session.ended || this.session.mode !== 'endless') {
      return;
    }

    if (now - this.lastCheck > CHECK_EVERY_MS) {
      this.lastCheck = now;
      this.achievements.evaluate(this.context(false));
    }
  }

  /* ---------- Akce uživatele ---------- */

  selectSide(side) {
    this.ui.selectedSide = this.ui.selectedSide === side ? null : side;
    this.game.notice = this.ui.selectedSide ? 'Vyberte kolej pro vjezd.' : '';
  }

  chooseTrack(row) {
    if (!this.ui.selectedSide) {
      this.game.notice = 'Nejdřív vyberte vjezdové návěstidlo (Z nebo V).';
      return;
    }

    this.game.setEnterRoute(this.ui.selectedSide, row);
    this.ui.selectedSide = null;
  }

  // Vlak pod kurzorem; vlaky jsou ve vrstvě, která se překresluje, proto hledáme podle souřadnic.
  trainAt(event) {
    const svg = byId('scheme');
    const point = svg.createSVGPoint();

    point.x = event.clientX;
    point.y = event.clientY;

    const p = point.matrixTransform(svg.getScreenCTM().inverse());
    let best = null;
    let bestDist = 18;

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

  onClick(event) {
    if (!this.game) {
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

    const selector = '[data-sig],[data-row],[data-dep],[data-cross],[data-sidebtn],' +
      '[data-trackbtn],[data-depbtn],[data-crossbtn],[data-cancel],[data-speed]';
    const el = event.target.closest(selector);

    if (!el) {
      return;
    }

    const attrs = {};

    Array.from(el.attributes).forEach((a) => {
      attrs[a.name] = a.value;
    });

    this.dispatch(attrs);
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
      this.ui.speed = parseInt(a['data-speed'], 10);
    }
  }

  /* ---------- Herní smyčka ---------- */

  frame(ts) {
    const real = Math.min(0.1, (ts - this.lastTs) / 1000 || 0);

    this.lastTs = ts;

    if (this.game) {
      this.advance(real);
      this.view.renderScene(this.game);
      this.countdown.render(this.game);
      this.daylight.render(this.game);
      this.clock.render(this.game);
      this.view.updatePanel(this.game, this.ui);
      this.updatePhase();
      this.checkLive(ts);
    }

    requestAnimationFrame((next) => this.frame(next));
  }

  updatePhase() {
    const label = phaseOf(this.game.now).label;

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
