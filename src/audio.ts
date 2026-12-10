import { cfg } from './config';

type Note = [frequency: number, delay: number];

let ac: AudioContext | undefined;

export function ctx(): AudioContext {
  if (!ac) {
    const Ctor =
      window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    ac = new Ctor();
  }
  if (ac.state === 'suspended') void ac.resume();
  return ac;
}

export function bell(f: number, t0: number, len = 2.4, vol = 0.17): void {
  const a = ctx(),
    g = a.createGain(),
    h = a.createGain();
  h.gain.value = 0.22;
  const o = a.createOscillator(),
    o2 = a.createOscillator();
  o.frequency.value = f;
  o2.frequency.value = f * 2.76; // inharmonic partial = bell-like
  o.connect(g);
  o2.connect(h);
  h.connect(g);
  g.connect(a.destination);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(vol, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + len);
  o.start(t0);
  o2.start(t0);
  o.stop(t0 + len);
  o2.stop(t0 + len);
}

export function play(seq: Note[]): void {
  const t = ctx().currentTime + 0.05;
  seq.forEach(([f, d]) => bell(f, t + d));
}

export const SND: Record<'rest' | 'go' | 'summit', Note[]> = {
  rest: [
    [1046.5, 0],
    [783.99, 0.4],
    [659.25, 0.8],
  ],
  go: [
    [392, 0],
    [523.25, 0.3],
    [659.25, 0.6],
  ],
  summit: [
    [523.25, 0],
    [659.25, 0.25],
    [783.99, 0.5],
    [1046.5, 0.75],
    [1318.5, 1.1],
  ],
};

/* Brown noise for focus: a steady, deep rumble. Stereo (independent L/R noise) and looped
   with a cross-fade, so there is no click at the seam. */
function brownNoise(a: AudioContext): AudioBuffer {
  const sr = a.sampleRate,
    n = sr * 10,
    xf = (sr * 1.5) | 0,
    buf = a.createBuffer(2, n, sr);
  for (let c = 0; c < 2; c++) {
    const x = new Float32Array(n + xf);
    let b = 0;
    for (let i = 0; i < x.length; i++) {
      b = (b + 0.02 * (Math.random() * 2 - 1)) / 1.02;
      x[i] = b * 3.5;
    }
    const y = buf.getChannelData(c);
    for (let i = 0; i < n; i++) {
      if (i < xf) {
        const k = i / xf;
        y[i] = x[i] * Math.sqrt(k) + x[n + i] * Math.sqrt(1 - k);
      } else y[i] = x[i];
    }
  }
  return buf;
}

interface BrownHandle {
  vol(v: number): void;
  stop(): void;
}

function startBrown(a: AudioContext): BrownHandle {
  const src = a.createBufferSource();
  src.buffer = brownNoise(a);
  src.loop = true;
  const lp = a.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 650;
  lp.Q.value = 0.5;
  const hp = a.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = 28;
  const master = a.createGain();
  master.gain.value = 0;
  src.connect(lp);
  lp.connect(hp);
  hp.connect(master);
  master.connect(a.destination);
  src.start();
  master.gain.setValueAtTime(0, a.currentTime);
  master.gain.linearRampToValueAtTime(cfg.vol / 100, a.currentTime + 3);
  return {
    vol(v) {
      const t = a.currentTime;
      master.gain.cancelScheduledValues(t);
      master.gain.setTargetAtTime(v, t, 0.1);
    },
    stop() {
      const t = a.currentTime;
      master.gain.cancelScheduledValues(t);
      master.gain.setValueAtTime(master.gain.value, t);
      master.gain.linearRampToValueAtTime(0, t + 1.2);
      setTimeout(() => {
        try {
          src.stop();
        } catch {
          /* already stopped */
        }
        master.disconnect();
      }, 1400);
    },
  };
}

let brown: BrownHandle | null = null;

/** Start or stop the brown noise so that it matches `want`. */
export function setBrown(want: boolean): void {
  if (brown && !want) {
    brown.stop();
    brown = null;
  }
  if (want && !brown) brown = startBrown(ctx());
}

export function setBrownVolume(v: number): void {
  brown?.vol(v);
}
