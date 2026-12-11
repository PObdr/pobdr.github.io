import { GEO } from './config.js';
import { posAt } from './geometry.js';
import { STATIONS } from './stations.js';
import { Game } from './model.js';
import { View } from './view.js';
import { CountdownLayer } from './countdown.js';
import { StationClock } from './clock.js';

// Řadič: propojuje vstupy uživatele, model a pohled a řídí herní smyčku.
export class Controller {
  constructor() {
    this.view = new View();
    this.countdown = null;
    this.clock = null;
    this.game = null;
    this.ui = { selectedSide: null, speed: 1 };
    this.lastTs = 0;
  }

  init() {
    this.view.renderMenu(STATIONS);

    document.getElementById('startBtn').addEventListener('click', () => {
      this.start(this.view.selectedStationId());
    });

    document.getElementById('againBtn').addEventListener('click', () => {
      this.view.hideResults();
      this.view.showMenu(true);
    });

    document.addEventListener('click', (event) => this.onClick(event));
    requestAnimationFrame((ts) => this.frame(ts));
  }

  start(stationId) {
    const station = STATIONS.find((s) => s.id === stationId);

    this.game = new Game(station);
    this.ui.selectedSide = null;
    this.ui.speed = 1;
    this.view.showMenu(false);
    this.view.buildScene(this.game);
    this.view.buildPanel(this.game);

    if (!this.countdown) {
      this.countdown = new CountdownLayer(document.getElementById('scheme'));
    }

    if (!this.clock) {
      this.clock = new StationClock(document.querySelector('.topbar'));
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
    const svg = document.getElementById('scheme');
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
      this.clock.render(this.game);
      this.view.updatePanel(this.game, this.ui);
    }

    requestAnimationFrame((next) => this.frame(next));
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
      this.ui.speed = 0;
      this.view.showResults(game);
    }
  }
}
