// Druhy silničních vozidel: délka a šířka v jednotkách schématu, rychlost v px za herní sekundu.
// Sypač (plow) má váhu 0, takže se mezi běžná vozidla nenahodilí; model ho vypouští jen za sněžení.
const TYPES = [
  { type: 'car', weight: 52, len: 14, width: 8, speed: 5, colors: ['#e74c3c', '#3498db', '#f4d03f', '#ecf0f1', '#2c3e50', '#58d68d', '#e67e22'] },
  { type: 'van', weight: 10, len: 20, width: 9, speed: 4.4, colors: ['#ecf0f1', '#3498db', '#e67e22', '#95a5a6'] },
  { type: 'truck', weight: 14, len: 34, width: 10, speed: 3.6, colors: ['#c0392b', '#2c3e50', '#16a085', '#7f8c8d'] },
  { type: 'bus', weight: 10, len: 38, width: 10, speed: 4.2, colors: ['#f1c40f', '#e74c3c', '#ecf0f1', '#2980b9'] },
  { type: 'tractor', weight: 8, len: 20, width: 11, speed: 2.2, colors: ['#27ae60', '#e67e22', '#c0392b'] },
  { type: 'motorcycle', weight: 9, len: 10, width: 4, speed: 6, colors: ['#e74c3c', '#2c3e50', '#f4d03f', '#7f8c8d'] },
  { type: 'plow', weight: 0, len: 30, width: 12, speed: 2, colors: ['#e67e22'] }
];

// Maják sypače bliká: svítí BEACON_BLINK_MS, pak stejně dlouho zhasne (reálný čas, nezávisle na rychlosti hry).
const BEACON_BLINK_MS = 350;

function pick(list) {
  return list[Math.floor(Math.random() * list.length)];
}

function pickType() {
  const total = TYPES.reduce((sum, t) => sum + t.weight, 0);
  let roll = Math.random() * total;

  for (const t of TYPES) {
    roll -= t.weight;

    if (roll < 0) {
      return t;
    }
  }

  return TYPES[0];
}

// braking: vozidlo jede pomaleji, než by chtělo; waited: jak dlouho stojí;
// engineOff: motor je vypnutý a vozidlo čeká na otevření závor; startDelay: začátek startu po otevření.
// Volitelný parametr forced vynutí druh vozidla (sypač).
export function createVehicle(cx, lane, y, forced) {
  const t = forced ? TYPES.find((x) => x.type === forced) : pickType();

  return {
    cx: cx,
    lane: lane,
    y: y,
    type: t.type,
    len: t.len,
    width: t.width,
    speed: t.speed * (0.9 + Math.random() * 0.2),
    color: pick(t.colors),
    braking: false,
    waited: 0,
    engineOff: false,
    startDelay: 0
  };
}

function rect(x, y, w, h, fill, rx) {
  return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="' + (rx || 0) + '" fill="' + fill + '"/>';
}

// Svítí maják sypače právě teď? Společné pro vozidlo i pro noční kužely (daylight.js), aby blikaly spolu.
export function beaconOn() {
  return Math.floor(Date.now() / BEACON_BLINK_MS) % 2 === 0;
}

// Maják sypače: oranžové světlo na střeše kabiny, které bliká.
function beacon(v) {
  const on = beaconOn();
  const y = v.len / 2 - 11;

  return '<circle cx="0" cy="' + y + '" r="' + (on ? 5 : 3) + '" fill="#ff9f1a" opacity="' + (on ? 0.35 : 0.1) + '"/>' +
    '<circle cx="0" cy="' + y + '" r="2" fill="' + (on ? '#ffb300' : '#7a4a00') + '"/>';
}

// Vozidlo kreslené v místních souřadnic (čelo dole); jedoucí nahoru se otočí o 180°.
function body(v) {
  const w = v.width;
  const l = v.len;
  const glass = '#bfe8ff';

  switch (v.type) {
    case 'plow':
      return rect(-w / 2, -l / 2, w, l - 6, '#e67e22', 2) +
        rect(-w / 2 + 1, -l / 2 + 2, w - 2, 3, '#f5cba7', 0) +
        rect(-w / 2 + 1, l / 2 - 15, w - 2, 5, glass, 1) +
        rect(-w / 2 - 3, l / 2 - 5, w + 6, 5, '#7f8c8d', 1) +
        beacon(v);

    case 'truck':
      return rect(-w / 2, -l / 2, w, l - 11, '#ecf0f1', 1) +
        rect(-w / 2, l / 2 - 11, w, 11, v.color, 2) +
        rect(-w / 2 + 1, l / 2 - 5, w - 2, 3, glass, 0);

    case 'bus':
      return rect(-w / 2, -l / 2, w, l, v.color, 3) +
        rect(-w / 2 + 1.5, -l / 2 + 3, w - 3, l - 10, glass, 1) +
        rect(-w / 2 + 1, l / 2 - 5, w - 2, 3, '#34495e', 0);

    case 'tractor':
      return rect(-w / 2, -l / 2 + 2, 3, 9, '#222', 1) +
        rect(w / 2 - 3, -l / 2 + 2, 3, 9, '#222', 1) +
        rect(-w / 2 + 2, -l / 2 + 2, w - 4, l - 4, v.color, 2) +
        rect(-w / 2 + 3, -2, w - 6, 5, glass, 1);

    case 'van':
      return rect(-w / 2, -l / 2, w, l, v.color, 2) +
        rect(-w / 2 + 1, l / 2 - 6, w - 2, 3, glass, 0);

    case 'motorcycle':
      return rect(-w / 2, -l / 2, w, l, v.color, 2) +
        '<circle cx="0" cy="0" r="2.2" fill="#222"/>';

    default:
      return rect(-w / 2, -l / 2, w, l, v.color, 3) +
        rect(-w / 2 + 1, l / 2 - 6, w - 2, 3, glass, 0) +
        rect(-w / 2 + 1, -l / 2 + 2, w - 2, 2, glass, 0);
  }
}

// Brzdová světla vzadu: dvě u všech vozidel, jedno u motorky; s vypnutým motorem nesvítí.
export function brakeLightOffsets(v) {
  if (!v.braking || v.engineOff) {
    return [];
  }

  return v.type === 'motorcycle' ? [0] : [-(v.width / 2 - 1.5), v.width / 2 - 1.5];
}

function brakeLights(v) {
  return brakeLightOffsets(v).map((dx) => {
    return '<circle cx="' + dx + '" cy="' + (-v.len / 2 + 1) + '" r="1.4" fill="#ff3b30"/>';
  }).join('');
}

// Poloha majáku sypače ve schématu (ve středu kabiny, ve směru jízdy je čelo vpředu).
export function beaconY(v) {
  const dir = v.lane === 'A' ? 1 : -1;

  return v.y + dir * (v.len / 2 - 11);
}

export function drawVehicle(v, x) {
  const turn = v.lane === 'A' ? 0 : 180;

  return '<g transform="translate(' + x + ' ' + v.y + ') rotate(' + turn + ')">' + body(v) + brakeLights(v) + '</g>';
}
