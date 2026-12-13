/* Study log (GitHub-style). Each finished focus session adds to today's square. Click any past square
   to tick a day you studied away from the timer (shown with a check mark). Data stays in this browser. */
import type { Log, LogDay, Streaks } from './types';
import { $ } from './dom';
import { load, store } from './storage';
import { emit } from './events';
import { ymd } from './util';

const KEY = 'matterhorn-study';

export const log: Log = {};

export const MAX_TOPIC = 80;
export const MAX_TOPICS = 99;

/** One topic as typed by the user or read from an imported file: plain text, one line, at most 80 characters. */
export const cleanTopic = (x: unknown): string =>
  typeof x === 'string' ? x.replace(/\s+/g, ' ').trim().slice(0, MAX_TOPIC) : '';

/** A usable list of topics, or undefined (never an empty array, so days without notes stay as they were). */
export function cleanTopics(x: unknown): string[] | undefined {
  if (!Array.isArray(x)) return undefined;
  const t = x.map(cleanTopic).filter(Boolean).slice(0, MAX_TOPICS);
  return t.length ? t : undefined;
}

export function loadLog(): void {
  const l = load<Log>(KEY, {});
  for (const k of Object.keys(log)) delete log[k];
  if (Array.isArray(l)) return;
  Object.assign(log, l);
  for (const r of Object.values(log)) {
    if (!r || typeof r !== 'object' || !('t' in r)) continue;
    const t = cleanTopics(r.t);
    if (t) r.t = t;
    else delete r.t;
  }
}

export const saveLog = (): void => store(KEY, log);

/** Level 0-4 of one day (colour of the square). */
export const lvl = (r: LogDay | undefined): number =>
  !r ? 0 : r.s > 0 ? (r.s >= 6 ? 4 : r.s >= 4 ? 3 : r.s >= 2 ? 2 : 1) : r.m ? 2 : 0;

export const sessions = (): number => Object.values(log).reduce((a, r) => a + (r.s || 0), 0);

/** Counts one finished focus session for today. Returns the day it was counted on. */
export function addSession(): string {
  const now = new Date(),
    k = ymd(now);
  (log[k] ??= { s: 0, m: 0 }).s++;
  saveLog();
  renderLog();
  emit('session', now);
  return k;
}

/** Notes what was studied in one session of day `k` ("Bretton Woods"). Empty text is ignored. */
export function addTopic(k: string, text: string): boolean {
  const t = cleanTopic(text),
    r = log[k];
  if (!t || !r || !r.s) return false;
  const list = (r.t ??= []);
  if (list.length >= MAX_TOPICS) return false;
  list.push(t);
  saveLog();
  renderLog();
  return true;
}

/** "Bretton Woods ×2 · AWS IAM": same topics grouped, in the order they were first noted. */
export function topicSummary(t: string[] | undefined): string {
  const n = new Map<string, number>();
  (t ?? []).forEach((x) => n.set(x, (n.get(x) ?? 0) + 1));
  return [...n].map(([x, c]) => (c > 1 ? `${x} ×${c}` : x)).join(' · ');
}

/** Distinct topics, most recent first (for the suggestions in the "What did you study?" box). */
export function recentTopics(max = 10): string[] {
  const out: string[] = [];
  for (const k of Object.keys(log).sort().reverse()) {
    for (const x of [...(log[k].t ?? [])].reverse()) {
      if (!out.includes(x)) out.push(x);
      if (out.length >= max) return out;
    }
  }
  return out;
}

export function toggleDay(k: string): void {
  const r = (log[k] ??= { s: 0, m: 0 });
  if (r.s > 0) return; // days with real sessions are not editable
  r.m = r.m ? 0 : 1;
  if (!r.m) delete log[k];
  saveLog();
  renderLog();
  emit('logChanged', undefined);
}

export function streaks(): Streaks {
  const day = 864e5,
    keys = Object.keys(log)
      .filter((k) => lvl(log[k]) > 0)
      .sort();
  let best = 0,
    run = 0,
    prev: number | null = null;
  keys.forEach((k) => {
    const t = Date.parse(k + 'T00:00:00');
    run = prev !== null && Math.round((t - prev) / day) === 1 ? run + 1 : 1;
    best = Math.max(best, run);
    prev = t;
  });
  let cur = 0;
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  if (!lvl(log[ymd(d)])) d.setDate(d.getDate() - 1); // today still empty: the streak is not broken yet
  while (lvl(log[ymd(d)])) {
    cur++;
    d.setDate(d.getDate() - 1);
  }
  return { cur, best, days: keys.length };
}

