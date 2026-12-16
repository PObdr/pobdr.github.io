const STORAGE_KEY = 'zeleznice.sound.v1';

// Skupiny zvuků, které lze v menu vypnout zvlášť.
export const SOUND_GROUPS = [
  { id: 'crossing', label: 'Přejezdový zvonek' },
  { id: 'horn', label: 'Houkačka a píšťalka' },
  { id: 'board', label: 'Pragotron, pokuty a úspěchy' },
  { id: 'ambient', label: 'Počasí a jízda vlaků' }
];

const DEFAULTS = {
  on: true,
  volume: 0.6,
  groups: { crossing: true, horn: true, board: true, ambient: true }
};

// Pozadí podle počasí: filtrovaný šum.
const AMBIENT = {
  rain: { type: 'highpass', freq: 900, gain: 0.09 },
  snow: { type: 'lowpass', freq: 420, gain: 0.04 },
  fog: { type: 'lowpass', freq: 240, gain: 0.05 }
};

const FLAP_MIN_GAP = 0.09;

function loadSettings() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : {};

    return {
      on: parsed.on !== false,
      volume: typeof parsed.volume === 'number' ? parsed.volume : DEFAULTS.volume,
      groups: Object.assign({}, DEFAULTS.groups, parsed.groups)
    };
  } catch (error) {
    return { on: true, volume: DEFAULTS.volume, groups: Object.assign({}, DEFAULTS.groups) };
  }
}

// Zvuky hry: vše se generuje přímo v prohlížeči (Web Audio), takže nejsou potřeba žádné soubory.
// Prohlížeč pustí zvuk až po kliknutí, proto se kontext vytváří ve unlock() při startu směny.
export class SoundEngine {
  constructor() {
    this.settings = loadSettings();
    this.ctx = null;
    this.master = null;
    this.noise = null;
    this.rollGain = null;
    this.bells = {};
    this.ambientKind = '';
    this.ambientNodes = null;
    this.active = true;
    this.lastFlap = 0;
  }

