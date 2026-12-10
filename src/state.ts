import type { Mode, TimerState } from './types';
import { cfg } from './config';

export const LABEL: Record<Mode, string> = { focus: 'FOCUS', short: 'SHORT BREAK', long: 'LONG BREAK' };

export const S: TimerState = { mode: 'focus', done: 0, running: false, endAt: 0, remaining: 0, preview: false };

export const dur = (m: Mode): number => cfg[m] * 60000;

export const liveRemaining = (): number => (S.running ? Math.max(0, S.endAt - Date.now()) : S.remaining);
