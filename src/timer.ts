import type { Mode } from './types';
import { cfg } from './config';
import { S, dur, liveRemaining } from './state';
import { load, store } from './storage';
import { ctx, bell, play, SND, setBrown } from './audio';
import { notify, hintAlerts } from './notify';
import { toast } from './toast';
import { addSession } from './studylog';
import { askTopic } from './topics';
import { summit } from './peakui';
import { buildBar, render } from './render';
import { saveVideoTime, syncVideo } from './video';

/** The ambient sound (brown noise or the video) plays only while focusing, or as a preview when toggled with the timer stopped. */
export function syncAmbient(): void {
  const live = S.mode === 'focus' && (S.running || S.preview);
  setBrown(cfg.brown && live);
  syncVideo(cfg.video && live);
}

/** Moves to the next phase. `natural` = the time ran out (counts as finished). `quiet` = no sound or notification. */
export function advance(natural?: boolean, quiet?: boolean): void {
  const was = S.mode;
  if (was === 'focus') {
    if (natural) {
      S.done++;
      askTopic(addSession());
      if (S.done >= 4) summit();
    }
    S.mode = S.done >= 4 ? 'long' : 'short';
    if (natural && !quiet) play(S.done >= 4 ? SND.summit : SND.rest);
    if (!quiet) notify(S.done >= 4 ? 'Summit reached. Take a long break.' : 'Focus session done. Time to rest.');
  } else {
    if (was === 'long') S.done = 0;
    S.mode = 'focus';
    if (natural && !quiet) {
      play(SND.go);
      notify('Break over. Back to climbing.');
    }
  }
  S.remaining = dur(S.mode);
  if (S.running) S.endAt = Date.now() + S.remaining;
  buildBar();
  syncAmbient();
  saveTimer();
}

export function toggle(): void {
  S.preview = false;
  if (S.running) {
    S.remaining = liveRemaining();
    S.running = false;
  } else {
    ctx();
    S.running = true;
    S.endAt = Date.now() + S.remaining;
    bell(440, ctx().currentTime + 0.02, 0.7, 0.07);
    hintAlerts();
  }
  saveTimer();
  syncAmbient();
  render();
}

export function reset(): void {
  S.preview = false;
  S.running = false;
  S.mode = 'focus';
  S.done = 0;
  S.remaining = dur('focus');
  buildBar();
  syncAmbient();
  saveTimer();
  render();
}

/* Timer state survives a reload, a closed tab or a computer that switched off. While running, the state is saved
   every few seconds (a heartbeat), and marked `closed` when the page is closed normally. Rules when the page opens again:
   - the page did NOT close normally (power loss, crash, battery died while asleep) and the heartbeat is old: the
     timer is restored PAUSED with the time that was left at the last heartbeat, so no focus time is lost
   - still running: carry on with the exact time left
   - the phase ended in the last 15 min while away: counted as finished (no sound), then the next phase waits, paused
   - ended earlier than that: not counted; moves to the next phase, paused
   - paused: restored as it was; anything older than 12 h is dropped */
const TKEY = 'matterhorn-timer';
const isMode = (x: unknown): x is Mode => x === 'focus' || x === 'short' || x === 'long';
/** How often a running timer is saved. */
const BEAT = 5000;
/** A heartbeat older than this means no page was alive. Generous, because browsers slow timers in hidden tabs to
    about once a minute, and another open tab must not be taken for a dead one. */
const STALE = 90000;

/** `closed` = the page is being closed normally (not a crash or power loss). */
export function saveTimer(closed = false): void {
  if (!S.running && S.done === 0 && S.mode === 'focus' && Math.abs(S.remaining - dur('focus')) < 1000) {
    store(TKEY, null); // idle at the very start: nothing worth keeping
    return;
  }
  store(TKEY, {
    mode: S.mode,
    done: S.done,
    running: S.running,
    endAt: S.endAt,
    remaining: Math.round(liveRemaining()),
    saved: Date.now(),
    closed,
  });
}

export function restoreTimer(): void {
  const t = load<Record<string, unknown> | null>(TKEY, null);
  if (!t || Array.isArray(t)) return;
  const now = Date.now(),
    done = Math.floor(Number(t.done)),
    endAt = Number(t.endAt);
  if (!isMode(t.mode) || !(done >= 0 && done <= 4)) {
    store(TKEY, null);
    return;
  }
  const saved = Number(t.saved);
  // old saves have no `closed` field: they keep the old rules
  const crashed = t.running === true && t.closed === false && now - saved > STALE && endAt > saved;
  const ref = t.running && !crashed ? endAt : saved;
  if (!isFinite(ref) || now - ref > 12 * 36e5) {
    store(TKEY, null);
    return;
  }
  S.mode = t.mode;
  S.done = done;
  if (crashed) {
    S.running = false;
    S.remaining = Math.min(dur(S.mode), Math.max(1000, endAt - saved));
    toast('The page stopped unexpectedly (computer off?). Your timer was paused where it stopped: press Resume.', true);
  } else if (t.running && endAt > now) {
    S.running = true;
    S.endAt = Math.min(endAt, now + dur(S.mode));
    S.remaining = S.endAt - now;
    toast('Timer restored. It kept running while the page was closed.', true);
    if (S.mode === 'focus' && (cfg.brown || cfg.video)) toast('Click anywhere to bring the sound back.', true);
  } else if (t.running) {
    const was = S.mode,
      late = now - endAt;
    S.running = false;
    S.remaining = 0;
    if (late <= 15 * 6e4) {
      advance(true, true);
      toast((was === 'focus' ? 'Your focus session' : 'Your break') + ' ended while the page was closed.', true);
    } else {
      advance(false, true);
      toast('Your timer ran out while you were away and was not counted.', true);
    }
    S.running = false;
  } else {
    S.running = false;
    S.remaining = Math.min(dur(S.mode), Math.max(1000, Number(t.remaining) || dur(S.mode)));
  }
  syncAmbient();
  saveTimer();
}

/** Browsers only allow sound after a first click or key press. */
export function initTimer(): void {
  const unlockAudio = (): void => {
    try {
      ctx();
    } catch {
      /* no audio */
    }
    syncAmbient();
  };
  (['pointerdown', 'keydown'] as const).forEach((ev) => addEventListener(ev, unlockAudio, { once: true }));
  let lastBeat = Date.now();
  setInterval(() => {
    if (S.running) {
      S.remaining = Math.max(0, S.endAt - Date.now());
      if (S.remaining <= 0) advance(true);
    }
    if (Date.now() - lastBeat >= BEAT) {
      lastBeat = Date.now();
      if (S.running) saveTimer();
      saveVideoTime();
    }
    render();
  }, 250);
  // a normal close (tab, window, reload, shutdown that lets the browser quit) is marked, so it is not taken for a crash
  addEventListener('pagehide', () => {
    saveTimer(true);
    saveVideoTime();
  });
  // phones may kill a hidden page without any event: save the latest state while we still can
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      saveTimer();
      saveVideoTime();
    }
  });
}
