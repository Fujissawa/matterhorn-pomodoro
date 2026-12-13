import { $ } from './dom';
import { cfg, saveConfig, parseVideoId, DEFAULT_VIDEO_ID } from './config';
import { S, dur } from './state';
import { setBrownVolume } from './audio';
import { initVideo, setVideo, setVideoVolume, videoSupported } from './video';
import { toast } from './toast';
import { buildBar, render } from './render';
import { toggle, reset, saveTimer, syncAmbient } from './timer';
import type { Mode } from './types';

function paintToggles(): void {
  const b = $('brown');
  b.textContent = cfg.brown ? 'Brown noise on' : 'Brown noise off';
  b.setAttribute('aria-pressed', String(cfg.brown));
  const v = $<HTMLButtonElement>('video');
  v.setAttribute('aria-pressed', String(cfg.video));
  if (videoSupported()) v.textContent = cfg.video ? 'Video sound on' : 'Video sound off';
  else {
    v.textContent = 'Video sound n/a';
    v.disabled = true;
    v.title =
      'The YouTube player needs the site to be opened over http(s), not from a local file. Use the hosted site or `npm run dev`.';
  }
}

/** One ambient sound at a time: turning one on turns the other off. */
function pickAmbient(which: 'brown' | 'video'): void {
  cfg[which] = !cfg[which];
  if (cfg[which]) cfg[which === 'brown' ? 'video' : 'brown'] = false;
  S.preview = cfg.brown || cfg.video;
  saveConfig();
  paintToggles();
  syncAmbient();
}

export function initControls(): void {
  $('go').onclick = toggle;
  $('reset').onclick = reset;
  $('brown').onclick = () => pickAmbient('brown');
  $('video').onclick = () => pickAmbient('video');
  const vol = $<HTMLInputElement>('vol');
  vol.value = String(cfg.vol);
  vol.oninput = () => {
    cfg.vol = Number(vol.value);
    saveConfig();
    setBrownVolume(cfg.vol / 100);
    setVideoVolume();
  };

  const vurl = $<HTMLInputElement>('vurl');
  vurl.value = cfg.vid;
  vurl.onchange = () => {
    const id = vurl.value.trim() ? parseVideoId(vurl.value) : DEFAULT_VIDEO_ID; // empty = back to the default
    if (id) setVideo(id);
    else toast('That is not a YouTube link or video ID.');
    vurl.value = cfg.vid;
  };

  const durations: Array<[string, Mode]> = [
    ['cf', 'focus'],
    ['cs', 'short'],
    ['cl', 'long'],
  ];
  durations.forEach(([id, k]) => {
    const input = $<HTMLInputElement>(id);
    input.value = String(cfg[k]);
    input.onchange = () => {
      const v = Math.max(1, Math.min(Number(input.max), Math.round(Number(input.value)) || cfg[k]));
      input.value = String(v);
      cfg[k] = v;
      saveConfig();
      buildBar();
      if (!S.running && S.mode === k) S.remaining = dur(k);
      saveTimer();
      render();
    };
  });

  addEventListener('keydown', (e) => {
    const target = e.target as HTMLElement;
    if (target.matches('input,select,textarea') || e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key.toLowerCase();
    if (k === ' ' && !target.matches('button')) {
      e.preventDefault();
      toggle();
    } else if (k === 'r') reset();
    else if (k === 'b') $('brown').click();
    else if (k === 'v') $('video').click();
  });
  initVideo();
  paintToggles();
}
