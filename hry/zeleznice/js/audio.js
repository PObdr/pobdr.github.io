const STORAGE_KEY = 'zeleznice.sound.v1';

// Skupiny zvuků, které lze v menu vypnout zvlášť.
export const SOUND_GROUPS = [
  { id: 'crossing', label: 'Přejezdový zvonek' },
  { id: 'horn', label: 'Houkačka před přejezdem' },
  { id: 'whistle', label: 'Píšťalka (vlak je připraven k odjezdu)' },
  { id: 'board', label: 'Pragotron, pokuty a úspěchy' },
  { id: 'ambient', label: 'Počasí a jízda vlaků' }
];

const DEFAULTS = {
  on: true,
  volume: 0.6,
  groups: { crossing: true, horn: true, whistle: true, board: true, ambient: true }
};

// Pozadí podle počasí: filtrovaný šum.
const AMBIENT = {
  rain: { type: 'highpass', freq: 900, gain: 0.09 },
  snow: { type: 'lowpass', freq: 420, gain: 0.04 },
  fog: { type: 'lowpass', freq: 240, gain: 0.05 }
};

const FLAP_MIN_GAP = 0.09;

// Elektronický přejezdový zvonek: souvislé údery bez pauzy střídající dvě výšky tónu.
const BELL_PERIOD = 0.22;
const BELL_PITCHES = [1430, 1180];
const BELL_LOOKAHEAD = 0.4;
const BELL_TICK_MS = 150;

// Lokomotivní houkačka (návěst Pozor) je dvoutónová a nízká.
const HORN_TONES = [196, 247];

// Trylková píšťalka: střední výška tónu a rychlé kolísání zrnka v píšťale.
const WHISTLE_FREQ = 1750;
const WHISTLE_TRILL_HZ = 26;
const WHISTLE_TRILL_DEPTH = 55;

