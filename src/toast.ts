import { $ } from './dom';
import { play } from './audio';

interface Item {
  m: string;
  q?: boolean;
}
const queue: Item[] = [];
let busy = false;

/** Shows a short message at the top. `quiet` = no chime. Messages queue up and show one after another. */
export function toast(msg: string, quiet?: boolean): void {
  queue.push({ m: msg, q: quiet });
  if (!busy) next();
}

function next(): void {
  const it = queue.shift(),
    t = $('toast');
  if (!it) {
    busy = false;
    return;
  }
  busy = true;
  t.textContent = it.m;
  t.classList.add('show');
  if (!it.q) {
    try {
      play([
        [659.25, 0],
        [987.77, 0.22],
      ]);
    } catch {
      /* no audio available */
    }
  }
  setTimeout(() => {
    t.classList.remove('show');
    setTimeout(next, 350);
  }, 3600);
}
