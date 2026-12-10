import { describe, it, expect } from 'vitest';
import { boot, q, text } from './helpers';

const btn = () => q<HTMLButtonElement>('#ntf');
const click = async () => {
  await (btn().onclick as () => Promise<void>)();
};

describe('alerts (notifications)', () => {
  it('Start does NOT ask for permission; one quiet tip instead; the click does', async () => {
    const { calls, timer } = await boot({}, { notif: { grant: true } });
    q('#go').click();
    expect(calls.req).toBe(0);
    expect(text('#toast')).toMatch(/Tip: turn on "Alerts"/);
    expect(btn().hidden).toBe(false);
    expect(btn().textContent).toBe('Alerts off');

    await click();
    expect(calls.req).toBe(1);
    expect(btn().textContent).toBe('Alerts on');
    expect(calls.created.length).toBe(1); // the test notification

    Object.defineProperty(document, 'hidden', { value: true, configurable: true });
    timer.advance(true);
    expect(calls.created.length).toBe(2); // tab hidden: notified

    Object.defineProperty(document, 'hidden', { value: false, configurable: true });
    timer.advance(true);
    expect(calls.created.length).toBe(2); // tab visible: silent

    await click();
    expect(btn().textContent).toBe('Alerts off');
  });

  it('permission denied: button disabled and says blocked', async () => {
    await boot({}, { notif: { grant: false, initial: 'denied' } });
    expect(btn().disabled).toBe(true);
    expect(btn().textContent).toBe('Alerts blocked');
  });

  it('a browser without Notification: the button is hidden', async () => {
    await boot();
    expect(btn().hidden).toBe(true);
  });
});
