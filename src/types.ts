export type Mode = 'focus' | 'short' | 'long';

export interface Config {
  focus: number;
  short: number;
  long: number;
  brown: boolean;
  video: boolean;
  /** YouTube ID of the video sound */
  vid: string;
  vol: number;
  peak: string;
  notify: boolean;
  hinted: boolean;
}

/** One day of the study log: `s` = finished focus sessions, `m` = ticked by hand,
    `t` = what was studied in each session (optional, in the order they were noted). */
export interface LogDay {
  s: number;
  m: number;
  t?: string[];
}
export type Log = Record<string, LogDay>;

export interface Todo {
  id: string;
  t: string;
  daily: boolean;
  created: string;
  done: Record<string, 1>;
}

export type FlagName = 'early' | 'night' | 'perfect';

export interface Meta {
  ach: Record<string, string>;
  summits: Record<string, number>;
  flags: Partial<Record<FlagName, 1>>;
  exported: string | null;
}

export interface Checkpoint {
  n: string;
  a: number;
  x: number;
  y: number;
  lx: number;
  ly: number;
}

export interface Peak {
  id: string;
  name: string;
  /** SVG markup of the silhouette. The Matterhorn (index 0) is drawn in index.html and read from there at start-up. */
  art: string | null;
  m0: string;
  m1: string;
  sky: string;
  trees: 'spruce' | 'acacia' | 'none';
  cp: Checkpoint[];
  route: string[];
}

export interface Streaks {
  cur: number;
  best: number;
  days: number;
}

export interface TimerState {
  mode: Mode;
  done: number;
  running: boolean;
  endAt: number;
  remaining: number;
  /** brown noise is playing as a preview (toggled while the timer is not running) */
  preview: boolean;
}
