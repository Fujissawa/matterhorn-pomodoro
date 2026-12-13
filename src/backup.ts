/* Backup: export / import / protected storage. */
import { $ } from './dom';
import { DATA_VERSION, canWrite } from './storage';
import { PEAKS } from './peaks';
import { meta, saveMeta, summits } from './meta';
import { log, saveLog, renderLog, cleanTopics, MAX_TOPICS } from './studylog';
import { ACH, checkAch } from './achievements';
import { todos, cleanTodo, saveTodos, renderTodos, MAX_TODOS } from './todos';
import { renderPeaks } from './peakui';
import { DATE_RE, isRecord, ymd } from './util';

const APP_ID = 'matterhorn-pomodoro';
let persisted = false;
let noteTimer: ReturnType<typeof setTimeout> | undefined;

export function status(): void {
  const last = meta.exported ? 'Last backup ' + meta.exported.slice(0, 10) : 'No backup yet';
  $('note').textContent = (persisted ? 'Storage protected' : 'Storage not protected') + ' · ' + last;
}

function note(msg: string): void {
  $('note').textContent = msg;
  clearTimeout(noteTimer);
  noteTimer = setTimeout(status, 7000);
}

/** Asks the browser not to clear our data automatically. Called after the first user action. */
async function protect(): Promise<void> {
  try {
    if (navigator.storage?.persist)
      persisted = (await navigator.storage.persisted()) || (await navigator.storage.persist());
  } catch {
    /* not supported */
  }
  status();
}

export function exportData(): void {
  const data = {
    app: APP_ID,
    version: DATA_VERSION,
    exported: new Date().toISOString(),
    log,
    todos,
    meta: { ach: meta.ach, summits: meta.summits, flags: meta.flags },
  };
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' }));
  a.download = 'matterhorn-backup-' + ymd(new Date()) + '.json';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  meta.exported = data.exported;
  saveMeta();
  checkAch();
  status();
  note('Backup downloaded. Keep the file somewhere safe.');
}

/** Import MERGES with the current data (higher count wins), so nothing is lost. The file is treated as untrusted. */
export function importData(file: File | undefined): void {
  if (!file) return;
  if (!canWrite) return note('Saving is turned off (your data comes from a newer version of the app).');
  if (file.size > 1e6) return note('File too large (max 1 MB).');
  const fr = new FileReader();
  fr.onload = () => {
    let d: unknown;
    try {
      d = JSON.parse(String(fr.result));
    } catch {
      return note('Not a valid JSON file.');
    }
    if (!isRecord(d) || d.app !== APP_ID || !isRecord(d.log)) return note('This is not a Matterhorn backup.');
    if ((Math.floor(Number(d.version)) || 1) > DATA_VERSION)
      return note('This backup comes from a newer version of the app. Update the app first.');

    let days = 0;
    for (const [k, r] of Object.entries(d.log)) {
      if (!DATE_RE.test(k) || !isRecord(r)) continue;
      const s = Math.min(99, Math.max(0, Math.floor(Number(r.s)) || 0)),
        m = r.m ? 1 : 0;
      if (!s && !m) continue;
      const cur = (log[k] ??= { s: 0, m: 0 });
      cur.s = Math.max(cur.s, s);
      cur.m = cur.m || m;
      const t = cleanTopics(r.t);
      if (t) {
        // merge: keep ours, add the imported notes we do not have yet (so importing twice adds nothing)
        const mine = (cur.t ??= []);
        t.forEach((x) => {
          if (!mine.includes(x) && mine.length < MAX_TOPICS) mine.push(x);
        });
      }
      days++;
    }
    const mm = isRecord(d.meta) ? d.meta : {};
    if (isRecord(mm.summits))
      for (const [id, n] of Object.entries(mm.summits))
        if (PEAKS.some((p) => p.id === id))
          meta.summits[id] = Math.max(summits(id), Math.min(999, Math.floor(Number(n)) || 0));
    if (isRecord(mm.ach))
      for (const [id, v] of Object.entries(mm.ach))
        if (ACH.some((a) => a.id === id) && !meta.ach[id]) meta.ach[id] = String(v).slice(0, 10);
    if (isRecord(mm.flags)) for (const f of ['early', 'night', 'perfect'] as const) if (mm.flags[f]) meta.flags[f] = 1;
    if (Array.isArray(d.todos))
      for (const raw of d.todos.slice(0, 100)) {
        const c = cleanTodo(raw);
        if (!c) continue;
        const ex = todos.find((x) => x.id === c.id);
        if (ex) Object.assign(ex.done, c.done);
        else if (todos.length < MAX_TODOS) todos.push(c);
      }
    saveLog();
    saveMeta();
    saveTodos();
    checkAch(true);
    renderLog();
    renderPeaks();
    renderTodos();
    note(`Imported ${days} days and merged them with your current data.`);
  };
  fr.readAsText(file);
}

export function initBackup(): void {
  $('exp').onclick = exportData;
  $('imp').onclick = () => $('impf').click();
  $<HTMLInputElement>('impf').onchange = (e) => {
    const input = e.target as HTMLInputElement;
    importData(input.files?.[0]);
    input.value = '';
  };
  addEventListener('click', () => void protect(), { once: true }); // storage persistence is requested after the first user action
  try {
    void navigator.storage?.persisted?.().then((p) => {
      persisted = p;
      status();
    });
  } catch {
    /* ignore */
  }
}
