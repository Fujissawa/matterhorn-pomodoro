export const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Rounds to an integer and keeps it between a and b (garbage becomes a). */
export const clampN = (v: unknown, a: number, b: number): number =>
  Math.min(b, Math.max(a, Math.round(Number(v)) || a));

export const ymd = (d: Date): string =>
  d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');

export const fmt = (n: number): string => n.toLocaleString('en-US');

export const isRecord = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
