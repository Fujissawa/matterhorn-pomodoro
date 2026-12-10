import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { boot, q, qa, text, dump, wait, captureDownload } from './helpers';

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
});
afterEach(() => {
  vi.useRealTimers();
});

const add = (t: string, kind: 'd' | 't' = 'd') => {
  q<HTMLInputElement>('#ti').value = t;
  q<HTMLSelectElement>('#tk').value = kind;
  q('#addf').dispatchEvent(new Event('submit', { cancelable: true }));
};
const boxes = () => qa<HTMLInputElement>('#tl input');
const tick = (i: number) => {
  boxes()[i].checked = true;
  boxes()[i].dispatchEvent(new Event('change'));
};

describe('checklist', () => {
  it('add, tick, perfect day, survive reload, next day, delete, limit', async () => {
    await boot();
    expect(q('#tempty').hidden).toBe(false);
    add('Study AWS', 'd');
    add('10 push-ups', 't');
    add('<img src=x onerror=alert(1)>', 'd');
    expect(qa('#tl li').length).toBe(3);
    expect(text('#todosum')).toBe('0/3');
    expect(q('#tl img')).toBeNull();
    expect(qa('#tl .tt')[2].textContent).toContain('<img'); // shown as text, never executed
    expect(qa('#tl .tg')[0].textContent).toBe('daily');
    expect(qa('#tl .tg')[1].textContent).toBe('today');

    tick(0);
    expect(qa('#tl li.on').length).toBe(1);
    expect(text('#todosum')).toBe('1/3');
    expect(JSON.parse(localStorage.getItem('matterhorn-meta')!).ach.perfect).toBeUndefined();
    tick(1);
    tick(2);
    expect(JSON.parse(localStorage.getItem('matterhorn-meta')!).ach.perfect).toBeTruthy();

    const saved = dump();
    await boot(saved);
    expect(qa('#tl li').length).toBe(3);
    expect(text('#todosum')).toBe('3/3');

    vi.setSystemTime(Date.now() + 864e5);
    await boot(saved);
    expect(qa('#tl li').length).toBe(2); // "today only" is gone
    expect(text('#todosum')).toBe('0/2'); // daily tasks are unchecked again
  });

  it('delete needs two clicks; max 30 tasks', async () => {
    await boot();
    add('a');
    add('b');
    add('c');
    const rm = q('#tl .rm');
    rm.click();
    expect(rm.textContent).toBe('sure?');
    expect(qa('#tl li').length).toBe(3);
    q('#tl .rm').click();
    expect(qa('#tl li').length).toBe(2);
    for (let i = 0; i < 40; i++) add('task ' + i);
    expect(qa('#tl li').length).toBe(30);
  });
});

describe('backup of the checklist', () => {
  it('export has the version and the tasks', async () => {
    const { backup } = await boot();
    for (let i = 0; i < 5; i++) add('t' + i);
    const dl = captureDownload();
    backup.exportData();
    const out = dl.json() as { version: number; todos: unknown[] };
    expect(out.version).toBe(3);
    expect(out.todos.length).toBe(5);
  });

  it('a hostile import is cleaned, importing twice does not duplicate, newer versions are refused', async () => {
    const { backup } = await boot();
    const evil = JSON.stringify({
      app: 'matterhorn-pomodoro',
      version: 3,
      log: {},
      todos: [
        { id: 'abcd1234', t: 'Good task', daily: true, created: '2026-11-01', done: { '2026-11-02': 1, bad: 1 } },
        { id: '../../x', t: 'bad id' },
        { id: 'zzzz1111', t: '<b>x</b>'.repeat(50), daily: 1 },
        { t: 'no id' },
        'string',
        null,
        { id: 'dupe1111', t: 'A', done: { __proto__: 1 } },
      ],
    });
    backup.importData(new File([evil], 'b.json'));
    await wait(150);
    const list = JSON.parse(localStorage.getItem('matterhorn-todos')!);
    expect(list.length).toBe(3);
    expect(list[0].t).toBe('Good task');
    expect('bad' in list[0].done).toBe(false);
    expect(list[1].t.length).toBe(80);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();

    backup.importData(new File([evil], 'b.json'));
    await wait(150);
    expect(JSON.parse(localStorage.getItem('matterhorn-todos')!).length).toBe(3);

    backup.importData(new File([JSON.stringify({ app: 'matterhorn-pomodoro', version: 99, log: {} })], 'n.json'));
    await wait(150);
    expect(text('#note')).toMatch(/newer version/);
  });
});
