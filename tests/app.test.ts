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

  it('study log: about a year of weeks, today marked, all 12 months labelled', async () => {
    await boot();
    const n = qa('#cells i').length;
    expect(n % 7).toBe(0);
    expect(n / 7).toBeGreaterThanOrEqual(48);
    expect(n / 7).toBeLessThanOrEqual(53);
    expect(q('#cells i.today')).not.toBeNull();
    const labels = qa('#months span').map((s) => s.textContent);
    MONTHS.forEach((m) => expect(labels).toContain(m));
  });

  it('36 achievements and 18 mountains (17 locked)', async () => {
    await boot();
    expect(qa('#badges .bd').length).toBe(36);
    expect(text('#achsum')).toBe('0/36');
    expect(qa('#peak option').length).toBe(18);
    expect(qa<HTMLOptionElement>('#peak option').filter((o) => o.disabled).length).toBe(17);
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
    const { PEAKS } = await import('../src/peaks');
    for (const { id } of [...PEAKS].reverse()) {
      scene.setPeak(id);
      expect(qa('#cps g').length, id).toBe(4);
      expect(qa('#peakart #mtnShape').length, id).toBe(1);
    }
  });

  it('the 14 eight-thousanders: all above 8,000 m, lowest to highest, with rising checkpoints', async () => {
    await boot();
    const { EIGHT_THOUSANDERS } = await import('../src/himalaya');
    const tops = EIGHT_THOUSANDERS.map((p) => p.cp[3].a);
    expect(tops.length).toBe(14);
    expect(Math.min(...tops)).toBeGreaterThan(8000);
    expect(tops).toEqual([...tops].sort((a, b) => a - b));
    for (const p of EIGHT_THOUSANDERS) {
      const alts = p.cp.map((c) => c.a);
      expect(alts, p.id).toEqual([...new Set(alts)].sort((a, b) => a - b));
    }
  });

  it('"Grand tour" needs only the first four mountains; Climbing Beyond Possible needs all 14', async () => {
    const { EIGHT_THOUSANDERS } = await import('../src/himalaya');
    const four = { matterhorn: 1, montblanc: 1, fuji: 1, kilimanjaro: 1 };
    const ach = () => JSON.parse(localStorage.getItem('matterhorn-meta')!).ach;
    await boot({ 'matterhorn-meta': JSON.stringify({ summits: four }) });
    expect(ach().tour).toBeTruthy();
    expect(ach().all8000).toBeUndefined();
    const all = Object.fromEntries(EIGHT_THOUSANDERS.map((p) => [p.id, 1]));
    await boot({ 'matterhorn-meta': JSON.stringify({ summits: { ...four, ...all } }) });
    expect(ach().all8000).toBeTruthy();
  });

  it('K2 x4, Everest x9 and 52 eight-thousander summits together unlock the Nirmal Purja badge', async () => {
    const ach = () => JSON.parse(localStorage.getItem('matterhorn-meta')!).ach;
    const start = (s: Record<string, number>) => boot({ 'matterhorn-meta': JSON.stringify({ summits: s }) });
    // one short of each target; summits of the first four mountains do not count towards the 52
    await start({ k2: 3, everest: 8, makalu: 40, fuji: 20 });
    for (const id of ['k2x4', 'everest9', 'summits52', 'purja']) expect(ach()[id], id).toBeUndefined();
    await start({ k2: 4, everest: 9, makalu: 38 });
    expect([!!ach().k2x4, !!ach().everest9, !!ach().summits52, !!ach().purja]).toEqual([true, true, false, false]);

    // the 9th Everest summit completes the set, in the real flow, and shows the message
    const { timer } = await boot({
      'matterhorn-meta': JSON.stringify({ summits: { lhotse: 1, kangchenjunga: 1, k2: 42, everest: 8 } }),
      matterhorn: JSON.stringify({ peak: 'everest' }),
    });
    expect(ach().purja).toBeUndefined();
    const shown: string[] = [];
    new MutationObserver(() => shown.push(text('#toast'))).observe(q('#toast'), { childList: true });
    for (let i = 0; i < 8; i++) timer.advance(true, true);
    expect(ach().purja).toBeTruthy();
    await vi.waitFor(() => expect(shown).toContain('You are brave like Nirmal Purja, congrats.'), 60_000);
  }, 70_000);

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

  it('in December the graph starts at Jan and Dec only appears once, at the end', async () => {
    const l = await labelsOn('2026-12-03T12:00:00');
    expect(l[0]).toBe('Jan');
    expect(l[l.length - 1]).toBe('Dec');
    expect(l.filter((m) => m === 'Dec').length).toBe(1);
    expect(qa('#months span').pop()!.className).toBe('end');
  });

  it("no day of last year's same month is shown: the first visible day is Jan 1 and no column is empty", async () => {
    await labelsOn('2026-12-13T12:00:00');
    const shown = qa<HTMLElement>('#cells i:not(.out)').map((c) => c.dataset.k!);
    expect(shown[0]).toBe('2026-01-01');
    expect(shown.filter((k) => k.startsWith('2025-'))).toEqual([]);
    expect(qa('#cells i.out').length).toBeLessThan(7); // only the start of Jan 1's week is blank
    expect(shown[shown.length - 1]).toBe('2026-12-19'); // the grid ends with today's week
  });

  it('every month of the year is labelled, in any season', async () => {
    for (const iso of ['2026-02-10T12:00:00', '2026-06-15T12:00:00', '2026-09-01T12:00:00', '2026-12-31T12:00:00']) {
      const l = await labelsOn(iso);
      MONTHS.forEach((m) => expect(l, iso).toContain(m));
      expect(new Set(l).size, iso).toBe(l.length); // no month twice
    }
  });
});
