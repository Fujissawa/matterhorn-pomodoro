import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { boot, q, text } from './helpers';

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const frame = () => document.querySelector<HTMLIFrameElement>('#vbox iframe');
const panel = () => q('#vpanel');
/** Records every command the page sends to the player. */
function spy(f: HTMLIFrameElement): Array<{ func: string; args: unknown; event?: string }> {
  const sent: Array<{ func: string; args: unknown; event?: string }> = [];
  vi.spyOn(f.contentWindow!, 'postMessage').mockImplementation((m: unknown) => {
    sent.push(JSON.parse(String(m)));
  });
  return sent;
}
const lastCommand = (sent: Array<{ func?: string }>) =>
  sent.filter((c) => c.func && c.func !== 'setVolume').pop()?.func;

describe('video sound', () => {
  it('contacts nothing and shows nothing until the sound is turned on', async () => {
    await boot();
    expect(frame()).toBeNull();
    expect(panel().hidden).toBe(true);
    expect(text('#video')).toBe('Video sound off');
  });

  it('turning it on creates the privacy-friendly player with the right parameters', async () => {
    await boot();
    q('#video').click();
    const f = frame()!;
    const u = new URL(f.src);
    expect(u.origin).toBe('https://www.youtube-nocookie.com');
    expect(u.pathname).toBe('/embed/qB3g1rMye7Q');
    expect(u.searchParams.get('enablejsapi')).toBe('1');
    expect(u.searchParams.get('loop')).toBe('1');
    expect(u.searchParams.get('playlist')).toBe('qB3g1rMye7Q'); // needed for a single video to loop
    expect(u.searchParams.get('autoplay')).toBe('1');
    expect(f.referrerPolicy).toBe('strict-origin-when-cross-origin');
    expect(panel().hidden).toBe(false);
    expect(q<HTMLAnchorElement>('#vlink').href).toBe('https://www.youtube.com/watch?v=qB3g1rMye7Q');
    expect(text('#video')).toBe('Video sound on');
  });

  it('sends play + volume once the player has loaded, and pause + hides the panel when turned off', async () => {
    await boot();
    q('#video').click();
    const f = frame()!;
    const sent = spy(f);
    f.dispatchEvent(new Event('load'));
    vi.advanceTimersByTime(4100); // the state is re-sent a few times while the player starts
    expect(sent.some((c) => c.func === 'setVolume' && JSON.stringify(c.args) === '[60]')).toBe(true);
    expect(lastCommand(sent)).toBe('playVideo');
    q('#video').click();
    expect(lastCommand(sent)).toBe('pauseVideo');
    expect(panel().hidden).toBe(true);
    expect(frame()).not.toBeNull(); // kept, so turning it on again is instant
  });

  it('the volume slider drives the video too', async () => {
    await boot();
    q('#video').click();
    const sent = spy(frame()!);
    const vol = q<HTMLInputElement>('#vol');
    vol.value = '25';
    vol.dispatchEvent(new Event('input'));
    expect(sent[sent.length - 1]).toEqual({ event: 'command', func: 'setVolume', args: [25] });
  });

  it('is exclusive with the brown noise, and the choice is saved', async () => {
    await boot();
    q('#brown').click();
    expect(JSON.parse(localStorage.getItem('matterhorn')!)).toMatchObject({ brown: true, video: false });
    q('#video').click();
    expect(JSON.parse(localStorage.getItem('matterhorn')!)).toMatchObject({ brown: false, video: true });
    expect(q('#brown').getAttribute('aria-pressed')).toBe('false');
    q('#brown').click();
    expect(q('#video').getAttribute('aria-pressed')).toBe('false');
    expect(panel().hidden).toBe(true);
  });

  it('follows the timer: plays while focusing, pauses when paused and during breaks', async () => {
    const { timer } = await boot();
    q('#video').click(); // preview with the timer stopped
    const sent = spy(frame()!);
    q('#go').click(); // start focusing
    expect(lastCommand(sent)).toBe('playVideo');
    timer.toggle(); // pause
    expect(lastCommand(sent)).toBe('pauseVideo');
    expect(panel().hidden).toBe(false); // the sound is still "on": the player stays visible
    timer.toggle(); // resume
    expect(lastCommand(sent)).toBe('playVideo');
    timer.advance(true, true); // focus ends: break
    expect(lastCommand(sent)).toBe('pauseVideo');
  });

  it('a saved "on" preference does NOT contact YouTube at page load, only when focus starts', async () => {
    await boot({ matterhorn: '{"video":true}' });
    expect(q('#video').getAttribute('aria-pressed')).toBe('true');
    expect(frame()).toBeNull();
    expect(panel().hidden).toBe(true);
    q('#go').click();
    expect(frame()).not.toBeNull();
    expect(panel().hidden).toBe(false);
  });

  it('corrupt settings with both sounds on keep only the brown noise', async () => {
    await boot({ matterhorn: '{"brown":true,"video":true}' });
    expect(JSON.parse(localStorage.getItem('matterhorn') ?? '{}').video).not.toBe(true);
    expect(q('#video').getAttribute('aria-pressed')).toBe('false');
    expect(q('#brown').getAttribute('aria-pressed')).toBe('true');
  });

  it('is disabled when the page is opened from a local file (YouTube embeds need http/https)', async () => {
    vi.stubGlobal('location', { protocol: 'file:', origin: 'null', href: 'file:///x/index.html' });
    await boot();
    expect(q<HTMLButtonElement>('#video').disabled).toBe(true);
    expect(text('#video')).toBe('Video sound n/a');
  });

  describe('picks up where it was after a reload or a power cut', () => {
    const report = (f: HTMLIFrameElement, currentTime: number, origin = 'https://www.youtube-nocookie.com') =>
      dispatchEvent(
        new MessageEvent('message', {
          data: JSON.stringify({ event: 'infoDelivery', info: { currentTime } }),
          origin,
          source: f.contentWindow,
        }),
      );

    it('asks the player to report its position, and saves it', async () => {
      await boot();
      q('#video').click();
      const f = frame()!;
      const sent = spy(f);
      f.dispatchEvent(new Event('load'));
      vi.advanceTimersByTime(10);
      expect(sent.some((c) => c.event === 'listening')).toBe(true);
      report(f, 754.6);
      dispatchEvent(new Event('pagehide'));
      expect(JSON.parse(localStorage.getItem('matterhorn-video')!)).toEqual({ t: 754 });
    });

    it('ignores messages that do not come from the player', async () => {
      await boot();
      q('#video').click();
      const f = frame()!;
      report(f, 300, 'https://evil.example');
      dispatchEvent(new MessageEvent('message', { data: '{"event":"infoDelivery","info":{"currentTime":300}}' }));
      dispatchEvent(new Event('pagehide'));
      expect(localStorage.getItem('matterhorn-video')).toBeNull();
    });

    it('a new player starts at the saved position, and seeks there if the player ignored it', async () => {
      await boot({ 'matterhorn-video': '{"t":754}' });
      q('#video').click();
      const f = frame()!;
      expect(new URL(f.src).searchParams.get('start')).toBe('754');
      const sent = spy(f);
      report(f, 0);
      expect(sent).toContainEqual({ event: 'command', func: 'seekTo', args: [754, true] });
    });

    it('garbage position data is ignored', async () => {
      await boot({ 'matterhorn-video': '{"t":"x"}' });
      q('#video').click();
      expect(new URL(frame()!.src).searchParams.get('start')).toBeNull();
    });
  });
});
