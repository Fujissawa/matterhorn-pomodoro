import type { Streaks } from './types';
import { $ } from './dom';
import { on } from './events';
import { EIGHT_THOUSANDERS } from './himalaya';
import { meta, saveMeta, summits } from './meta';
import { log, sessions, streaks } from './studylog';
import { toast } from './toast';
import { fmt, ymd } from './util';

interface Achievement {
  id: string;
  n: string; // name
  d: string; // description
  g: string; // glyph shown on the badge
  t: (s: Streaks) => boolean; // unlocked?
  msg?: string; // shown when it unlocks, instead of "Achievement: name"
}

/* The three ascent challenges, inspired by Nirmal Purja; completing all of them unlocks one more badge. */
const k2x4 = (): boolean => summits('k2') >= 4;
const everest9 = (): boolean => summits('everest') >= 9;
const summits52 = (): boolean => EIGHT_THOUSANDERS.reduce((n, p) => n + summits(p.id), 0) >= 52;

export const ACH: Achievement[] = [
  { id: 'first', n: 'First step', d: 'Finish a focus session', g: '1', t: () => sessions() >= 1 },
  { id: 's10', n: 'Warm-up', d: 'Finish 10 sessions', g: '10', t: () => sessions() >= 10 },
  { id: 's50', n: 'Base camp', d: 'Finish 50 sessions', g: '50', t: () => sessions() >= 50 },
  { id: 's100', n: 'Centurion', d: 'Finish 100 sessions', g: '100', t: () => sessions() >= 100 },
  { id: 'd3', n: '3-day streak', d: 'Study 3 days in a row', g: '3d', t: (s) => s.best >= 3 },
  { id: 'd7', n: '7-day streak', d: 'Study 7 days in a row', g: '7d', t: (s) => s.best >= 7 },
  { id: 'd30', n: '30-day streak', d: 'Study 30 days in a row', g: '30d', t: (s) => s.best >= 30 },
  {
    id: 'day4',
    n: 'Full climb',
    d: 'Finish 4 sessions in one day',
    g: '×4',
    t: () => Object.values(log).some((r) => r.s >= 4),
  },
  { id: 'early', n: 'Early bird', d: 'Finish a session before 08:00', g: 'AM', t: () => !!meta.flags.early },
  { id: 'night', n: 'Night owl', d: 'Finish a session after 22:00', g: 'PM', t: () => !!meta.flags.night },
  {
    id: 'perfect',
    n: 'Perfect day',
    d: 'Check off every task on your checklist',
    g: 'ALL',
    t: () => !!meta.flags.perfect,
  },
  { id: 'p0', n: 'Matterhorn', d: 'Summit the Matterhorn (4,478 m)', g: '4478', t: () => summits('matterhorn') > 0 },
  { id: 'p1', n: 'Mont Blanc', d: 'Summit Mont Blanc (4,806 m)', g: '4806', t: () => summits('montblanc') > 0 },
  { id: 'p2', n: 'Mt Fuji', d: 'Summit Mt Fuji (3,776 m)', g: '3776', t: () => summits('fuji') > 0 },
  { id: 'p3', n: 'Kilimanjaro', d: 'Summit Kilimanjaro (5,895 m)', g: '5895', t: () => summits('kilimanjaro') > 0 },
  {
    id: 'tour',
    n: 'Grand tour',
    d: 'Summit the Matterhorn, Mont Blanc, Mt Fuji and Kilimanjaro',
    g: '4/4',
    t: () => ['matterhorn', 'montblanc', 'fuji', 'kilimanjaro'].every((id) => summits(id) > 0),
  },
  ...EIGHT_THOUSANDERS.map((p): Achievement => {
    const alt = p.cp[3].a;
    return { id: p.id, n: p.name, d: `Summit ${p.name} (${fmt(alt)} m)`, g: String(alt), t: () => summits(p.id) > 0 };
  }),
  {
    id: 'all8000',
    n: 'Climbing Beyond Possible',
    d: 'Summit all 14 eight-thousanders',
    g: '14/14',
    t: () => EIGHT_THOUSANDERS.every((p) => summits(p.id) > 0),
  },
  { id: 'k2x4', n: 'K2 four times', d: 'Summit K2 4 times', g: 'K2×4', t: k2x4 },
  { id: 'everest9', n: 'Everest nine times', d: 'Summit Mount Everest 9 times', g: 'EV×9', t: everest9 },
  { id: 'summits52', n: '52 summits', d: 'Reach 52 eight-thousander summits in total', g: '52', t: summits52 },
  {
    id: 'purja',
    n: 'Brave like Nirmal Purja',
    d: 'Summit K2 4 times, Everest 9 times, and reach 52 eight-thousander summits in total',
    g: '3/3',
    t: () => k2x4() && everest9() && summits52(),
    msg: 'You are brave like Nirmal Purja, congrats.',
  },
  { id: 'safe', n: 'Safe camp', d: 'Export a backup of your data', g: '↓', t: () => !!meta.exported },
];

export function renderAch(): void {
  const box = $('badges');
  box.innerHTML = '';
  let n = 0;
  ACH.forEach((a) => {
    const u = meta.ach[a.id];
    if (u) n++;
    const b = document.createElement('div');
    b.className = 'bd' + (u ? ' on' : '');
    b.title = u ? `${a.n} · ${a.d} (unlocked ${u})` : `Locked · ${a.d}`;
    b.innerHTML = `<b>${a.g}</b><span>${a.n.replace(/(Shisha|Kangchen)/, '$1&shy;')}</span>`; // glyph and name are constants of this file, never user data
    box.appendChild(b);
  });
  $('achsum').textContent = n + '/' + ACH.length;
}

/** Unlocks whatever is now earned. `silent` = no toast (used at start-up and after an import). */
export function checkAch(silent?: boolean): void {
  const st = streaks();
  ACH.forEach((a) => {
    if (!meta.ach[a.id] && a.t(st)) {
      meta.ach[a.id] = ymd(new Date());
      if (!silent) toast(a.msg ?? 'Achievement: ' + a.n);
    }
  });
  saveMeta();
  renderAch();
}

export function initAchievements(): void {
  on('session', (now) => {
    if (now.getHours() < 8) meta.flags.early = 1;
    if (now.getHours() >= 22) meta.flags.night = 1;
    checkAch();
  });
  on('logChanged', () => checkAch());
}
