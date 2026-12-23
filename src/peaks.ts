import type { Checkpoint, Peak } from './types';
import { EIGHT_THOUSANDERS } from './himalaya';

/* Each mountain: silhouette + snow + shading (art), 3 route segments, 4 checkpoints, palette.
   Altitudes are real (Fuji stations and Kilimanjaro camps are typical, approximate values).
   Coordinates are in the 1330x745 SVG scene of index.html. */
const art = (d: string, snow: string, lines: string, shade: string): string =>`<path id="mtnShape" d="${d}" fill="url(#mtn)"/><g clip-path="url(#mclip)">${snow}<path d="${lines}" stroke="#424650" stroke-width="1.6" fill="none"/></g>${shade}<path id="mtnLine" d="${d.replace(' Z','')}" fill="none" stroke="#424650" stroke-width="2" stroke-linejoin="round"/>`;
const cp = (n: string, a: number, x: number, y: number): Checkpoint => ({ n, a, x, y, lx: -16, ly: -2 });
const SH = 'fill="#1c2029" opacity=".62"';
export const PEAKS: Peak[] = [
 {id:'matterhorn',name:'Matterhorn',art:null,m0:'#6f7587',m1:'#454a59',sky:'#52607a',trees:'spruce',
  cp:[cp('Zermatt',1608,560,574),cp('Hörnli Hut',3260,700,284),cp('Solvay Hut',4003,826,154),cp('Matterhorn',4478,872,72)],
  route:['M560,574 C600,540 520,480 600,430 C650,400 640,330 700,284','M700,284 C765,272 705,228 785,208 C815,198 800,170 826,154','M826,154 C846,146 852,128 860,112 C866,100 868,84 872,72']},
 {id:'montblanc',name:'Mont Blanc',m0:'#8a91a6',m1:'#565d75',sky:'#5b6b8c',trees:'spruce',
  art:art('M40,588 C220,560 360,500 470,440 C560,392 620,350 690,300 L740,262 L752,238 L764,252 L778,222 L790,238 L806,205 C830,170 842,140 868,122 C880,114 890,112 898,112 C928,110 952,130 974,156 C1010,200 1050,250 1100,300 C1160,360 1230,430 1330,490 L2000,588 Z',
   '<path d="M300,40 H1200 V330 L1150,318 L1100,335 L1040,310 L990,332 L930,305 L880,330 L820,312 L770,340 L720,320 L660,345 L600,330 L540,360 L480,345 L400,370 L300,350Z" fill="#EBEBF0" opacity=".9"/>',
   'M880,120 C860,200 820,260 780,330 M920,130 C930,230 960,320 1010,400 M830,190 C800,260 760,330 700,380',
   `<path d="M898,112 C915,220 960,330 1000,400 C1030,470 1050,530 1060,588 L2000,588 L1330,490 C1230,430 1160,360 1100,300 C1050,250 1010,200 974,156 C952,130 928,110 898,112Z" ${SH}/><path d="M898,112 C915,220 960,330 1000,400 C1030,470 1050,530 1060,588 L2000,588 L1330,490 C1230,430 1160,360 1100,300 C1050,250 1010,200 974,156 C952,130 928,110 898,112Z" fill="url(#hatch)" opacity=".55" stroke="#424650" stroke-width="1.5"/>`),
  cp:[cp('Chamonix',1035,560,574),cp('Tête Rousse',3167,700,313),cp('Goûter Hut',3835,800,246),cp('Mont Blanc',4806,896,118)],
  route:['M560,574 C610,545 540,490 610,450 C660,420 650,350 700,313','M700,313 C760,300 735,270 800,246','M800,246 C835,225 830,190 862,156 C876,140 886,126 896,118']},
 {id:'fuji',name:'Mt Fuji',m0:'#6e6f93',m1:'#403f63',sky:'#6b5f86',trees:'spruce',
  art:art('M200,588 C310,556 440,500 560,424 C690,340 790,235 842,160 L856,150 L870,154 L884,150 L898,160 C950,235 1050,340 1180,424 C1300,500 1430,556 1540,588 L2000,588 Z',
   '<path d="M600,100 H1140 V268 L1090,300 L1060,262 L1020,310 L990,270 L950,318 L920,276 L890,330 L860,280 L830,326 L800,270 L770,316 L740,262 L700,300 L660,262 L620,290Z" fill="#EBEBF0" opacity=".92"/>',
   'M850,170 C820,260 760,350 640,440 M862,170 C850,280 820,380 760,480 M880,168 C900,270 940,380 1010,470 M870,166 C890,250 900,330 930,420',
   '<path d="M870,154 L884,150 L898,160 C950,235 1050,340 1180,424 C1300,500 1430,556 1540,588 L870,588Z" fill="url(#shG)"/>'),
  cp:[cp('5th Station',2305,600,452),cp('7th Station',2700,722,372),cp('8th Station',3250,792,268),cp('Mt Fuji',3776,856,166)],
  route:['M600,452 L690,436 L640,418 L730,402 L684,384 L722,372','M722,372 L790,356 L748,336 L808,320 L776,298 L816,284 L792,268','M792,268 L836,250 L810,232 L848,214 L832,196 L860,182 L856,166']},
 {id:'kilimanjaro',name:'Kilimanjaro',m0:'#7b716c',m1:'#4a4340',sky:'#7a6b66',trees:'acacia',
  art:art('M100,588 C300,570 520,520 680,420 C760,372 800,320 820,262 C830,232 850,210 880,204 L920,200 L960,206 L1000,198 C1030,198 1050,226 1068,268 C1090,330 1150,400 1260,470 C1340,520 1460,568 1620,588 L2000,588 Z',
   '<path d="M820,170 H1090 V250 L1060,262 L1030,236 L1000,268 L970,238 L940,270 L910,240 L880,266 L850,244 L826,262Z" fill="#EBEBF0" opacity=".92"/><path d="M900,240 C890,280 880,320 870,350 M960,240 C965,290 970,330 975,360 M1030,236 C1040,280 1050,320 1070,350" stroke="#EBEBF0" stroke-width="5" stroke-linecap="round" opacity=".6" fill="none"/>',
   'M860,230 C840,330 780,420 700,480 M900,214 C890,320 860,420 820,520 M1000,210 C1010,320 1050,420 1120,520',
   '<path d="M960,206 L1000,198 C1030,198 1050,226 1068,268 C1090,330 1150,400 1260,470 C1340,520 1460,568 1620,588 L960,588Z" fill="url(#shG)"/>'),
  cp:[cp('Machame Gate',1640,480,574),cp('Shira Camp',3850,770,392),cp('Barafu Camp',4670,850,306),cp('Uhuru Peak',5895,996,212)],
  route:['M480,574 C540,540 640,520 700,450 C720,425 745,410 770,392','M770,392 C800,384 810,334 850,306','M850,306 C900,292 930,262 960,236 C975,224 985,216 996,212']},
 ...EIGHT_THOUSANDERS,
];