  save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.settings));
    } catch (error) {
      // Nastavení se neuloží, hra funguje dál.
    }
  }

  audible(group) {
    return Boolean(this.ctx) && this.active && this.settings.on && this.settings.groups[group];
  }

  /* ---------- Nastavení ---------- */

  setOn(on) {
    this.settings.on = on;
    this.save();
  }

  setGroup(id, on) {
    this.settings.groups[id] = on;
    this.save();
  }

  setVolume(volume) {
    this.settings.volume = volume;
    this.save();
    this.applyVolume();
  }

  applyVolume() {
    if (this.master) {
      this.master.gain.setTargetAtTime(this.settings.volume * this.settings.volume, this.ctx.currentTime, 0.05);
    }
  }

  // Vytvoří audio kontext; volat z reakce na klik uživatele.
  unlock() {
    if (!this.ctx) {
      const Context = window.AudioContext || window.webkitAudioContext;

      if (!Context) {
        return;
      }

      this.ctx = new Context();
      this.master = this.ctx.createGain();
      this.master.connect(this.ctx.destination);
      this.noise = this.makeNoise();
      this.startRolling();
      this.applyVolume();
    }

    if (this.ctx.state === 'suspended' && this.active) {
      this.ctx.resume();
    }
  }

  // Při pauze a po konci směny se zvuk zastaví.
  setActive(active) {
    if (this.active === active) {
      return;
    }

    this.active = active;

    if (this.ctx) {
      if (active) {
        this.ctx.resume();
      } else {
        this.ctx.suspend();
      }
    }
  }

  /* ---------- Stavební bloky ---------- */

  makeNoise() {
    const length = this.ctx.sampleRate * 2;
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);

    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    return buffer;
  }

  noiseSource() {
    const source = this.ctx.createBufferSource();

    source.buffer = this.noise;
    source.loop = true;
    source.start();

    return source;
  }

  // Výstup se střádáním podle polohy zdroje (-1 vlevo až 1 vpravo).
  route(pan) {
    if (!this.ctx.createStereoPanner) {
      return this.master;
    }

    const panner = this.ctx.createStereoPanner();

    panner.pan.value = pan || 0;
    panner.connect(this.master);

    return panner;
  }

  // Jeden tón s úněhloušou obálkou.
  tone(options) {
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const start = options.start;
    const end = start + options.dur;
    const attack = options.attack || 0.02;
    const release = options.release || 0.08;

    osc.type = options.type || 'sine';
    osc.frequency.value = options.freq;

    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(options.peak, start + attack);
    gain.gain.setValueAtTime(options.peak, Math.max(start + attack, end - release));
    gain.gain.linearRampToValueAtTime(0.0001, end);

    osc.connect(gain);

    if (options.lowpass) {
      const filter = ctx.createBiquadFilter();

      filter.type = 'lowpass';
      filter.frequency.value = options.lowpass;
      gain.connect(filter);
      filter.connect(this.route(options.pan));
    } else {
      gain.connect(this.route(options.pan));
    }

    osc.start(start);
    osc.stop(end + 0.05);
  }

  /* ---------- Přejezdový zvonek ---------- */

  // Zvoní po celou dobu výstrahy a zavřeného přejezdu; volat každý snímek s aktuálním stavem.
  bell(id, ringing, pan) {
    const wanted = ringing && this.audible('crossing');
    const existing = this.bells[id];

    if (wanted && !existing) {
      this.bells[id] = this.startBell(pan);
    } else if (!wanted && existing) {
      this.stopBell(existing);
      delete this.bells[id];
    }
  }

  startBell(pan) {
    const ctx = this.ctx;
    const sum = ctx.createGain();
    const out = ctx.createGain();
    const lfo = ctx.createOscillator();
    const depth = ctx.createGain();
    const carriers = [1250, 1900].map((freq) => {
      const osc = ctx.createOscillator();

      osc.type = 'sine';
      osc.frequency.value = freq;
      osc.connect(sum);
      osc.start();

      return osc;
    });

    sum.gain.value = 0.5;
    lfo.type = 'triangle';
    lfo.frequency.value = 4.5;
    depth.gain.value = 0.5;
    lfo.connect(depth);
    depth.connect(sum.gain);
    lfo.start();

    out.gain.value = 0.0001;
    out.gain.setTargetAtTime(0.14, ctx.currentTime, 0.03);
    sum.connect(out);
    out.connect(this.route(pan));

    return { out: out, oscillators: carriers.concat([lfo]) };
  }

  stopBell(bell) {
    const now = this.ctx.currentTime;

    bell.out.gain.setTargetAtTime(0.0001, now, 0.03);
    bell.oscillators.forEach((osc) => osc.stop(now + 0.3));
  }

  /* ---------- Houkačka a píšťalka ---------- */

  // Návěst Pozor: jeden dlouhý tón nejméně dvě sekundy, dvoutónová houkačka.
  horn(pan) {
    if (!this.audible('horn')) {
      return;
    }

    const start = this.ctx.currentTime;

    [196, 247].forEach((freq) => {
      this.tone({ freq: freq, type: 'sawtooth', start: start, dur: 2.2, peak: 0.12, pan: pan, attack: 0.08, release: 0.25, lowpass: 1100 });
    });
  }

  // Výzva k pohotovosti: jeden krátký a jeden dlouhý tón píšťalkou.
  whistle(pan) {
    if (!this.audible('horn')) {
      return;
    }

    const start = this.ctx.currentTime;

    [[0, 0.25], [0.45, 0.9]].forEach(([offset, dur]) => {
      [2600, 2640].forEach((freq) => {
        this.tone({ freq: freq, type: 'sine', start: start + offset, dur: dur, peak: 0.07, pan: pan, attack: 0.01, release: 0.05 });
      });
    });
  }

  /* ---------- Tabule, pokuty, úspěchy ---------- */

  // Krátké klapnutí lístků pragotronu; nejčastěji každých 90 ms.
  flap() {
    if (!this.audible('board')) {
      return;
    }

    const now = this.ctx.currentTime;

    if (now - this.lastFlap < FLAP_MIN_GAP) {
      return;
    }

    this.lastFlap = now;

    const source = this.ctx.createBufferSource();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    source.buffer = this.noise;
    filter.type = 'bandpass';
    filter.frequency.value = 2200;
    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.05);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    source.start(now, Math.random() * 1.5, 0.06);
  }

  buzzer() {
    if (!this.audible('board')) {
      return;
    }

    const start = this.ctx.currentTime;

    [0, 0.22].forEach((offset) => {
      this.tone({ freq: 150, type: 'square', start: start + offset, dur: 0.16, peak: 0.07, attack: 0.005, release: 0.03, lowpass: 900 });
    });
  }

  chime() {
    if (!this.audible('board')) {
      return;
    }

    const start = this.ctx.currentTime;

    this.tone({ freq: 880, type: 'sine', start: start, dur: 0.9, peak: 0.12, attack: 0.01, release: 0.8 });
    this.tone({ freq: 1318, type: 'sine', start: start + 0.14, dur: 1.1, peak: 0.1, attack: 0.01, release: 1 });
  }

  /* ---------- Počasí a jízda ---------- */

  ambient(kind) {
    const wanted = this.audible('ambient') && AMBIENT[kind] ? kind : '';

    if (wanted === this.ambientKind) {
      return;
    }

    this.stopAmbient();
    this.ambientKind = wanted;

    if (!wanted) {
      return;
    }

    const config = AMBIENT[wanted];
    const source = this.noiseSource();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    filter.type = config.type;
    filter.frequency.value = config.freq;
    gain.gain.value = 0.0001;
    gain.gain.setTargetAtTime(config.gain, this.ctx.currentTime, 0.4);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    this.ambientNodes = { source: source, gain: gain };
  }

  stopAmbient() {
    if (!this.ambientNodes) {
      return;
    }

    const now = this.ctx.currentTime;

    this.ambientNodes.gain.gain.setTargetAtTime(0.0001, now, 0.2);
    this.ambientNodes.source.stop(now + 1.5);
    this.ambientNodes = null;
  }

  startRolling() {
    const source = this.noiseSource();
    const filter = this.ctx.createBiquadFilter();

    filter.type = 'lowpass';
    filter.frequency.value = 200;
    this.rollGain = this.ctx.createGain();
    this.rollGain.gain.value = 0;
    source.connect(filter);
    filter.connect(this.rollGain);
    this.rollGain.connect(this.master);
  }

  // Hukot jízdy vlaků podle jejich rychlosti (0–1).
  rolling(level) {
    if (!this.rollGain) {
      return;
    }

    const target = this.audible('ambient') ? level * 0.14 : 0;

    this.rollGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.2);
  }
}
