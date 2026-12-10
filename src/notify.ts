import { $ } from './dom';
import { cfg, saveConfig } from './config';
import { toast } from './toast';

/* Alerts (desktop notifications). The browser permission is asked only when the person clicks "Alerts",
   never as a side effect of pressing Start. */

const supported = (): boolean => 'Notification' in window;

export function notify(msg: string): void {
  try {
    if (supported() && cfg.notify && Notification.permission === 'granted' && document.hidden)
      new Notification('Matterhorn', { body: msg });
  } catch {
    /* notifications unavailable */
  }
}

type NtfState = 'unsupported' | 'blocked' | 'on' | 'off';
function ntfState(): NtfState {
  if (!supported()) return 'unsupported';
  if (Notification.permission === 'denied') return 'blocked';
  return cfg.notify && Notification.permission === 'granted' ? 'on' : 'off';
}

export function paintNtf(): void {
  const b = $<HTMLButtonElement>('ntf'),
    st = ntfState();
  b.hidden = st === 'unsupported';
  b.textContent = { on: 'Alerts on', off: 'Alerts off', blocked: 'Alerts blocked', unsupported: '' }[st];
  b.setAttribute('aria-pressed', String(st === 'on'));
  b.disabled = st === 'blocked';
  b.title =
    st === 'blocked'
      ? 'Notifications are blocked for this site. Allow them in the browser site settings, then reload.'
      : 'Get a desktop notification when a phase ends while this tab is in the background';
}

/** One quiet tip at the first Start, instead of a permission pop-up. */
export function hintAlerts(): void {
  if (supported() && Notification.permission === 'default' && !cfg.hinted) {
    cfg.hinted = true;
    saveConfig();
    toast('Tip: turn on "Alerts" to hear about it when a session ends in another tab.', true);
  }
}

export function initNotify(): void {
  $('ntf').onclick = async () => {
    if (ntfState() === 'on') {
      cfg.notify = false;
      saveConfig();
      paintNtf();
      return;
    }
    let p: string = 'denied';
    try {
      p = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
    } catch {
      /* ignore */
    }
    cfg.notify = p === 'granted';
    saveConfig();
    paintNtf();
    if (cfg.notify) {
      try {
        new Notification('Matterhorn', {
          body: 'Alerts are on. You will be told when a phase ends while this tab is in the background.',
        });
      } catch {
        /* ignore */
      }
    }
  };
  paintNtf();
}
