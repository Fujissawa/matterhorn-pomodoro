import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { boot, q, qa, text, wait, captureDownload } from './helpers';

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
});
afterEach(() => {
  vi.useRealTimers();
});

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

describe('the whole app', () => {
  it('starts with the right defaults and no Skip / Sound buttons', async () => {
    await boot();
    expect(text('#clock')).toBe('50:00');
    expect([
      q<HTMLInputElement>('#cf').value,
      q<HTMLInputElement>('#cs').value,
      q<HTMLInputElement>('#cl').value,
    ]).toEqual(['50', '10', '15']);
    expect(document.getElementById('skip')).toBeNull();
    expect(document.getElementById('snd')).toBeNull();
  });

  it('study log: 53 weeks, today marked, all 12 months labelled', async () => {
    await boot();
    expect(qa('#cells i').length).toBe(371);
    expect(q('#cells i.today')).not.toBeNull();
    const labels = qa('#months span').map((s) => s.textContent);
    MONTHS.forEach((m) => expect(labels).toContain(m));
  });

  it('17 achievements and 4 mountains (3 locked)', async () => {
    await boot();
    expect(qa('#badges .bd').length).toBe(17);
    expect(text('#achsum')).toBe('0/17');
    expect(qa('#peak option').length).toBe(4);
    expect(qa<HTMLOptionElement>('#peak option').filter((o) => o.disabled).length).toBe(3);
  });

  it('ticking days by hand builds a streak', async () => {
    await boot();
    const ti = qa('#cells i').findIndex((c) => c.classList.contains('today'));
    qa('#cells i')[ti - 1].click();
    qa('#cells i')[ti - 2].click();
    expect(text('#st-streak')).toBe('2');
    expect(qa('#cells i.m').length).toBe(2);
  });

  it('4 sessions make a summit, unlock achievements and the next mountain', async () => {
    const { timer } = await boot();
    for (let i = 0; i < 8; i++) timer.advance(true, true);
    const meta = JSON.parse(localStorage.getItem('matterhorn-meta')!);
    expect(meta.summits.matterhorn).toBe(1);
    expect(meta.ach.p0).toBeTruthy();
    expect(meta.ach.first).toBeTruthy();
    expect(qa<HTMLOptionElement>('#peak option')[1].disabled).toBe(false);
  });

  it('every mountain draws its scene', async () => {
    const { scene } = await boot();
    for (const id of ['montblanc', 'fuji', 'kilimanjaro', 'matterhorn']) {
      scene.setPeak(id);
      expect(qa('#cps g').length, id).toBe(4);
      expect(qa('#peakart #mtnShape').length, id).toBe(1);
    }
  });

  it('export then import into a fresh page restores log and summits; old v2 backups still import', async () => {
    const { timer, backup } = await boot();
    for (let i = 0; i < 8; i++) timer.advance(true, true);
    const dl = captureDownload();
    backup.exportData();
    const file = JSON.stringify(dl.json());

    const fresh = await boot();
    fresh.backup.importData(new File([file], 'b.json'));
    await wait(150);
    const log = JSON.parse(localStorage.getItem('matterhorn-study')!);
    expect(Object.values<{ s: number }>(log).some((r) => r.s === 4)).toBe(true);
    expect(JSON.parse(localStorage.getItem('matterhorn-meta')!).summits.matterhorn).toBe(1);

    fresh.backup.importData(
      new File(
        [
          JSON.stringify({
            app: 'matterhorn-pomodoro',
            version: 2,
            log: { '2026-01-05': { s: 3, m: 0 } },
            meta: { summits: { fuji: 1 } },
          }),
        ],
        'o.json',
      ),
    );
    await wait(150);
    expect(JSON.parse(localStorage.getItem('matterhorn-study')!)['2026-01-05'].s).toBe(3);
  });

  it('typing "b" in the task box does not toggle brown noise', async () => {
    await boot();
    q('#ti').dispatchEvent(new KeyboardEvent('keydown', { key: 'b', bubbles: true }));
    expect(JSON.parse(localStorage.getItem('matterhorn') || '{"brown":false}').brown).toBe(false);
  });
});

describe('progress bar', () => {
  it('fills the focus segment when it ends, and the short-break segment once the break is over', async () => {
    const { timer } = await boot();
    const { render } = await import('../src/render'); // same module instance the app uses
    const width = (k: string, i: number) => q<HTMLElement>(`#bar i[data-k="${k}"][data-i="${i}"] b`).style.width;
    expect([width('f', 0), width('s', 0)]).toEqual(['0%', '0%']);
    timer.advance(true, true); // focus 1 finished, short break begins
    render();
    expect([width('f', 0), width('s', 0), width('f', 1)]).toEqual(['100%', '0%', '0%']);
    timer.advance(true, true); // break over, focus 2 begins
    render();
    expect([width('f', 0), width('s', 0), width('f', 1)]).toEqual(['100%', '100%', '0%']);
  });
});

describe('study log month labels', () => {
  const labelsOn = async (iso: string) => {
    vi.setSystemTime(new Date(iso));
    await boot();
    return qa('#months span').map((s) => s.textContent);
  };

  it('in December the current Dec is at the END and the old one is not repeated at the start', async () => {
    const l = await labelsOn('2026-12-03T12:00:00');
    expect(l[l.length - 1]).toBe('Dec');
    expect(l.filter((m) => m === 'Dec').length).toBe(1);
    expect(l[0]).toBe('Jan');
    expect(qa('#months span').pop()!.className).toBe('end');
  });

  it('every month of the year is labelled, in any season', async () => {
    for (const iso of ['2026-02-10T12:00:00', '2026-06-15T12:00:00', '2026-09-01T12:00:00', '2026-12-31T12:00:00']) {
      const l = await labelsOn(iso);
      MONTHS.forEach((m) => expect(l, iso).toContain(m));
      expect(new Set(l).size, iso).toBe(l.length); // no month twice
    }
  });
});
