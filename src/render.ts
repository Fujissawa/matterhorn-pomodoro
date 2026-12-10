import { $ } from './dom';
import { cfg } from './config';
import { S, LABEL, dur, liveRemaining } from './state';
import { route, posAt } from './scene';
import { fmt } from './util';

export function buildBar(): void {
  const bar = $('bar');
  bar.innerHTML = '';
  for (let i = 0; i < 4; i++) {
    const parts: Array<[string, number]> = [
      ['f', cfg.focus],
      [i < 3 ? 's' : 'l', i < 3 ? cfg.short : cfg.long],
    ];
    parts.forEach(([k, v]) => {
      const s = document.createElement('i');
      s.style.flex = String(v);
      s.dataset.k = k;
      s.dataset.i = String(i);
      s.innerHTML = '<b></b>';
      bar.appendChild(s);
    });
  }
}

/** Redraws the clock, altitude, progress bar, climber and trail from the timer state. */
export function render(): void {
  const rem = liveRemaining(),
    m = Math.floor(rem / 60000),
    s = Math.floor((rem % 60000) / 1000 + (rem % 1000 ? 1 : 0));
  const mm = String(s === 60 ? m + 1 : m).padStart(2, '0'),
    ss = String(s === 60 ? 0 : s).padStart(2, '0');
  $('clock').textContent = mm + ':' + ss;
  S.remaining = S.running ? rem : S.remaining;
  const f = S.mode === 'focus' ? 1 - rem / dur('focus') : 0;
  const p = Math.min(1, (S.done + f) / 4);
  const { cp, a0, a1 } = route;
  const alt = Math.round(a0 + p * (a1 - a0));
  $('alt').textContent = fmt(alt) + ' M';
  const nxt = cp.findIndex((c) => c.a > alt);
  $('next').textContent = nxt < 0 ? 'SUMMIT REACHED' : cp[nxt].n.toUpperCase();
  $('mode').textContent = LABEL[S.mode];
  $<HTMLSelectElement>('peak').disabled = S.running || S.done > 0 || S.mode !== 'focus';
  document.body.classList.toggle('rest', S.mode !== 'focus');
  $('go').textContent = S.running ? 'Pause' : rem < dur(S.mode) ? 'Resume' : 'Start';
  document.title = `${mm}:${ss} · ${LABEL[S.mode].toLowerCase()}`;

  // segmented bar
  const phase = 1 - rem / dur(S.mode);
  document.querySelectorAll<HTMLElement>('#bar i').forEach((seg) => {
    const i = Number(seg.dataset.i),
      k = seg.dataset.k;
    const w =
      k === 'f'
        ? i < S.done
          ? 1
          : i === S.done && S.mode === 'focus'
            ? phase
            : 0
        : i < S.done - 1 || (i === S.done - 1 && S.mode === 'focus')
          ? 1
          : i === S.done - 1 && S.mode !== 'focus'
            ? phase
            : 0;
    (seg.firstChild as HTMLElement).style.width = w * 100 + '%';
  });

  // climber + trail
  const pt = posAt(alt);
  $('me').setAttribute('transform', `translate(${pt.x},${pt.y})`);
  let d = 'M' + cp[0].x + ',' + cp[0].y;
  const n = Math.max(2, Math.round(p * 60));
  for (let i = 1; i <= n; i++) {
    const q = posAt(a0 + (p * (a1 - a0) * i) / n);
    d += ` L${q.x.toFixed(1)},${q.y.toFixed(1)}`;
  }
  $('walked').setAttribute('d', p > 0 ? d : '');
  cp.forEach((c, i) => {
    const g = $('cp' + i),
      on = alt >= c.a;
    g.setAttribute('class', on ? 'reached' : '');
    g.style.color = on ? '#6DC1EE' : '#9EA0A8';
  });
}