// Hukot jízdy se zapne, když úroveň vlaků přesáhne první hodnotu, a vypne, když klesne pod druhou.
const ROLL_ON_LEVEL = 0.04;
const ROLL_OFF_LEVEL = 0.015;
const ROLL_FADE = 0.4;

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
// Když nic nezní, nesmí běžet žádný zdroj šumu, aby prohlížeč na záložce neukazoval ikonu zvuku.
export class SoundEngine {
  constructor() {
    this.settings = loadSettings();
    this.ctx = null;
    this.master = null;
    this.noise = null;
    this.roll = null;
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

  // Výstup s rozdělením mezi levý a pravý kanál podle polohy zdroje (-1 vlevo až 1 vpravo).
  route(pan) {
    if (!this.ctx.createStereoPanner) {
      return this.master;
    }

    const panner = this.ctx.createStereoPanner();

    panner.pan.value = pan || 0;
    panner.connect(this.master);

    return panner;
  }

  // Jeden tón s plynulou obálkou.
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

  // Zvoní jen během výstrahy a spouštění závor; po sklopení závor ztichí. Volat každý snímek
  // s údajem, zda má zvonit.
  bell(id, ringing, pan) {
    const wanted = ringing && this.audible('crossing');
    const existing = this.bells[id];

    if (wanted && !existing) {
      this.bells[id] = this.startBell(pan);
    } else if (!wanted && existing) {
      clearInterval(existing.timer);
      delete this.bells[id];
    }
  }

  // Údery se naplánují kousek dopředu na audio hodinách, aby zněly pravidelně bez ohledu na snímkování.
  startBell(pan) {
    const bell = { pan: pan, next: this.ctx.currentTime + 0.02, beat: 0, timer: null };

    this.scheduleBell(bell);
    bell.timer = setInterval(() => this.scheduleBell(bell), BELL_TICK_MS);

    return bell;
  }

  scheduleBell(bell) {
    const horizon = this.ctx.currentTime + BELL_LOOKAHEAD;

    while (bell.next < horizon) {
      const freq = BELL_PITCHES[bell.beat % BELL_PITCHES.length];

      this.tone({ freq: freq, type: 'sine', start: bell.next, dur: 0.26, peak: 0.045, pan: bell.pan, attack: 0.003, release: 0.24 });
      this.tone({ freq: freq * 2.4, type: 'sine', start: bell.next, dur: 0.12, peak: 0.015, pan: bell.pan, attack: 0.003, release: 0.1 });
      bell.next += BELL_PERIOD;
      bell.beat += 1;
    }
  }

  /* ---------- Houkačka a píšťalka ---------- */

  // Návěst Pozor: jeden dlouhý zvuk dvoutónové lokomotivní houkačky, nejméně dvě sekundy.
  horn(pan) {
    if (!this.audible('horn')) {
      return;
    }

    const start = this.ctx.currentTime;

    HORN_TONES.forEach((freq) => {
      this.tone({ freq: freq, type: 'sawtooth', start: start, dur: 2.2, peak: 0.12, pan: pan, attack: 0.08, release: 0.25, lowpass: 1100 });
    });
  }

  // Jeden zvuk trylkové píšťaly: tón s rychlým kolísáním výšky a tichým druhým harmonickým tónem.
  whistleBlast(start, dur, pan) {
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const trill = ctx.createOscillator();
    const depth = ctx.createGain();
    const gain = ctx.createGain();
    const end = start + dur;

    osc.type = 'sine';
    osc.frequency.value = WHISTLE_FREQ;
    trill.frequency.value = WHISTLE_TRILL_HZ;
    depth.gain.value = WHISTLE_TRILL_DEPTH;
    trill.connect(depth);
    depth.connect(osc.frequency);

    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(0.1, start + 0.03);
    gain.gain.setValueAtTime(0.1, Math.max(start + 0.03, end - 0.06));
    gain.gain.linearRampToValueAtTime(0.0001, end);

    osc.connect(gain);
    gain.connect(this.route(pan));
    osc.start(start);
    trill.start(start);
    osc.stop(end + 0.05);
    trill.stop(end + 0.05);

    this.tone({ freq: WHISTLE_FREQ * 2, type: 'sine', start: start, dur: dur, peak: 0.02, pan: pan, attack: 0.03, release: 0.06 });
  }

  // Píšťalka, když je vlak připraven k odjezdu: jeden krátký a jeden dlouhý zvuk (výzva k pohotovosti).
  whistle(pan) {
    if (!this.audible('whistle')) {
      return;
    }

    const start = this.ctx.currentTime;

    this.whistleBlast(start, 0.35, pan);
    this.whistleBlast(start + 0.75, 1, pan);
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
    const nodes = this.ambientNodes;

    nodes.gain.gain.cancelScheduledValues(now);
    nodes.gain.gain.setValueAtTime(nodes.gain.gain.value, now);
    nodes.gain.gain.linearRampToValueAtTime(0, now + ROLL_FADE);
    nodes.source.stop(now + ROLL_FADE + 0.05);
    this.ambientNodes = null;
  }

  // Hukot jízdy vlaků podle jejich rychlosti (0–1). Zdroj šumu běží jen tehdy, když vlaky opravdu jedou;
  // jinak se po ztlumení zastaví, aby byl výstup úplně tiše.
  rolling(level) {
    if (!this.ctx) {
      return;
    }

    const allowed = this.audible('ambient');

    if (allowed && level > ROLL_ON_LEVEL && !this.roll) {
      this.startRolling();
    } else if ((!allowed || level < ROLL_OFF_LEVEL) && this.roll) {
      this.stopRolling();
    }

    if (this.roll) {
      this.roll.gain.gain.setTargetAtTime(level * 0.14, this.ctx.currentTime, 0.2);
    }
  }

  startRolling() {
    const source = this.noiseSource();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    filter.type = 'lowpass';
    filter.frequency.value = 200;
    gain.gain.value = 0;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    this.roll = { source: source, gain: gain };
  }

  stopRolling() {
    const now = this.ctx.currentTime;
    const roll = this.roll;

    roll.gain.gain.cancelScheduledValues(now);
    roll.gain.gain.setValueAtTime(roll.gain.gain.value, now);
    roll.gain.gain.linearRampToValueAtTime(0, now + ROLL_FADE);
    roll.source.stop(now + ROLL_FADE + 0.05);
    this.roll = null;
  }
}
