import type { Meta } from './types';
import { load, store } from './storage';
import { isRecord } from './util';

const KEY = 'matterhorn-meta';

/** Achievements unlocked, summits per mountain, small flags, and the date of the last backup. */
export const meta: Meta = { ach: {}, summits: {}, flags: {}, exported: null };

export function loadMeta(): void {
  const m = load<Record<string, unknown>>(KEY, {});
  if (isRecord(m.ach)) meta.ach = m.ach as Meta['ach'];
  if (isRecord(m.summits)) meta.summits = m.summits as Meta['summits'];
  if (isRecord(m.flags)) meta.flags = m.flags as Meta['flags'];
  if (typeof m.exported === 'string') meta.exported = m.exported;
}

export const saveMeta = (): void => store(KEY, meta);

/** How many times a mountain was summited. */
export const summits = (id: string): number => meta.summits[id] || 0;
