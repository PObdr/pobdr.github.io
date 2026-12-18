export const STATIONS = [
  {
    id: 'lipova',
    name: 'Lipová',
    description: 'Lehčí – 3 koleje, přejezd na východním zhlaví.',
    start: '07:56',
    crossings: ['E'],
    tracks: [
      { row: 0, name: '1', platform: false },
      { row: 1, name: '2', platform: true },
      { row: 2, name: '3', platform: true }
    ],
    trains: [
      { no: 'Os 4501', kind: 'Os', side: 'W', time: '08:00', dwell: 1, stop: true, plan: '2' },
      { no: 'Os 4502', kind: 'Os', side: 'E', time: '08:03', dwell: 1, stop: true, plan: '3' },
      { no: 'R 641', kind: 'R', side: 'W', time: '08:06', dwell: 0, stop: false, plan: '1' },
      { no: 'Os 4503', kind: 'Os', side: 'W', time: '08:10', dwell: 2, stop: true, plan: '2' },
      { no: 'Nex 51101', kind: 'Nex', side: 'E', time: '08:12', dwell: 0, stop: false, plan: '1' },
      { no: 'Os 4504', kind: 'Os', side: 'E', time: '08:15', dwell: 1, stop: true, plan: '3' },
      { no: 'Sp 1721', kind: 'Sp', side: 'W', time: '08:19', dwell: 1, stop: true, plan: '2' },
      { no: 'Ex 551', kind: 'Ex', side: 'E', time: '08:22', dwell: 0, stop: false, plan: '1' },
      { no: 'Os 4505', kind: 'Os', side: 'W', time: '08:26', dwell: 2, stop: true, plan: '3' },
      { no: 'Os 4506', kind: 'Os', side: 'E', time: '08:28', dwell: 1, stop: true, plan: '2' },
      { no: 'R 643', kind: 'R', side: 'W', time: '08:33', dwell: 0, stop: false, plan: '1' }
    ]
  },
  {
    id: 'zahradky',
    name: 'Zahrádky',
    description: 'Lehčí – 3 koleje, přejezd na západním zhlaví, klidný místní provoz.',
    start: '07:58',
    crossings: ['W'],
    tracks: [
      { row: 0, name: '1', platform: false },
      { row: 1, name: '2', platform: true },
      { row: 2, name: '3', platform: true }
    ],
    trains: [
      { no: 'Os 4601', kind: 'Os', side: 'W', time: '08:01', dwell: 1, stop: true, plan: '2' },
      { no: 'Os 4602', kind: 'Os', side: 'E', time: '08:04', dwell: 1, stop: true, plan: '3' },
      { no: 'Nex 53101', kind: 'Nex', side: 'W', time: '08:08', dwell: 0, stop: false, plan: '1' },
      { no: 'Os 4603', kind: 'Os', side: 'E', time: '08:11', dwell: 2, stop: true, plan: '2' },
      { no: 'Sp 1731', kind: 'Sp', side: 'W', time: '08:15', dwell: 1, stop: true, plan: '3' },
      { no: 'R 661', kind: 'R', side: 'E', time: '08:19', dwell: 1, stop: true, plan: '2' },
      { no: 'Os 4604', kind: 'Os', side: 'W', time: '08:22', dwell: 2, stop: true, plan: '3' },
      { no: 'Ex 541', kind: 'Ex', side: 'E', time: '08:26', dwell: 0, stop: false, plan: '1' },
      { no: 'Os 4605', kind: 'Os', side: 'W', time: '08:29', dwell: 1, stop: true, plan: '2' },
      { no: 'Os 4606', kind: 'Os', side: 'E', time: '08:32', dwell: 1, stop: true, plan: '3' },
      { no: 'Nex 53102', kind: 'Nex', side: 'E', time: '08:36', dwell: 0, stop: false, plan: '1' }
    ]
  },
  {
    id: 'ledce',
    name: 'Ledce',
    description: 'Lehčí – 3 koleje bez přejezdu, jen nástupiště a průjezdy.',
    start: '08:00',
    crossings: [],
    tracks: [
      { row: 0, name: '1', platform: false },
      { row: 1, name: '2', platform: true },
      { row: 2, name: '3', platform: true }
    ],
    trains: [
      { no: 'Os 4701', kind: 'Os', side: 'W', time: '08:03', dwell: 2, stop: true, plan: '2' },
      { no: 'Os 4702', kind: 'Os', side: 'E', time: '08:05', dwell: 2, stop: true, plan: '3' },
      { no: 'Ex 542', kind: 'Ex', side: 'W', time: '08:10', dwell: 0, stop: false, plan: '1' },
      { no: 'Nex 53201', kind: 'Nex', side: 'E', time: '08:13', dwell: 0, stop: false, plan: '1' },
      { no: 'Sp 1741', kind: 'Sp', side: 'E', time: '08:17', dwell: 1, stop: true, plan: '2' },
      { no: 'Os 4703', kind: 'Os', side: 'W', time: '08:20', dwell: 2, stop: true, plan: '3' },
      { no: 'R 662', kind: 'R', side: 'W', time: '08:24', dwell: 1, stop: true, plan: '2' },
      { no: 'Os 4704', kind: 'Os', side: 'E', time: '08:27', dwell: 2, stop: true, plan: '3' },
      { no: 'Nex 53202', kind: 'Nex', side: 'W', time: '08:31', dwell: 0, stop: false, plan: '1' },
      { no: 'Os 4705', kind: 'Os', side: 'W', time: '08:34', dwell: 2, stop: true, plan: '2' },
      { no: 'Os 4706', kind: 'Os', side: 'E', time: '08:36', dwell: 2, stop: true, plan: '3' }
    ]
  },
  {
    id: 'stredov',
    name: 'Středov',
    description: 'Střední – 4 koleje, křižování osobních vlaků, průjezdy nákladních a expresu, 2 přejezdy.',
    start: '07:58',
    crossings: ['W', 'E'],
    tracks: [
      { row: -1, name: '4', platform: false },
      { row: 0, name: '1', platform: true },
      { row: 1, name: '2', platform: true },
      { row: 2, name: '3', platform: true }
    ],
    trains: [
      { no: 'Os 5101', kind: 'Os', side: 'W', time: '08:05', dwell: 3, stop: true, plan: '2' },
      { no: 'Os 5102', kind: 'Os', side: 'E', time: '08:07', dwell: 2, stop: true, plan: '3' },
      { no: 'Nex 52201', kind: 'Nex', side: 'W', time: '08:15', dwell: 0, stop: false, plan: '1' },
      { no: 'Sp 1811', kind: 'Sp', side: 'E', time: '08:23', dwell: 1, stop: true, plan: '1' },
      { no: 'Ex 531', kind: 'Ex', side: 'W', time: '08:31', dwell: 0, stop: false, plan: '1' },
      { no: 'Nex 52202', kind: 'Nex', side: 'E', time: '08:37', dwell: 0, stop: false, plan: '1' },
      { no: 'R 645', kind: 'R', side: 'W', time: '08:41', dwell: 1, stop: true, plan: '1' }
    ]
  },
  {
    id: 'brodec',
    name: 'Brodec',
    description: 'Křižovací výhybna – 4 koleje bez přejezdu, hustý provoz, častá křižování osobních vlaků.',
    start: '08:00',
    crossings: [],
    tracks: [
      { row: -1, name: '4', platform: false },
      { row: 0, name: '1', platform: true },
      { row: 1, name: '2', platform: true },
      { row: 2, name: '3', platform: true }
    ],
    trains: [
      { no: 'Os 7101', kind: 'Os', side: 'W', time: '08:04', dwell: 2, stop: true, plan: '2' },
      { no: 'Os 7102', kind: 'Os', side: 'E', time: '08:06', dwell: 2, stop: true, plan: '3' },
      { no: 'R 701', kind: 'R', side: 'W', time: '08:11', dwell: 1, stop: true, plan: '1' },
      { no: 'Nex 70101', kind: 'Nex', side: 'E', time: '08:15', dwell: 0, stop: false, plan: '1' },
      { no: 'Os 7103', kind: 'Os', side: 'E', time: '08:18', dwell: 2, stop: true, plan: '2' },
      { no: 'Os 7104', kind: 'Os', side: 'W', time: '08:20', dwell: 2, stop: true, plan: '3' },
      { no: 'Ex 571', kind: 'Ex', side: 'W', time: '08:23', dwell: 0, stop: false, plan: '1' },
      { no: 'Sp 2011', kind: 'Sp', side: 'E', time: '08:27', dwell: 1, stop: true, plan: '1' },
      { no: 'Os 7105', kind: 'Os', side: 'W', time: '08:30', dwell: 2, stop: true, plan: '2' },
      { no: 'Os 7106', kind: 'Os', side: 'E', time: '08:32', dwell: 2, stop: true, plan: '3' },
      { no: 'Nex 70102', kind: 'Nex', side: 'W', time: '08:37', dwell: 0, stop: false, plan: '1' },
      { no: 'R 703', kind: 'R', side: 'E', time: '08:41', dwell: 1, stop: true, plan: '1' }
    ]
  },
  {
    id: 'sedlec',
    name: 'Sedlec',
    description: 'Střední – 4 koleje, přejezd na východním zhlaví, střídající se osobní vlaky a rychlíky na hlavní koleji.',
    start: '08:00',
    crossings: ['E'],
    tracks: [
      { row: -1, name: '4', platform: false },
      { row: 0, name: '1', platform: true },
      { row: 1, name: '2', platform: true },
      { row: 2, name: '3', platform: true }
    ],
    trains: [
      { no: 'Os 7201', kind: 'Os', side: 'W', time: '08:04', dwell: 2, stop: true, plan: '2' },
      { no: 'Os 7202', kind: 'Os', side: 'E', time: '08:06', dwell: 2, stop: true, plan: '3' },
      { no: 'Nex 74101', kind: 'Nex', side: 'W', time: '08:10', dwell: 0, stop: false, plan: '1' },
      { no: 'R 711', kind: 'R', side: 'E', time: '08:14', dwell: 1, stop: true, plan: '1' },
      { no: 'Sp 2021', kind: 'Sp', side: 'W', time: '08:18', dwell: 1, stop: true, plan: '2' },
      { no: 'Os 7203', kind: 'Os', side: 'E', time: '08:20', dwell: 2, stop: true, plan: '3' },
      { no: 'Ex 581', kind: 'Ex', side: 'E', time: '08:25', dwell: 0, stop: false, plan: '1' },
      { no: 'Os 7204', kind: 'Os', side: 'W', time: '08:28', dwell: 2, stop: true, plan: '2' },
      { no: 'Os 7205', kind: 'Os', side: 'E', time: '08:30', dwell: 2, stop: true, plan: '3' },
      { no: 'Nex 74102', kind: 'Nex', side: 'E', time: '08:35', dwell: 0, stop: false, plan: '1' },
      { no: 'R 713', kind: 'R', side: 'W', time: '08:39', dwell: 1, stop: true, plan: '1' }
    ]
  },
  {
    id: 'uzlov',
    name: 'Uzlov',
    description: 'Těžká – 5 kolejí, dvě křižování osobních vlaků, rychlíky a expres, 2 přejezdy.',
    start: '07:58',
    crossings: ['W', 'E'],
    tracks: [
      { row: -2, name: '5', platform: false },
      { row: -1, name: '4', platform: true },
      { row: 0, name: '1', platform: true },
      { row: 1, name: '2', platform: true },
      { row: 2, name: '3', platform: true }
    ],
    trains: [
      { no: 'Os 6101', kind: 'Os', side: 'W', time: '08:05', dwell: 2, stop: true, plan: '2' },
      { no: 'Os 6102', kind: 'Os', side: 'E', time: '08:07', dwell: 2, stop: true, plan: '4' },
      { no: 'Nex 61501', kind: 'Nex', side: 'W', time: '08:13', dwell: 0, stop: false, plan: '1' },
      { no: 'R 651', kind: 'R', side: 'E', time: '08:17', dwell: 1, stop: true, plan: '1' },
      { no: 'Sp 1901', kind: 'Sp', side: 'W', time: '08:22', dwell: 1, stop: true, plan: '2' },
      { no: 'Ex 561', kind: 'Ex', side: 'E', time: '08:27', dwell: 0, stop: false, plan: '1' },
      { no: 'Os 6103', kind: 'Os', side: 'W', time: '08:31', dwell: 2, stop: true, plan: '3' },
      { no: 'Os 6104', kind: 'Os', side: 'E', time: '08:33', dwell: 2, stop: true, plan: '4' },
      { no: 'Nex 61502', kind: 'Nex', side: 'W', time: '08:39', dwell: 0, stop: false, plan: '1' },
      { no: 'R 653', kind: 'R', side: 'E', time: '08:43', dwell: 1, stop: true, plan: '1' }
    ]
  },
  {
    id: 'rozcesti',
    name: 'Rozcestí',
    description: 'Těžká – 5 kolejí, přejezd na západním zhlaví, hustý sled osobních vlaků, rychlíků a průjezdů.',
    start: '08:00',
    crossings: ['W'],
    tracks: [
      { row: -2, name: '5', platform: false },
      { row: -1, name: '4', platform: true },
      { row: 0, name: '1', platform: true },
      { row: 1, name: '2', platform: true },
      { row: 2, name: '3', platform: true }
    ],
    trains: [
      { no: 'Os 6201', kind: 'Os', side: 'W', time: '08:04', dwell: 2, stop: true, plan: '2' },
      { no: 'Os 6202', kind: 'Os', side: 'E', time: '08:06', dwell: 2, stop: true, plan: '4' },
      { no: 'Nex 63501', kind: 'Nex', side: 'E', time: '08:10', dwell: 0, stop: false, plan: '1' },
      { no: 'Sp 1911', kind: 'Sp', side: 'W', time: '08:13', dwell: 1, stop: true, plan: '3' },
      { no: 'R 671', kind: 'R', side: 'E', time: '08:16', dwell: 1, stop: true, plan: '1' },
      { no: 'Os 6203', kind: 'Os', side: 'W', time: '08:20', dwell: 2, stop: true, plan: '2' },
      { no: 'Ex 563', kind: 'Ex', side: 'E', time: '08:24', dwell: 0, stop: false, plan: '1' },
      { no: 'Os 6204', kind: 'Os', side: 'E', time: '08:26', dwell: 2, stop: true, plan: '4' },
      { no: 'Os 6205', kind: 'Os', side: 'W', time: '08:29', dwell: 2, stop: true, plan: '3' },
      { no: 'Nex 63502', kind: 'Nex', side: 'W', time: '08:33', dwell: 0, stop: false, plan: '1' },
      { no: 'R 673', kind: 'R', side: 'E', time: '08:37', dwell: 1, stop: true, plan: '1' },
      { no: 'Os 6206', kind: 'Os', side: 'E', time: '08:40', dwell: 2, stop: true, plan: '2' }
    ]
  },
  {
    id: 'kutna-hora',
    name: 'Kutná Hora hl. n.',
    description: 'Inspirováno Kutnou Horou – 4 koleje bez přejezdu, couvání úvraťí na město a sever; vlaky ze severu a na sever jezdí jen přes kolej 4.',
    start: '08:00',
    crossings: [],
    north: { rows: [-1] },
    tracks: [
      { row: -1, name: '4', platform: true },
      { row: 0, name: '1', platform: true },
      { row: 1, name: '2', platform: true },
      { row: 2, name: '3', platform: true }
    ],
    trains: [
      { no: 'Os 19271', kind: 'Os', side: 'W', to: 'W', time: '08:05', dwell: 3, stop: true, plan: '3' },
      { no: 'Os 5918', kind: 'Os', side: 'E', to: 'W', time: '08:08', dwell: 2, stop: true, plan: '1' },
      { no: 'Os 5931', kind: 'Os', side: 'N', to: 'W', time: '08:11', dwell: 2, stop: true, plan: '4' },
      { no: 'Os 5917', kind: 'Os', side: 'W', to: 'E', time: '08:13', dwell: 1, stop: true, plan: '2' },
      { no: 'Nex 52301', kind: 'Nex', side: 'E', to: 'W', time: '08:17', dwell: 0, stop: false, plan: '1' },
      { no: 'Os 19273', kind: 'Os', side: 'W', to: 'W', time: '08:21', dwell: 3, stop: true, plan: '3' },
      { no: 'Os 5936', kind: 'Os', side: 'E', to: 'N', time: '08:23', dwell: 2, stop: true, plan: '4' },
      { no: 'R 761', kind: 'R', side: 'W', to: 'E', time: '08:27', dwell: 1, stop: true, plan: '1' },
      { no: 'Os 5920', kind: 'Os', side: 'E', to: 'W', time: '08:29', dwell: 2, stop: true, plan: '2' },
      { no: 'Os 5937', kind: 'Os', side: 'W', to: 'N', time: '08:32', dwell: 2, stop: true, plan: '4' },
      { no: 'Ex 571', kind: 'Ex', side: 'W', to: 'E', time: '08:36', dwell: 0, stop: false, plan: '1' },
      { no: 'Os 19275', kind: 'Os', side: 'W', to: 'W', time: '08:39', dwell: 3, stop: true, plan: '3' },
      { no: 'Os 5933', kind: 'Os', side: 'N', to: 'E', time: '08:42', dwell: 2, stop: true, plan: '4' },
      { no: 'Os 5919', kind: 'Os', side: 'E', to: 'W', time: '08:45', dwell: 2, stop: true, plan: '2' },
      { no: 'Nex 52302', kind: 'Nex', side: 'W', to: 'E', time: '08:49', dwell: 0, stop: false, plan: '1' }
    ]
  },
  {
    id: 'krizov',
    name: 'Křížov',
    description: 'Dvě tratě – hlavní Z–V se stanicí a druhá S–J, která hlavní kolej kříží v úrovni na východním zhlaví. Křížení smí v jednu chvíli obsadit jen jedna cesta.',
    start: '08:00',
    crossings: [],
    line: true,
    tracks: [
      { row: -1, name: '4', platform: false },
      { row: 0, name: '1', platform: true },
      { row: 1, name: '2', platform: true },
      { row: 2, name: '3', platform: true }
    ],
    trains: [
      { no: 'Os 8101', kind: 'Os', side: 'W', time: '08:04', dwell: 2, stop: true, plan: '2' },
      { no: 'Os 8102', kind: 'Os', side: 'E', time: '08:06', dwell: 2, stop: true, plan: '3' },
      { no: 'Os 9101', kind: 'Os', side: 'U', time: '08:09', dwell: 0, stop: false, plan: 'B', line: true },
      { no: 'Nex 80301', kind: 'Nex', side: 'W', time: '08:11', dwell: 0, stop: false, plan: '1' },
      { no: 'Os 8103', kind: 'Os', side: 'E', time: '08:13', dwell: 2, stop: true, plan: '2' },
      { no: 'Os 9102', kind: 'Os', side: 'D', time: '08:15', dwell: 0, stop: false, plan: 'B', line: true },
      { no: 'R 801', kind: 'R', side: 'W', time: '08:17', dwell: 1, stop: true, plan: '1' },
      { no: 'Sp 2101', kind: 'Sp', side: 'E', time: '08:20', dwell: 1, stop: true, plan: '3' },
      { no: 'Nex 90301', kind: 'Nex', side: 'U', time: '08:22', dwell: 0, stop: false, plan: 'B', line: true },
      { no: 'Os 8104', kind: 'Os', side: 'W', time: '08:24', dwell: 2, stop: true, plan: '2' },
      { no: 'Ex 801', kind: 'Ex', side: 'E', time: '08:26', dwell: 0, stop: false, plan: '1' },
      { no: 'Os 9103', kind: 'Os', side: 'U', time: '08:28', dwell: 0, stop: false, plan: 'B', line: true },
      { no: 'Os 8105', kind: 'Os', side: 'E', time: '08:30', dwell: 2, stop: true, plan: '3' },
      { no: 'R 9201', kind: 'R', side: 'D', time: '08:32', dwell: 0, stop: false, plan: 'B', line: true },
      { no: 'Nex 80302', kind: 'Nex', side: 'W', time: '08:34', dwell: 0, stop: false, plan: '1' },
      { no: 'Os 8106', kind: 'Os', side: 'W', time: '08:36', dwell: 2, stop: true, plan: '2' },
      { no: 'Sp 9301', kind: 'Sp', side: 'D', time: '08:38', dwell: 0, stop: false, plan: 'B', line: true },
      { no: 'Ex 802', kind: 'Ex', side: 'E', time: '08:41', dwell: 0, stop: false, plan: '1' }
    ]
  }
];
