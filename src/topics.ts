/* "What did you study?" After each finished focus session a small box asks what the session was about
   ("Bretton Woods"). The answer is stored with that day of the study log. Esc or Skip closes it; nothing is required. */
import { $ } from './dom';
import { addTopic, recentTopics } from './studylog';

/** The day the unanswered session was counted on (kept, so an answer typed after midnight lands on the right day). */
let pending: string | null = null;

export function askTopic(k: string): void {
  pending = k;
  const recent = recentTopics(),
    input = $<HTMLInputElement>('ask-in'),
    list = $('ask-recent');
  list.replaceChildren(
    ...recent.map((x) => {
      const o = document.createElement('option');
      o.value = x;
      return o;
    }),
  );
  input.value = recent[0] ?? ''; // usually the same subject as last time: Enter keeps it, typing replaces it
  $('ask').hidden = false;
  input.focus({ preventScroll: true });
  input.select();
}

export function closeAsk(): void {
  pending = null;
  $('ask').hidden = true;
  $<HTMLInputElement>('ask-in').blur();
}

export function initTopics(): void {
  $<HTMLFormElement>('ask').onsubmit = (e) => {
    e.preventDefault();
    if (pending) addTopic(pending, $<HTMLInputElement>('ask-in').value);
    closeAsk();
  };
  $('ask-skip').onclick = closeAsk;
  $('ask').addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeAsk();
  });
}
