/* Optional "video sound": a YouTube video played in a small visible player, started and stopped with the focus
   timer just like the brown noise.

   Privacy and security choices:
   - Nothing is requested from YouTube until the person turns the sound on (the player is created lazily).
   - The privacy-enhanced domain youtube-nocookie.com is used.
   - The Content-Security-Policy only allows framing that one origin (see vite.config.ts); no YouTube script is
     loaded into our page. We talk to the player with postMessage commands, the same way lite-youtube-embed does.
   - YouTube's embed rules ask for a visible player of at least 200x200 px, so the player is shown in a panel
     whenever the sound is on (and hidden when it is off). It is not used as a hidden, audio-only source. */
import { $ } from './dom';
import { cfg, saveConfig } from './config';
import { load, store } from './storage';

const ORIGIN = 'https://www.youtube-nocookie.com';
const EMBED = ORIGIN + '/embed/';
/** Where the video was (seconds), so it picks up at the same point after a reload, a closed tab or a power cut. */
const TKEY = 'matterhorn-video';

/** YouTube embeds do not work from file:// (no origin to identify the page), so the single-file build disables this. */
export const videoSupported = (): boolean => location.protocol === 'http:' || location.protocol === 'https:';

let frame: HTMLIFrameElement | null = null;
let wantPlaying = false;
/** Last position the player reported, and the last one written to storage. */
let pos = 0;
let savedPos = 0;
/** Position to jump to once the player reports where it is, in case it ignored the `start` parameter. */
let pendingSeek = 0;

function loadPos(): number {
  const t = Number(load<{ t?: unknown }>(TKEY, {}).t);
  return isFinite(t) && t > 0 ? Math.floor(t) : 0;
}

/** Saves the video position. Called by the timer's heartbeat and when the page closes. */
export function saveVideoTime(): void {
  const t = Math.floor(pos);
  if (!frame || t <= 0 || t === savedPos) return;
  savedPos = t;
  store(TKEY, { t });
}

/** The player reports its state (when asked to with "listening"). Only its own messages are trusted. */
function onMessage(e: MessageEvent): void {
  if (!frame || e.source !== frame.contentWindow || e.origin !== ORIGIN) return;
  let d: unknown;
  try {
    d = typeof e.data === 'string' ? JSON.parse(e.data) : e.data;
  } catch {
    return;
  }
  const info = (d as { event?: unknown; info?: { currentTime?: unknown } } | null)?.info;
  const t = Number(info?.currentTime);
  if ((d as { event?: unknown }).event !== 'infoDelivery' || !isFinite(t) || t < 0) return;
  if (pendingSeek) {
    if (t < pendingSeek - 5) command('seekTo', [pendingSeek, true]);
    pendingSeek = 0;
    if (t < 1) return; // still at the start: the seek above is on its way
  }
  pos = t;
}

/** Player commands. targetOrigin is '*' on purpose: the messages are only "play", "pause" and a volume number, and a
    wrong target origin would make the player silently ignore them. */
function command(func: string, args: unknown[] | '' = ''): void {
  try {
    frame?.contentWindow?.postMessage(JSON.stringify({ event: 'command', func, args }), '*');
  } catch {
    /* the frame is gone or not ready: the next sync sends the command again */
  }
}

/** Sends the state we want. Called on every sync, and again after the player has had time to start. */
function applyState(): void {
  command('setVolume', [cfg.vol]);
  command(wantPlaying ? 'playVideo' : 'pauseVideo');
}

function createFrame(autoplay: boolean): HTMLIFrameElement {
  const f = document.createElement('iframe');
  const start = loadPos();
  pos = savedPos = pendingSeek = start;
  const q = new URLSearchParams({
    enablejsapi: '1', // lets us send play / pause / volume commands
    loop: '1', // looping a single video needs the playlist parameter to be the same video
    playlist: cfg.vid,
    playsinline: '1',
    rel: '0',
    autoplay: autoplay ? '1' : '0',
    origin: location.origin,
  });
  if (start) q.set('start', String(start));
  f.src = `${EMBED}${encodeURIComponent(cfg.vid)}?${q}`;
  f.title = 'Video sound player';
  f.allow = 'autoplay; encrypted-media; picture-in-picture';
  f.referrerPolicy = 'strict-origin-when-cross-origin';
  f.addEventListener('load', () => {
    // the player's own scripts may need a moment after the page loads: send the state a few times (it is idempotent)
    [0, 1500, 4000].forEach((ms) =>
      setTimeout(() => {
        applyState();
        // ask the player to report its position (infoDelivery messages), so it can be saved
        try {
          f.contentWindow?.postMessage(JSON.stringify({ event: 'listening', id: 'vsound', channel: 'widget' }), ORIGIN);
        } catch {
          /* not ready */
        }
      }, ms),
    );
  });
  $('vbox').appendChild(f);
  return f;
}

/** Makes the player match the settings. `play` = the sound should be audible right now. */
export function syncVideo(play: boolean): void {
  wantPlaying = cfg.video && play;
  const panel = $('vpanel');
  if (cfg.video && !frame && wantPlaying) frame = createFrame(true); // first use: this is when YouTube is contacted
  panel.hidden = !(cfg.video && frame);
  if (frame) applyState();
}

/** Volume slider (0-100): the same slider drives the brown noise and the video. */
export function setVideoVolume(): void {
  command('setVolume', [cfg.vol]);
}

function paintLink(): void {
  $<HTMLAnchorElement>('vlink').href = `https://www.youtube.com/watch?v=${encodeURIComponent(cfg.vid)}`;
}

/** Switches to another video (chosen in Settings). It starts from the beginning, and if the sound is playing it
    carries on with the new video. */
export function setVideo(id: string): void {
  if (id === cfg.vid) return;
  cfg.vid = id;
  saveConfig();
  store(TKEY, null); // the saved position belonged to the old video
  pos = savedPos = pendingSeek = 0;
  frame?.remove();
  frame = null;
  paintLink();
  syncVideo(wantPlaying);
}

export function initVideo(): void {
  paintLink();
  addEventListener('message', onMessage);
}