let scrolled = false;

export function renderLog(): void {
  const P = 14; // 14px per column
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  // The log covers this month + the 11 before it, so this same month last year (e.g. Dec 2025 before Jan 2026)
  // never shows up: December only appears once, at the right end, next to its label.
  const first = new Date(today.getFullYear() - 1, today.getMonth() + 1, 1);
  const start = new Date(first);
  start.setDate(first.getDate() - first.getDay()); // weeks start on Sunday
  const weeks = Math.round((today.getTime() - start.getTime()) / (7 * 864e5) - today.getDay() / 7) + 1;
  const cells = $('cells'),
    months = $('months'),
    tk = ymd(today);
  cells.innerHTML = '';
  months.innerHTML = '';
  months.style.width = weeks * P + 'px';
  const labels: Array<{ col: number; text: string }> = [];
  let lastM = -1;
  for (let i = 0; i < weeks * 7; i++) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    const k = ymd(d),
      r = log[k],
      future = d > today;
    if (d < first) {
      // days before the 1st in the first column: keep the slot (weekday rows stay aligned) but show nothing
      const c = document.createElement('i');
      c.className = 'out';
      cells.appendChild(c);
      continue;
    }
    const nice = d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
    const c = document.createElement('i');
    c.className =
      'c' + lvl(r) + (r && !r.s && r.m ? ' m' : '') + (k === tk ? ' today' : '') + (future ? ' future' : '');
    c.dataset.k = k;
    c.title = future
      ? nice
      : r && r.s
        ? `${r.s} focus session${r.s > 1 ? 's' : ''} · ${nice}` + (r.t ? '\n' + topicSummary(r.t) : '')
        : r && r.m
          ? `Studied (ticked) · ${nice}`
          : `No study · ${nice} (click to tick)`;
    cells.appendChild(c);
    if ((i % 7 === 0 || d.getTime() === first.getTime()) && d.getMonth() !== lastM) {
      lastM = d.getMonth();
      labels.push({ col: Math.floor(i / 7), text: d.toLocaleDateString('en-US', { month: 'short' }) });
    }
  }
  // a month that owns only one column at the very start would collide with the next label: drop that one, never a later month
  if (labels.length > 1 && labels[1].col - labels[0].col < 2) labels.shift();
  // The current month may have started in the middle of the last column (no Sunday of its own yet): label it at the right end.
  const thisMonth = today.toLocaleDateString('en-US', { month: 'short' });
  const last = labels[labels.length - 1];
  const atEnd = !last || last.text !== thisMonth;
  if (atEnd) labels.push({ col: weeks - 1, text: thisMonth });
  labels.forEach((l, i) => {
    const sp = document.createElement('span');
    sp.textContent = l.text;
    if (atEnd && i === labels.length - 1)
      sp.className = 'end'; // right-aligned, so it never overflows the grid
    else sp.style.left = l.col * P + 'px';
    months.appendChild(sp);
  });
  const st = streaks(),
    t = log[tk],
    done = !!(t && (t.m || t.s));
  $('st-streak').textContent = String(st.cur);
  $('st-best').textContent = String(st.best);
  $('st-days').textContent = String(st.days);
  $('st-today').textContent = String((t && t.s) || 0);
  const tp = $('topics');
  tp.hidden = !t?.t;
  $('topics-list').textContent = topicSummary(t?.t);
  $('sum').textContent = st.cur + (st.cur === 1 ? ' day' : ' days') + ' streak';
  const check = $<HTMLButtonElement>('check');
  check.textContent = done ? '✓ Studied today' : 'Mark today as studied';
  check.disabled = !!(t && t.s);
  if (!scrolled) {
    const sc = $('scroller');
    sc.scrollLeft = sc.scrollWidth; // start at today (right edge) on small screens
    scrolled = true;
  }
}

export function initLog(): void {
  $('cells').onclick = (e) => {
    const el = e.target as HTMLElement;
    const k = el.dataset?.k;
    if (k && !el.classList.contains('future')) toggleDay(k);
  };
  $('check').onclick = () => toggleDay(ymd(new Date()));
  addEventListener('resize', renderLog);
  setInterval(renderLog, 60000); // also rolls over at midnight
}
