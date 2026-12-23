import type { Checkpoint, Peak } from './types';

/* The 14 eight-thousanders, lowest to highest (they unlock in this order, so Everest comes last).
   Each one is described by its skyline; snow, gullies, the shaded flank and the route are derived from it.
   Summit altitudes are the commonly quoted ones; camp altitudes are typical, approximate values.
   Coordinates are in the 1330x745 SVG scene of index.html. */
type Pt = [x: number, y: number];
type Stop = [name: string, altitude: number, x: number, y: number];

interface Spec {
  id: string;
  name: string;
  /** m0, m1 (rock gradient) and sky (horizon glow) */
  colors: [string, string, string];
  /** y of the snow line (bigger = more snow); keep it under ~320 so the snow stays clear of the HUD buttons */
  snow: number;
  /** left to right; the highest point is the summit */
  skyline: Pt[];
  cp: [Stop, Stop, Stop, Stop];
}

const path = (pts: Pt[]): string => 'M' + pts.map((p) => p.join(',')).join(' L');

function draw({ skyline, snow }: Spec): string {
  const top = skyline.reduce((best, p, i) => (p[1] < skyline[best][1] ? i : best), 0);
  const [tx, ty] = skyline[top];
  const outline = path(skyline);

  // jagged lower edge of the snow
  let edge = '';
  for (let x = 1500, i = 0; x >= 100; x -= 50, i++) edge += ` L${x},${snow + (i % 2 ? 24 : -14) + ((i * 37) % 23)}`;

  // two gullies below every top of the skyline
  const gullies = skyline
    .filter((p, i) => i > 0 && i < skyline.length - 1 && p[1] < skyline[i - 1][1] && p[1] < skyline[i + 1][1])
    .map(
      ([x, y]) =>
        `M${x - 6},${y + 16} C${x - 18},${y + 80} ${x - 60},${y + 130} ${x - 84},${y + 215} ` +
        `M${x + 5},${y + 24} C${x + 4},${y + 100} ${x + 38},${y + 170} ${x + 50},${y + 270}`,
    )
    .join(' ');

  // the flank away from the light: from the summit down a broken rib, then back along the skyline
  const rib: Pt[] = [
    [tx + 22, ty + 90],
    [tx + 12, ty + 150],
    [tx + 58, ty + 250],
    [tx + 72, ty + 350],
    [tx + 130, 588],
  ];
  const shade = path([[tx, ty], ...rib, ...skyline.slice(top + 1).reverse()]) + ' Z';

  return (
    `<path id="mtnShape" d="${outline} Z" fill="url(#mtn)"/><g clip-path="url(#mclip)">` +
    `<path d="M1500,0${edge} L100,0Z" fill="#EBEBF0" opacity=".88"/>` +
    `<path d="${gullies}" stroke="#424650" stroke-width="1.6" fill="none"/></g>` +
    `<path d="${shade}" fill="#1c2029" opacity=".62"/>` +
    `<path d="${shade}" fill="url(#hatch)" opacity=".55" stroke="#424650" stroke-width="1.5"/>` +
    `<path id="mtnLine" d="${outline}" fill="none" stroke="#424650" stroke-width="2" stroke-linejoin="round"/>`
  );
}

/** A gently winding path between two checkpoints. */
const leg = (a: Checkpoint, b: Checkpoint): string => {
  const dx = b.x - a.x,
    dy = b.y - a.y;
  return `M${a.x},${a.y} C${a.x + dx * 0.55},${a.y + dy * 0.2} ${a.x + dx * 0.4},${a.y + dy * 0.75} ${b.x},${b.y}`;
};

