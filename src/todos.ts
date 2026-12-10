/* Checklist. Each task is either "daily" (comes back every day, checked per day) or "today only".
   Task text is always inserted with textContent, never innerHTML (imported files are untrusted). */
import type { Todo } from './types';
import { $ } from './dom';
import { load, store } from './storage';
import { meta, saveMeta } from './meta';
import { checkAch } from './achievements';
import { toast } from './toast';
import { DATE_RE, ymd } from './util';

const KEY = 'matterhorn-todos';
export const MAX_TODOS = 30;

export const todos: Todo[] = [];

const uid = (): string => (Math.random().toString(36) + '00000000').slice(2, 10);

/** Validates one task coming from storage or from an imported file. Returns null if it is not usable. */
export function cleanTodo(x: unknown): Todo | null {
  if (!x || typeof x !== 'object') return null;
  const o = x as Record<string, unknown>;
  const t = typeof o.t === 'string' ? o.t.replace(/\s+/g, ' ').trim().slice(0, 80) : '';
  if (!t || typeof o.id !== 'string' || !/^[a-z0-9]{4,12}$/.test(o.id)) return null;
  const done: Record<string, 1> = {};
  if (o.done && typeof o.done === 'object') {
    const src = o.done as Record<string, unknown>;
    Object.keys(src)
      .filter((k) => DATE_RE.test(k) && src[k])
      .sort()
      .slice(-400)
      .forEach((k) => {
        done[k] = 1;
      });
  }
  return {
    id: o.id,
    t,
    daily: !!o.daily,
    created: typeof o.created === 'string' && DATE_RE.test(o.created) ? o.created : ymd(new Date()),
    done,
  };
}

export const saveTodos = (): void => store(KEY, todos);

export function loadTodos(): void {
  const a = load<unknown>(KEY, []);
  let list: Todo[] = [];
  if (Array.isArray(a))
    list = a
      .map(cleanTodo)
      .filter((x): x is Todo => x !== null)
      .slice(0, MAX_TODOS);
  const old = new Date();
  old.setDate(old.getDate() - 30);
  const lim = ymd(old);
  list = list.filter((x) => x.daily || x.created >= lim); // old "today only" tasks are dropped
  todos.splice(0, todos.length, ...list);
}

const todayItems = (): Todo[] => {
  const k = ymd(new Date());
  return todos.filter((x) => (x.daily ? x.created <= k : x.created === k));
};

function renderCount(): void {
  const k = ymd(new Date()),
    it = todayItems(),
    n = it.filter((x) => x.done[k]).length;
  $('todosum').textContent = it.length ? n + '/' + it.length : '';
  $('tempty').hidden = it.length > 0;
}

function setTodo(x: Todo, li: HTMLElement, on: boolean): void {
  const k = ymd(new Date());
  if (on) x.done[k] = 1;
  else delete x.done[k];
  li.classList.toggle('on', on);
  saveTodos();
  renderCount();
  const it = todayItems();
  if (on && it.length && it.every((i) => i.done[k])) {
    meta.flags.perfect = 1;
    saveMeta();
    checkAch();
  }
}

/** Two clicks, so a stray click cannot delete a task. */
function removeTodo(id: string, btn: HTMLButtonElement): void {
  if (btn.dataset.arm !== '1') {
    btn.dataset.arm = '1';
    btn.textContent = 'sure?';
    btn.classList.add('arm');
    setTimeout(() => {
      btn.dataset.arm = '';
      btn.textContent = '×';
      btn.classList.remove('arm');
    }, 3000);
    return;
  }
  const i = todos.findIndex((x) => x.id === id);
  if (i >= 0) todos.splice(i, 1);
  saveTodos();
  renderTodos();
}

export function renderTodos(): void {
  const k = ymd(new Date()),
    ul = $('tl');
  ul.innerHTML = '';
  todayItems().forEach((x) => {
    const li = document.createElement('li');
    li.className = 'ti' + (x.done[k] ? ' on' : '');
    const lab = document.createElement('label'),
      cb = document.createElement('input'),
      tx = document.createElement('span');
    cb.type = 'checkbox';
    cb.checked = !!x.done[k];
    cb.onchange = () => setTodo(x, li, cb.checked);
    tx.className = 'tt';
    tx.textContent = x.t;
    lab.append(cb, tx);
    const tag = document.createElement('i');
    tag.className = 'tg';
    tag.textContent = x.daily ? 'daily' : 'today';
    const rm = document.createElement('button');
    rm.type = 'button';
    rm.className = 'rm';
    rm.textContent = '×';
    rm.setAttribute('aria-label', 'Delete task: ' + x.t);
    rm.onclick = () => removeTodo(x.id, rm);
    li.append(lab, tag, rm);
    ul.appendChild(li);
  });
  renderCount();
}

export function initTodos(): void {
  $<HTMLFormElement>('addf').onsubmit = (e) => {
    e.preventDefault();
    const input = $<HTMLInputElement>('ti');
    const t = input.value.replace(/\s+/g, ' ').trim().slice(0, 80);
    if (!t) return;
    if (todos.length >= MAX_TODOS) {
      toast(`Checklist is full (max ${MAX_TODOS} tasks). Delete one first.`, true);
      return;
    }
    todos.push({ id: uid(), t, daily: $<HTMLSelectElement>('tk').value === 'd', created: ymd(new Date()), done: {} });
    input.value = '';
    saveTodos();
    renderTodos();
    input.focus();
  };
  setInterval(renderTodos, 60000); // new day: "today only" tasks clear, daily tasks reset
}
