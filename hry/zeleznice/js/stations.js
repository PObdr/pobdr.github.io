// Stanice: rozložení kolejí, přejezdů a obtížnost. Jízdní řád se vždy generuje (js/schedule.js), pole trains
// zde zůstává prázdné a hustotu provozu určuje profil stanice v PROFILES. Obtížnost (difficulty) je
// zadána ručně: easy, medium, hard nebo expert.
export const STATIONS = [
  {
    id: 'lipova',
    name: 'Lipová',
    description: 'Lehčí – 3 koleje, přejezd na východním zhlaví.',
    difficulty: 'easy',
    start: '07:56',
    crossings: ['E'],
    tracks: [
      { row: 0, name: '1', platform: false },
      { row: 1, name: '2', platform: true },
      { row: 2, name: '3', platform: true }
    ],
    trains: []
  },
  {
    id: 'zahradky',
    name: 'Zahrádky',
    description: 'Lehčí – 3 koleje, přejezd na západním zhlaví, klidný místní provoz.',
    difficulty: 'easy',
    start: '07:58',
    crossings: ['W'],
    tracks: [
      { row: 0, name: '1', platform: false },
      { row: 1, name: '2', platform: true },
      { row: 2, name: '3', platform: true }
    ],
    trains: []
  },
  {
    id: 'ledce',
    name: 'Ledce',
    description: 'Lehčí – 3 koleje bez přejezdu, jen nástupiště a průjezdy.',
    difficulty: 'easy',
    start: '08:00',
    crossings: [],
    tracks: [
      { row: 0, name: '1', platform: false },
      { row: 1, name: '2', platform: true },
      { row: 2, name: '3', platform: true }
    ],
    trains: []
  },
  {
    id: 'stredov',
    name: 'Středov',
    description: 'Střední – 4 koleje, křižování osobních vlaků, průjezdy nákladních a expresu, 2 přejezdy.',
    difficulty: 'medium',
    start: '07:58',
    crossings: ['W', 'E'],
    tracks: [
      { row: -1, name: '4', platform: false },
      { row: 0, name: '1', platform: true },
      { row: 1, name: '2', platform: true },
      { row: 2, name: '3', platform: true }
    ],
    trains: []
  },
  {
    id: 'brodec',
    name: 'Brodec',
    description: 'Křižovací výhybna – 4 koleje bez přejezdu, hustý provoz, častá křižování osobních vlaků.',
    difficulty: 'medium',
    start: '08:00',
    crossings: [],
    tracks: [
      { row: -1, name: '4', platform: false },
      { row: 0, name: '1', platform: true },
      { row: 1, name: '2', platform: true },
      { row: 2, name: '3', platform: true }
    ],
    trains: []
  },
  {
    id: 'sedlec',
    name: 'Sedlec',
    description: 'Střední – 4 koleje, přejezd na východním zhlaví, střídající se osobní vlaky a rychlíky na hlavní koleji.',
    difficulty: 'medium',
    start: '08:00',
    crossings: ['E'],
    tracks: [
      { row: -1, name: '4', platform: false },
      { row: 0, name: '1', platform: true },
      { row: 1, name: '2', platform: true },
      { row: 2, name: '3', platform: true }
    ],
    trains: []
  },
  {
    id: 'uzlov',
    name: 'Uzlov',
    description: 'Těžká – 5 kolejí, dvě křižování osobních vlaků, rychlíky a expres, 2 přejezdy.',
    difficulty: 'hard',
    start: '07:58',
    crossings: ['W', 'E'],
    tracks: [
      { row: -2, name: '5', platform: false },
      { row: -1, name: '4', platform: true },
      { row: 0, name: '1', platform: true },
      { row: 1, name: '2', platform: true },
      { row: 2, name: '3', platform: true }
    ],
    trains: []
  },
  {
    id: 'rozcesti',
    name: 'Rozcestí',
    description: 'Těžká – 5 kolejí, přejezd na západním zhlaví, hustý sled osobních vlaků, rychlíků a průjezdů.',
    difficulty: 'hard',
    start: '08:00',
    crossings: ['W'],
    tracks: [
      { row: -2, name: '5', platform: false },
      { row: -1, name: '4', platform: true },
      { row: 0, name: '1', platform: true },
      { row: 1, name: '2', platform: true },
      { row: 2, name: '3', platform: true }
    ],
    trains: []
  },
  {
    id: 'kutna-hora',
    name: 'Hora',
    description: 'Inspirováno skutečnou stanicí – 4 koleje bez přejezdu, couvání úvraťí na město a sever; vlaky ze severu a na sever jezdí jen přes kolej 4.',
    difficulty: 'expert',
    start: '08:00',
    crossings: [],
    north: { rows: [-1] },
    tracks: [
      { row: -1, name: '4', platform: true },
      { row: 0, name: '1', platform: true },
      { row: 1, name: '2', platform: true },
      { row: 2, name: '3', platform: true }
    ],
    trains: []
  },
  {
    id: 'krizov',
    name: 'Křížov',
    description: 'Dvě tratě – hlavní Z–V se stanicí a druhá S–J, která hlavní kolej kříží v úrovni na východním zhlaví. Křížení smí v jednu chvíli obsadit jen jedna cesta.',
    difficulty: 'expert',
    start: '08:00',
    crossings: [],
    line: true,
    tracks: [
      { row: -1, name: '4', platform: false },
      { row: 0, name: '1', platform: true },
      { row: 1, name: '2', platform: true },
      { row: 2, name: '3', platform: true }
    ],
    trains: []
  }
];
