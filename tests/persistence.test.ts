import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { boot, q, text, dump, jump } from './helpers';

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
});
afterEach(() => {
  vi.useRealTimers();
});

const timerSave = (mode: string, done: number, endAgoMs: number, running = true) => ({
  'matterhorn-timer': JSON.stringify({
    mode,
    done,
    running,
    endAt: Date.now() - endAgoMs,
    remaining: 0,
    saved: Date.now() - endAgoMs - 60000,
  }),
});

describe('font', () => {
  it('is bundled: no Google or other external link in the page', async () => {
    const { readFileSync } = await import('node:fs');
    const html = readFileSync('index.html', 'utf8');
    expect(html).not.toMatch(/googleapis|gstatic|<link rel="stylesheet"/);
    expect(readFileSync('src/styles/base.css', 'utf8')).toMatch(/url\('\.\.\/assets\/outfit-latin-variable\.woff2'\)/);
  });
});

describe('surviving a reload', () => {
  it('a running timer keeps running', async () => {
    await boot();
    q('#go').click();
    expect(JSON.parse(localStorage.getItem('matterhorn-timer')!).running).toBe(true);
    jump(1200);
    await boot(dump());
    expect(text('#go')).toBe('Pause');
    expect(text('#clock')).toMatch(/^49:5\d$/);
    expect(text('#toast')).toMatch(/Timer restored/);
  });

  it('a paused timer is restored as it was', async () => {
    await boot();
    q('#go').click();
    jump(1200);
    const { timer } = await boot(dump());
    timer.toggle();
    await boot(dump());
    expect(text('#go')).toBe('Resume');
    expect(text('#clock')).toMatch(/^49:5/);
  });

  it('ended 5 min ago: counted, the next phase waits paused', async () => {
    await boot(timerSave('focus', 0, 5 * 60000));
    const log = JSON.parse(localStorage.getItem('matterhorn-study') || '{}');
    expect(Object.values<{ s: number }>(log)[0].s).toBe(1);
    expect(text('#mode')).toBe('SHORT BREAK');
    expect(text('#go')).not.toBe('Pause');
  });

  it('ended 40 min ago: NOT counted', async () => {
    await boot(timerSave('focus', 0, 40 * 60000));
    expect(localStorage.getItem('matterhorn-study')).toBeNull();
    expect(text('#mode')).toBe('SHORT BREAK');
    expect(text('#toast')).toMatch(/not counted/);
  });

  it('older than 12 h: dropped, fresh start', async () => {
    await boot(timerSave('focus', 2, 13 * 36e5));
    expect(text('#clock')).toBe('50:00');
    expect(localStorage.getItem('matterhorn-timer')).toBeNull();
  });

  it('garbage timer data is ignored', async () => {
    await boot({ 'matterhorn-timer': '{"mode":"evil","done":99,"running":true,"endAt":"x"}' });
    expect(text('#clock')).toBe('50:00');
  });

  it('a long break that ended: a new climb starts at the base', async () => {
    await boot(timerSave('long', 4, 2 * 60000));
    expect(text('#mode')).toBe('FOCUS');
    expect(text('#alt')).toMatch(/^1,608/);
  });
});

describe('surviving a power cut or crash', () => {
  /** What the heartbeat had saved when the page died: `beatAgo` ms ago, with `leftAtBeat` ms left on the clock. */
  const crashSave = (beatAgo: number, leftAtBeat: number, closed = false) => ({
    'matterhorn-timer': JSON.stringify({
      mode: 'focus',
      done: 1,
      running: true,
      endAt: Date.now() - beatAgo + leftAtBeat,
      remaining: leftAtBeat,
      saved: Date.now() - beatAgo,
      closed,
    }),
  });

  it('computer switched off mid-focus: restored PAUSED with the time that was left', async () => {
    await boot(crashSave(3 * 36e5, 20 * 60000)); // off for 3 h, 20 min were left
    expect(text('#mode')).toBe('FOCUS');
    expect(text('#clock')).toBe('20:00');
    expect(text('#go')).toBe('Resume');
    expect(text('#toast')).toMatch(/stopped unexpectedly/);
    expect(JSON.parse(localStorage.getItem('matterhorn-timer')!)).toMatchObject({ running: false, done: 1 });
  });

  it('a closed window (normal close) keeps the wall-clock rules', async () => {
    await boot(crashSave(5 * 60000, 20 * 60000, true));
    expect(text('#go')).toBe('Pause');
    expect(text('#clock')).toMatch(/^1[45]:/);
  });

  it('a fresh heartbeat (another tab still open, or a quick reload) keeps running', async () => {
    await boot(crashSave(20000, 20 * 60000));
    expect(text('#go')).toBe('Pause');
  });

  it('closing the page marks the save as a normal close', async () => {
    await boot();
    q('#go').click();
    expect(JSON.parse(localStorage.getItem('matterhorn-timer')!).closed).toBe(false);
    dispatchEvent(new Event('pagehide'));
    expect(JSON.parse(localStorage.getItem('matterhorn-timer')!).closed).toBe(true);
  });
});

describe('data version', () => {
  it('old unversioned data is stamped v3 and kept intact', async () => {
    await boot({ matterhorn: '{"focus":30}', 'matterhorn-study': '{"2026-11-01":{"s":2,"m":0}}' });
    expect(localStorage.getItem('matterhorn-schema')).toBe('3');
    expect(q<HTMLInputElement>('#cf').value).toBe('30');
    expect(JSON.parse(localStorage.getItem('matterhorn-study')!)['2026-11-01'].s).toBe(2);
  });

  it('data from a NEWER version: nothing is overwritten, a warning is shown', async () => {
    const study = '{"2026-11-01":{"s":2,"m":0}}';
    const { timer } = await boot({ 'matterhorn-schema': '99', 'matterhorn-study': study });
    q('#go').click();
    timer.advance(true);
    expect(localStorage.getItem('matterhorn-schema')).toBe('99');
    expect(localStorage.getItem('matterhorn-study')).toBe(study);
    expect(text('#toast')).toMatch(/newer version/);
  });

  it('a corrupted value is kept aside, not destroyed', async () => {
    await boot({ 'matterhorn-study': '{broken json', 'matterhorn-todos': 'not json' });
    expect(Object.keys(dump()).some((k) => k.startsWith('matterhorn-corrupt-matterhorn-study-'))).toBe(true);
  });

  it('out-of-range settings are clamped, bad types ignored, no prototype pollution', async () => {
    await boot({ matterhorn: '{"focus":99999,"vol":-5,"__proto__":{"x":1},"peak":123}' });
    expect(q<HTMLInputElement>('#cf').value).toBe('120');
    expect(({} as Record<string, unknown>).x).toBeUndefined();
  });
});
