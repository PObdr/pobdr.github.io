export const STATIONS = [
  {
    id: 'lipova',
    name: 'Lipová',
    description: 'Lehká – 3 koleje, přejezd na východním zhlaví.',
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
    id: 'uzlov',
    name: 'Uzlov',
    description: 'Těžká – 5 koleji, dvě křižování osobních vlaků, rychlíky a expres, 2 přejezdy.',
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
  }
];
