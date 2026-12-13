import type { Config } from './types';
import { load, store } from './storage';
import { clampN } from './util';

/** The video sound used until the person picks another one in Settings. */
export const DEFAULT_VIDEO_ID = 'qB3g1rMye7Q';

/** YouTube video IDs are 11 characters of letters, digits, `-` and `_`. */
const VIDEO_ID_RE = /^[\w-]{11}$/;

/** Accepts a bare ID or any common YouTube link (watch?v=, youtu.be/, /shorts/, /embed/, /live/).
    Returns the video ID, or null when the text is not one. */
export function parseVideoId(input: string): string | null {
  const s = input.trim();
  if (VIDEO_ID_RE.test(s)) return s;
  let u: URL;
  try {
    u = new URL(/^[a-z][a-z0-9+.-]*:/i.test(s) ? s : 'https://' + s);
  } catch {
    return null;
  }
  const host = u.hostname.replace(/^(www|m|music)\./, '');
  let id: string | null = null;
  if (host === 'youtu.be') id = u.pathname.split('/')[1] ?? null;
  else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    id = u.searchParams.get('v');
    const m = u.pathname.match(/^\/(?:shorts|embed|live|v)\/([^/]+)/);
    if (!id && m) id = m[1];
  }
  return id && VIDEO_ID_RE.test(id) ? id : null;
}

export const cfg: Config = {
  focus: 50,
  short: 10,
  long: 15,
  brown: false,
  video: false,
  vid: DEFAULT_VIDEO_ID,
  vol: 60,
  peak: 'matterhorn',
  notify: false,
  hinted: false,
};

export const saveConfig = (): void => store('matterhorn', cfg);

export function loadConfig(): void {
  const d = load<Record<string, unknown>>('matterhorn', {});
  const target = cfg as unknown as Record<string, unknown>;
  for (const k of Object.keys(cfg)) if (typeof d[k] === typeof target[k]) target[k] = d[k]; // only known keys, right type
  cfg.focus = clampN(cfg.focus, 1, 120);
  cfg.short = clampN(cfg.short, 1, 60);
  cfg.long = clampN(cfg.long, 1, 90);
  cfg.vol = Math.min(100, Math.max(0, Number(cfg.vol) || 0));
  if (!VIDEO_ID_RE.test(cfg.vid)) cfg.vid = DEFAULT_VIDEO_ID;
  if (cfg.brown && cfg.video) cfg.video = false; // one ambient sound at a time
}
