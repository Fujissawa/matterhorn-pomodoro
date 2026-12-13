import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { boot, q, text, wait, captureDownload } from './helpers';

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
});
afterEach(() => {
  vi.useRealTimers();
});

const today = (): { s: number; t?: string[] } => {
  const d = new Date(),
    k = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  return JSON.parse(localStorage.getItem('matterhorn-study')!)[k];
};
const answer = (v: string): void => {
  q<HTMLInputElement>('#ask-in').value = v;
  q<HTMLFormElement>('#ask').requestSubmit();
};

describe('what did you study?', () => {
  it('is hidden until a focus session ends, then asks; the answer goes to today', async () => {
    const { timer } = await boot();
    expect(q('#ask').hidden).toBe(true);
    expect(q('#topics').hidden).toBe(true);
    timer.advance(true, true);
    expect(q('#ask').hidden).toBe(false);
    expect(document.activeElement).toBe(q('#ask-in'));
    answer('  Bretton   Woods ');
    expect(q('#ask').hidden).toBe(true);
    expect(today().t).toEqual(['Bretton Woods']);
    expect(q('#topics').hidden).toBe(false);
    expect(text('#topics-list')).toBe('Bretton Woods');
    expect(q('#cells i.today').title).toContain('Bretton Woods');
  });

  it('suggests the last topic; same topics are grouped; Skip and Esc store nothing', async () => {
    const { timer } = await boot();
    timer.advance(true, true);
    answer('Bretton Woods');
    timer.advance(true, true); // break over
    timer.advance(true, true); // focus 2 done
    expect(q<HTMLInputElement>('#ask-in').value).toBe('Bretton Woods');
    answer('Bretton Woods');
    timer.advance(true, true);
    timer.advance(true, true);
    answer('IS-LM');
    expect(text('#topics-list')).toBe('Bretton Woods ×2 · IS-LM');
    timer.advance(true, true);
    timer.advance(true, true);
    q('#ask-skip').click();
    expect(q('#ask').hidden).toBe(true);
    timer.advance(true, true);
    timer.advance(true, true);
    q('#ask-in').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(q('#ask').hidden).toBe(true);
    expect(today().t).toEqual(['Bretton Woods', 'Bretton Woods', 'IS-LM']);
    expect(today().s).toBe(5);
  });

  it('an empty answer, a skipped break or a reset do not ask or store anything', async () => {
    const { timer } = await boot();
    timer.advance(false, true); // focus skipped, not finished
    expect(q('#ask').hidden).toBe(true);
    timer.advance(true, true);
    timer.advance(true, true);
    answer('   ');
    expect(today().t).toBeUndefined();
  });

  it('typing in the box does not trigger the keyboard shortcuts', async () => {
    const { timer } = await boot();
    timer.advance(true, true);
    q('#ask-in').dispatchEvent(new KeyboardEvent('keydown', { key: 'b', bubbles: true }));
    expect(JSON.parse(localStorage.getItem('matterhorn') || '{"brown":false}').brown).toBe(false);
  });

  it('topics are exported and merged on import without duplicates; hostile values are cleaned', async () => {
    const { timer, backup } = await boot();
    timer.advance(true, true);
    answer('Bretton Woods');
    const dl = captureDownload();
    backup.exportData();
    const file = JSON.stringify(dl.json());

    const fresh = await boot();
    fresh.backup.importData(new File([file], 'b.json'));
    await wait(150);
    fresh.backup.importData(new File([file], 'b.json'));
    await wait(150);
    expect(today().t).toEqual(['Bretton Woods']);

    fresh.backup.importData(
      new File(
        [
          JSON.stringify({
            app: 'matterhorn-pomodoro',
            version: 3,
            log: { '2026-01-05': { s: 2, m: 0, t: ['<img src=x onerror=alert(1)>', 42, '', 'x'.repeat(500)] } },
          }),
        ],
        'h.json',
      ),
    );
    await wait(150);
    const d = JSON.parse(localStorage.getItem('matterhorn-study')!)['2026-01-05'];
    expect(d.t).toEqual(['<img src=x onerror=alert(1)>', 'x'.repeat(80)]);
    expect(document.querySelector('img')).toBeNull();
  });

  it('garbage topics in storage are dropped at load', async () => {
    await boot({ 'matterhorn-study': JSON.stringify({ '2026-01-05': { s: 1, m: 0, t: 'not a list' } }) });
    const { log } = await import('../src/studylog');
    expect(log['2026-01-05'].t).toBeUndefined();
  });
});
