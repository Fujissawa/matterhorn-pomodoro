/** Tiny typed event bus. It lets the study log announce "a session finished" without importing the achievements. */
interface Events {
  session: Date;
  logChanged: undefined;
}
const handlers: { [K in keyof Events]: Array<(p: Events[K]) => void> } = { session: [], logChanged: [] };

export function on<K extends keyof Events>(k: K, f: (p: Events[K]) => void): void {
  handlers[k].push(f);
}
export function emit<K extends keyof Events>(k: K, p: Events[K]): void {
  handlers[k].forEach((f) => f(p));
}
