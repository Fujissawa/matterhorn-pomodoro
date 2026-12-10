import { vi } from 'vitest';
import { readFileSync } from 'node:fs';

const html = readFileSync('index.html', 'utf8');
const bodyHtml = html.slice(html.indexOf('<body>') + 6, html.indexOf('<script type="module"'));

export interface NotifOpts {
  grant?: boolean;
  initial?: NotificationPermission;
}
export interface Calls {
  req: number;
  created: Array<[string, NotificationOptions | undefined]>;
}

const g = globalThis as unknown as Record<string, unknown>;
let intervals: Array<ReturnType<typeof setInterval>> = [];
const realSetInterval = globalThis.setInterval;
globalThis.setInterval = ((...a: Parameters<typeof setInterval>) => {
  const id = realSetInterval(...a);
  intervals.push(id);
  return id;
}) as typeof setInterval;

/** Fresh page + fresh modules + the given localStorage, then runs the app's init(). */
export async function boot(store: Record<string, string> = {}, opts: { notif?: NotifOpts } = {}) {
  intervals.forEach((i) => clearInterval(i)); // timers of the previous boot must not touch this page
  intervals = [];
  vi.resetModules();
  localStorage.clear();
  Object.entries(store).forEach(([k, v]) => localStorage.setItem(k, v));
  document.body.innerHTML = bodyHtml;
  document.body.className = '';

  // jsdom has no SVG geometry and no Web Audio: tiny stand-ins
  Object.assign(SVGElement.prototype, {
    getTotalLength: () => 100,
    getPointAtLength: (t: number) => ({ x: t, y: t }),
  });
  const param = () => ({
    value: 0,
    setValueAtTime() {},
    linearRampToValueAtTime() {},
    exponentialRampToValueAtTime() {},
    cancelScheduledValues() {},
    setTargetAtTime() {},
  });
  const node = () => ({
    gain: param(),
    frequency: param(),
    Q: param(),
    connect: (x: unknown) => x,
    disconnect() {},
    start() {},
    stop() {},
    buffer: null,
    loop: false,
    type: '',
  });
  g.AudioContext = class {
    currentTime = 0;
    sampleRate = 8000;
    state = 'running';
    destination = {};
    resume() {}
    createGain() {
      return node();
    }
    createOscillator() {
      return node();
    }
    createBiquadFilter() {
      return node();
    }
    createBufferSource() {
      return node();
    }
    createBuffer(_c: number, n: number) {
      return { getChannelData: () => new Float32Array(n) };
    }
  };

  const calls: Calls = { req: 0, created: [] };
  if (opts.notif) {
    const n = opts.notif;
    class FakeNotification {
      static permission: NotificationPermission = n.initial ?? 'default';
      constructor(t: string, o?: NotificationOptions) {
        calls.created.push([t, o]);
      }
      static async requestPermission() {
        calls.req++;
        FakeNotification.permission = n.grant ? 'granted' : 'denied';
        return FakeNotification.permission;
      }
    }
    g.Notification = FakeNotification;
  } else delete g.Notification;
  Object.defineProperty(document, 'hidden', { value: false, configurable: true });

  const app = await import('../src/app');
  app.init();
  return {
    calls,
    app,
    timer: await import('../src/timer'),
    scene: await import('../src/scene'),
    backup: await import('../src/backup'),
  };
}

export const q = <T extends Element = HTMLElement>(s: string): T => document.querySelector<T>(s)!;
export const qa = <T extends Element = HTMLElement>(s: string): T[] => [...document.querySelectorAll<T>(s)];
export const text = (s: string): string => q(s).textContent ?? '';
export const dump = (): Record<string, string> => {
  const o: Record<string, string> = {};
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i)!;
    o[k] = localStorage.getItem(k)!;
  }
  return o;
};
export const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** Jump the clock forward (only Date is faked, so real timers keep working). */
export const jump = (ms: number) => vi.setSystemTime(Date.now() + ms);

/** Capture what exportData() downloads. */
export function captureDownload(): { json: () => unknown } {
  let body = '';
  g.Blob = class {
    t: string;
    constructor(p: string[]) {
      this.t = p.join('');
      body = this.t;
    }
  };
  URL.createObjectURL = ((b: { t: string }) => {
    body = b.t;
    return 'blob:x';
  }) as unknown as typeof URL.createObjectURL;
  URL.revokeObjectURL = () => {};
  HTMLAnchorElement.prototype.click = function () {};
  return { json: () => JSON.parse(body) };
}
