/* One versioned, defensive storage layer. Everything the app saves goes through here.
   DATA_VERSION history:  1 = settings only · 2 = + study log, achievements · 3 = + checklist, saved timer, schema version.
   To change the data format: bump DATA_VERSION and add a function to MIGRATIONS[n] that converts version n to n+1.
   A copy of the old data is kept before any real migration runs. */

export const DATA_VERSION = 3;
const VKEY = 'matterhorn-schema';
export const KEYS = ['matterhorn', 'matterhorn-study', 'matterhorn-meta', 'matterhorn-todos', 'matterhorn-timer'];
const MIGRATIONS: Record<number, () => void> = {};

export let canWrite = true; // false when the data was written by a NEWER app: read what we can, change nothing
export let dataNewer = false;

export function store(k: string, v: unknown): void {
  if (!canWrite) return;
  try {
    if (v === null) localStorage.removeItem(k);
    else localStorage.setItem(k, JSON.stringify(v));
  } catch {
    /* storage full or blocked: the app keeps working in memory */
  }
}

/** Never throws. A corrupted value is kept aside (not overwritten) and the fallback is used. */
export function load<T>(k: string, fb: T): T {
  let raw: string | null;
  try {
    raw = localStorage.getItem(k);
  } catch {
    return fb;
  }
  if (raw === null) return fb;
  try {
    const v: unknown = JSON.parse(raw);
    if (v && typeof v === 'object') return v as T;
  } catch {
    /* fall through to the stash below */
  }
  try {
    localStorage.setItem('matterhorn-corrupt-' + k + '-' + Date.now(), raw);
  } catch {
    /* ignore */
  }
  return fb;
}

export function migrate(): void {
  let v = 0;
  try {
    v = parseInt(localStorage.getItem(VKEY) ?? '', 10) || 0;
  } catch {
    /* ignore */
  }
  if (!v) {
    // no version stored = data from before versioning existed (v2), or a brand-new user
    let old = false;
    try {
      old = KEYS.some((k) => localStorage.getItem(k) !== null);
    } catch {
      /* ignore */
    }
    v = old ? 2 : DATA_VERSION;
  }
  if (v > DATA_VERSION) {
    canWrite = false;
    dataNewer = true;
    return;
  }
  for (let i = v; i < DATA_VERSION; i++) {
    const step = MIGRATIONS[i];
    if (!step) continue;
    try {
      const snap: Record<string, string> = {};
      KEYS.forEach((k) => {
        const r = localStorage.getItem(k);
        if (r !== null) snap[k] = r;
      });
      localStorage.setItem('matterhorn-premigration-v' + i, JSON.stringify(snap));
    } catch {
      /* ignore */
    }
    step();
  }
  try {
    localStorage.setItem(VKEY, String(DATA_VERSION));
  } catch {
    /* ignore */
  }
}
