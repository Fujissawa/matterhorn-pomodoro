import type { Checkpoint, Peak } from './types';
import { $, svg } from './dom';
import { PEAKS } from './peaks';
import { cfg, saveConfig } from './config';
import { fmt } from './util';

/** The mountain currently on screen: its checkpoints, altitude range and measured route segments. */
export const route: { cp: Checkpoint[]; a0: number; a1: number; segs: Array<{ p: SVGPathElement; len: number }> } = {
  cp: PEAKS[0].cp,
  a0: PEAKS[0].cp[0].a,
  a1: PEAKS[0].cp[3].a,
  segs: [],
};

/* small deterministic random generator, so the forest looks the same on every load */
let seed = 7;
const rnd = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647;

/* trees: spruces for the Alps and Japan, acacias for Africa, none in the high Himalaya and Karakoram */
const spruce = (x: number, y: number, h: number): string => {
  const w = h * 0.3;
  return `M${x},${y - h} L${x + w * 0.5},${y - h * 0.62} L${x + w * 0.25},${y - h * 0.62} L${x + w * 0.8},${y - h * 0.3} L${x + w * 0.4},${y - h * 0.3} L${x + w},${y} L${x - w},${y} L${x - w * 0.4},${y - h * 0.3} L${x - w * 0.8},${y - h * 0.3} L${x - w * 0.25},${y - h * 0.62} L${x - w * 0.5},${y - h * 0.62}Z `;
};
const acacia = (x: number, y: number, h: number): string =>
  `M${x - 1.5},${y} V${y - h * 0.62} L${x - h * 0.55},${y - h * 0.78} Q${x},${y - h * 1.08} ${x + h * 0.55},${y - h * 0.78} L${x + 1.5},${y - h * 0.62} V${y}Z `;

function drawTrees(style: Peak['trees']): void {
  $('pines').innerHTML = '';
  if (style === 'none') {
    $('forest').setAttribute('d', '');
    $('forest2').setAttribute('d', '');
    return;
  }
  seed = 7;
  const T = style === 'acacia' ? acacia : spruce;
  let d = '';
  for (let x = -800; x <= 2130; x += 17) {
    const h = (22 + rnd() * 26) * (Math.abs(x - 720) < 260 ? 0.8 : 1.25);
    d += T(x + rnd() * 8, 590, h);
  }
  $('forest').setAttribute('d', d);
  let d2 = '';
  for (let x = -806; x <= 2130; x += 14) d2 += T(x + rnd() * 8, 574, 14 + rnd() * 16);
  $('forest2').setAttribute('d', d2);
  const pines = $('pines');
  const front: Array<[number, number, number]> = [
    [18, 620, 70],
    [48, 640, 90],
    [90, 630, 100],
    [130, 650, 80],
    [240, 670, 60],
    [268, 660, 80],
    [300, 690, 45],
    [1210, 655, 70],
    [1250, 640, 95],
    [1296, 662, 75],
    [-120, 640, 90],
    [-330, 655, 80],
    [1420, 650, 90],
    [1650, 640, 80],
  ];
  front.forEach(([x, y, h]) => svg('path', { d: T(x, y, h) }, pines));
}

function scatter(): void {
  for (let i = 0; i < 40; i++) {
    const x = rnd() * 2930 - 800,
      y = 605 + rnd() * 125,
      l = 40 + rnd() * 120;
    svg('line', { x1: x, y1: y, x2: x + l, y2: y }, $('water'));
  }
  for (let i = 0; i < 130; i++)
    svg(
      'circle',
      { cx: rnd() * 2930 - 800, cy: rnd() * 760 - 500, r: rnd() * 1.1 + 0.3, opacity: rnd() * 0.7 },
      $('stars'),
    );
}

function drawCheckpoints(): void {
  const g = $('cps');
  g.innerHTML = '';
  route.cp.forEach((c, i) => {
    const gg = svg('g', { id: 'cp' + i }, g);
    svg(
      'line',
      { x1: c.x, y1: c.y, x2: c.x + c.lx * 0.5, y2: c.y + c.ly * 0.6, stroke: '#424650', 'stroke-width': 1.5 },
      gg,
    );
    svg('circle', { cx: c.x, cy: c.y, r: 4, fill: 'currentColor', class: 'dot' }, gg);
    const t = svg('text', { class: 'nm', x: c.x + c.lx, y: c.y + c.ly, 'text-anchor': 'end' }, gg);
    t.textContent = c.n.toUpperCase();
    const a = svg('text', { class: 'al', x: c.x + c.lx, y: c.y + c.ly + 14, 'text-anchor': 'end' }, gg);
    a.textContent = fmt(c.a) + ' M';
  });
  const huts = $('huts');
  huts.innerHTML = '';
  [route.cp[1], route.cp[2]].forEach((c) =>
    svg('path', { d: `M${c.x + 8},${c.y - 16} h12 v8 h-12z M${c.x + 7},${c.y - 16} l7,-6 l7,6z` }, huts),
  );
}

function measure(): void {
  route.segs = ['s0', 's1', 's2'].map((id) => {
    const p = $<SVGPathElement>(id);
    return { p, len: p.getTotalLength() };
  });
}

/** Switch mountain: swap silhouette, route, checkpoints, palette and trees. The caller re-renders. */
export function setPeak(id: string): void {
  const P = PEAKS.find((p) => p.id === id) ?? PEAKS[0];
  cfg.peak = P.id;
  route.cp = P.cp;
  route.a0 = P.cp[0].a;
  route.a1 = P.cp[3].a;
  $('peakart').innerHTML = P.art ?? '';
  $('mu').setAttribute('href', '#mtnShape');
  $('mt0').setAttribute('stop-color', P.m0);
  $('mt1').setAttribute('stop-color', P.m1);
  $('skyH').setAttribute('stop-color', P.sky);
  P.route.forEach((d, i) => $('s' + i).setAttribute('d', d));
  drawTrees(P.trees);
  drawCheckpoints();
  measure();
  const sel = $<HTMLSelectElement>('peak');
  if (sel.options.length) sel.value = P.id;
  saveConfig();
}

/** Point on the route for a given altitude. */
export function posAt(alt: number): DOMPoint | { x: number; y: number } {
  alt = Math.min(route.a1, Math.max(route.a0, alt));
  let s = 2;
  for (let i = 0; i < 3; i++)
    if (alt <= route.cp[i + 1].a) {
      s = i;
      break;
    }
  const t = (alt - route.cp[s].a) / (route.cp[s + 1].a - route.cp[s].a);
  return route.segs[s].p.getPointAtLength(t * route.segs[s].len);
}

function fit(): void {
  // Always keep x 280..1180 and y -25..745 fully visible, whatever the window shape.
  const W = innerWidth,
    H = innerHeight,
    k = Math.min(W / 900, H / 770),
    vw = W / k,
    vh = H / k;
  $('scene').setAttribute('viewBox', `${725 - vw / 2} ${745 - vh} ${vw} ${vh}`);
}

export function initScene(): void {
  PEAKS[0].art = $('peakart').innerHTML; // the hand-drawn Matterhorn already in index.html
  addEventListener('resize', fit);
  fit();
  scatter();
}