const SPECS: Spec[] = [
  {
    id: 'shishapangma',
    name: 'Shishapangma',
    colors: ['#8b8794', '#57525f', '#6d6a80'],
    snow: 305,
    // prettier-ignore
    skyline: [[40,588],[230,520],[380,440],[520,380],[600,318],[660,300],[720,232],[770,196],[800,204],[850,132],[876,108],[906,130],[950,126],[990,160],[1040,172],[1090,232],[1160,270],[1230,350],[1340,430],[1500,520],[2000,588]],
    cp: [
      ['Base Camp', 5000, 560, 574],
      ['Camp 1', 6400, 706, 350],
      ['Camp 3', 7400, 806, 240],
      ['Shishapangma', 8027, 876, 114],
    ],
  },
  {
    id: 'gasherbrum2',
    name: 'Gasherbrum II',
    colors: ['#8a7f7c', '#544b4e', '#75687a'],
    snow: 285,
    // prettier-ignore
    skyline: [[40,588],[260,530],[420,452],[560,384],[640,330],[700,276],[752,246],[800,180],[846,112],[872,74],[900,108],[940,170],[985,222],[1030,250],[1080,320],[1170,380],[1290,470],[1450,540],[2000,588]],
    cp: [
      ['Base Camp', 5150, 560, 574],
      ['Camp 1', 5900, 716, 376],
      ['Camp 3', 7000, 816, 230],
      ['Gasherbrum II', 8035, 872, 80],
    ],
  },
  {
    id: 'broadpeak',
    name: 'Broad Peak',
    colors: ['#81838f', '#4d505e', '#66708a'],
    snow: 295,
    // prettier-ignore
    skyline: [[40,588],[220,520],[380,430],[500,350],[580,290],[640,226],[676,196],[706,214],[736,228],[776,158],[800,142],[826,166],[850,172],[884,122],[910,100],[944,118],[990,126],[1030,170],[1090,250],[1170,340],[1290,440],[1450,530],[2000,588]],
    cp: [
      ['Base Camp', 4900, 560, 574],
      ['Camp 2', 6200, 720, 380],
      ['Camp 3', 7100, 840, 236],
      ['Broad Peak', 8051, 910, 106],
    ],
  },
  {
    id: 'gasherbrum1',
    name: 'Gasherbrum I',
    colors: ['#7f7a86', '#4b4754', '#6b6480'],
    snow: 280,
    // prettier-ignore
    skyline: [[40,588],[240,540],[400,470],[520,420],[610,372],[680,300],[724,282],[764,216],[800,190],[838,116],[866,70],[884,84],[920,150],[972,176],[1010,196],[1060,280],[1140,340],[1240,440],[1400,530],[2000,588]],
    cp: [
      ['Base Camp', 5100, 560, 574],
      ['Camp 2', 6400, 716, 376],
      ['Camp 3', 7100, 808, 246],
      ['Gasherbrum I', 8080, 866, 76],
    ],
  },
  {
    id: 'annapurna',
    name: 'Annapurna',
    colors: ['#8d8a99', '#555468', '#7d6f86'],
    snow: 315,
    // prettier-ignore
    skyline: [[40,588],[200,500],[330,410],[440,360],[540,290],[610,262],[660,230],[720,222],[770,170],[806,160],[850,112],[884,98],[920,124],[970,120],[1010,150],[1070,146],[1120,190],[1180,230],[1250,320],[1360,420],[1500,520],[2000,588]],
    cp: [
      ['Base Camp', 4200, 560, 574],
      ['Camp 2', 5600, 716, 366],
      ['Camp 3', 6500, 816, 240],
      ['Annapurna', 8091, 884, 104],
    ],
  },
  {
    id: 'nangaparbat',
    name: 'Nanga Parbat',
    colors: ['#85817f', '#4c4a50', '#6f7488'],
    snow: 300,
    // prettier-ignore
    skyline: [[40,588],[180,510],[320,440],[440,350],[540,300],[620,246],[690,204],[740,186],[790,130],[830,96],[856,78],[890,100],[920,140],[980,150],[1040,142],[1080,168],[1130,240],[1220,320],[1320,430],[1470,530],[2000,588]],
    cp: [
      ['Base Camp', 4200, 560, 574],
      ['Camp 2', 6100, 704, 350],
      ['Camp 4', 7200, 796, 214],
      ['Nanga Parbat', 8126, 856, 84],
    ],
  },
  {
    id: 'manaslu',
    name: 'Manaslu',
    colors: ['#8c8fa3', '#555a72', '#7a6f90'],
    snow: 310,
    // prettier-ignore
    skyline: [[40,588],[240,530],[400,460],[520,390],[610,330],[680,262],[740,226],[790,160],[830,100],[852,82],[880,112],[908,158],[930,122],[946,104],[962,130],[990,200],[1050,270],[1130,350],[1250,450],[1420,540],[2000,588]],
    cp: [
      ['Samagaon', 3530, 560, 574],
      ['Base Camp', 4800, 700, 370],
      ['Camp 3', 6800, 796, 230],
      ['Manaslu', 8163, 852, 88],
    ],
  },
  {
    id: 'dhaulagiri',
    name: 'Dhaulagiri',
    colors: ['#8f93a5', '#585d70', '#86727c'],
    snow: 305,
    // prettier-ignore
    skyline: [[40,588],[200,540],[340,480],[470,400],[570,336],[650,280],[720,240],[770,190],[820,128],[856,92],[880,80],[908,94],[946,140],[1000,196],[1070,240],[1130,300],[1220,370],[1330,460],[1480,540],[2000,588]],
    cp: [
      ['Base Camp', 4750, 560, 574],
      ['Camp 1', 5700, 712, 360],
      ['Camp 3', 7300, 818, 214],
      ['Dhaulagiri', 8167, 880, 86],
    ],
  },
  {
    id: 'choyu',
    name: 'Cho Oyu',
    colors: ['#8a8d98', '#565967', '#5f7390'],
    snow: 320,
    // prettier-ignore
    skyline: [[40,588],[200,530],[340,450],[470,380],[570,310],[650,256],[710,206],[760,160],[800,128],[850,108],[890,100],[940,106],[990,122],[1030,160],[1080,240],[1150,320],[1250,420],[1400,520],[2000,588]],
    cp: [
      ['Advanced Base', 5700, 560, 574],
      ['Camp 1', 6400, 710, 350],
      ['Camp 2', 7100, 806, 222],
      ['Cho Oyu', 8188, 890, 106],
    ],
  },
  {
    id: 'makalu',
    name: 'Makalu',
    colors: ['#8a7873', '#524748', '#80697a'],
    snow: 250,
    // prettier-ignore
    skyline: [[40,588],[260,540],[420,470],[540,410],[620,350],[690,290],[736,232],[790,170],[830,110],[864,60],[890,100],[912,160],[950,220],[1000,260],[1050,230],[1090,206],[1130,250],[1200,340],[1300,440],[1450,530],[2000,588]],
    cp: [
      ['Advanced Base', 5700, 560, 574],
      ['Camp 2', 6600, 716, 370],
      ['Makalu La', 7400, 806, 234],
      ['Makalu', 8485, 864, 66],
    ],
  },
  {
    id: 'lhotse',
    name: 'Lhotse',
    colors: ['#7d7b85', '#494853', '#66708c'],
    snow: 280,
    // prettier-ignore
    skyline: [[40,588],[200,500],[340,420],[460,350],[560,310],[640,262],[700,240],[750,200],[790,176],[820,130],[850,84],[866,72],[884,96],[910,134],[936,122],[960,140],[990,130],[1020,156],[1060,148],[1100,190],[1160,270],[1260,380],[1400,500],[2000,588]],
    cp: [
      ['Base Camp', 5364, 560, 574],
      ['Camp 2', 6400, 716, 366],
      ['Camp 4', 7800, 812, 226],
      ['Lhotse', 8516, 866, 78],
    ],
  },
  {
    id: 'kangchenjunga',
    name: 'Kangchenjunga',
    colors: ['#918b9c', '#5a5468', '#8f7180'],
    snow: 315,
    // prettier-ignore
    skyline: [[40,588],[180,500],[320,410],[450,330],[550,270],[620,220],[660,186],[690,206],[730,200],[770,140],[796,118],[820,138],[850,104],[876,82],[900,110],[926,98],[950,122],[980,104],[1010,140],[1070,220],[1150,310],[1270,430],[1430,530],[2000,588]],
    cp: [
      ['Base Camp', 5500, 560, 574],
      ['Camp 2', 6400, 716, 360],
      ['Camp 4', 7500, 816, 226],
      ['Kangchenjunga', 8586, 876, 88],
    ],
  },
  {
    id: 'k2',
    name: 'K2',
    colors: ['#797c88', '#454854', '#5a6a88'],
    snow: 265,
    // prettier-ignore
    skyline: [[40,588],[260,560],[430,500],[560,440],[640,380],[700,310],[744,252],[780,190],[810,168],[836,112],[858,66],[870,50],[884,66],[910,122],[944,176],[972,200],[1010,270],[1060,340],[1130,410],[1240,490],[1400,550],[2000,588]],
    cp: [
      ['Base Camp', 5150, 560, 574],
      ["House's Chimney", 6600, 756, 330],
      ['Bottleneck', 8200, 846, 150],
      ['K2', 8611, 870, 56],
    ],
  },
  {
    id: 'everest',
    name: 'Mount Everest',
    colors: ['#7c7a80', '#47464e', '#8a7482'],
    snow: 275,
    // prettier-ignore
    skyline: [[40,588],[180,520],[320,440],[440,370],[540,320],[600,262],[650,236],[710,230],[760,190],[806,138],[846,84],[868,58],[886,72],[900,68],[930,120],[970,190],[1010,236],[1050,220],[1090,170],[1116,144],[1140,180],[1180,230],[1260,340],[1380,450],[1520,540],[2000,588]],
    cp: [
      ['Base Camp', 5364, 560, 574],
      ['Camp 2', 6400, 800, 390],
      ['South Col', 7906, 1002, 262],
      ['Mount Everest', 8849, 868, 64],
    ],
  },
];

export const EIGHT_THOUSANDERS: Peak[] = SPECS.map((s) => {
  const cp = s.cp.map(([n, a, x, y]): Checkpoint => ({ n, a, x, y, lx: -16, ly: -2 }));
  const [m0, m1, sky] = s.colors;
  return {
    id: s.id,
    name: s.name,
    art: draw(s),
    m0,
    m1,
    sky,
    trees: 'none', // base camps are above the tree line
    cp,
    route: [leg(cp[0], cp[1]), leg(cp[1], cp[2]), leg(cp[2], cp[3])],
  };
});
