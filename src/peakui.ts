import { $ } from './dom';
import { PEAKS } from './peaks';
import { cfg } from './config';
import { meta, saveMeta, summits } from './meta';
import { checkAch } from './achievements';
import { setPeak } from './scene';
import { render } from './render';
import { toast } from './toast';
import { fmt } from './util';

/* Mountains unlock in order: summit one to open the next. */
export const unlocked = (i: number): boolean => i === 0 || summits(PEAKS[i - 1].id) > 0;

export function renderPeaks(): void {
  const sel = $<HTMLSelectElement>('peak');
  sel.innerHTML = '';
  PEAKS.forEach((p, i) => {
    const o = document.createElement('option');
    o.value = p.id;
    o.disabled = !unlocked(i);
    o.textContent = unlocked(i) ? `${p.name} · ${fmt(p.cp[3].a)} m` : `${p.name} · locked`;
    sel.appendChild(o);
  });
  sel.value = cfg.peak;
  sel.title = 'Choose your mountain (change it between climbs)';
}

/** Called when the 4th focus session of a climb finishes. */
export function summit(): void {
  const i = PEAKS.findIndex((p) => p.id === cfg.peak),
    P = PEAKS[i];
  meta.summits[P.id] = summits(P.id) + 1;
  saveMeta();
  toast(`Summit: ${P.name} ${fmt(P.cp[3].a)} m`);
  if (PEAKS[i + 1] && summits(P.id) === 1) toast('New mountain unlocked: ' + PEAKS[i + 1].name);
  checkAch();
  renderPeaks();
}

export function initPeakUI(): void {
  $<HTMLSelectElement>('peak').onchange = (e) => {
    setPeak((e.target as HTMLSelectElement).value);
    render();
  };
}
