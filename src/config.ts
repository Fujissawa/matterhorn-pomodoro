import type { Config } from './types';
import { load, store } from './storage';
import { clampN } from './util';

export const cfg: Config = {
  focus: 50,
  short: 10,
  long: 15,
  brown: false,
  video: false,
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
  if (cfg.brown && cfg.video) cfg.video = false; // one ambient sound at a time
}
