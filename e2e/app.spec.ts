import { test, expect, type Page } from '@playwright/test';

/** Collects console errors (CSP violations show up here as "Refused to ...") and every request URL. */
function watch(page: Page) {
  const errors: string[] = [];
  const urls: string[] = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('request', (r) => urls.push(r.url()));
  return { errors, urls };
}

test('loads cleanly: same-origin only, font bundled, no CSP violations', async ({ page, baseURL }) => {
  const w = watch(page);
  await page.goto('/');
  await expect(page.locator('#clock')).toHaveText('50:00');
  await page.waitForFunction(() =>
    document.fonts.ready.then(() => [...document.fonts].some((f) => f.family === 'Outfit' && f.status === 'loaded')),
  );
  expect(w.urls.filter((u) => !u.startsWith(baseURL!) && !u.startsWith('data:'))).toEqual([]);
  expect(w.errors).toEqual([]);
});

test('the Content-Security-Policy really blocks an injected inline script', async ({ page }) => {
  await page.goto('/');
  const ran = await page.evaluate(() => {
    const s = document.createElement('script'); // what an XSS payload would do
    s.textContent = 'window.__pwned = 1';
    document.head.appendChild(s);
    return (window as unknown as { __pwned?: number }).__pwned === 1;
  });
  expect(ran).toBe(false);
});

test('a running timer survives a reload', async ({ page }) => {
  await page.goto('/');
  await page.click('#go');
  await expect(page.locator('#go')).toHaveText('Pause');
  await page.reload();
  await expect(page.locator('#go')).toHaveText('Pause');
  await expect(page.locator('#clock')).toHaveText(/^(49:5\d|50:00)$/);
});

test('checklist: add, tick, survive a reload', async ({ page }) => {
  await page.goto('/');
  for (const [text, kind] of [
    ['Study AWS', 'd'],
    ['10 push-ups', 't'],
  ] as const) {
    await page.fill('#ti', text);
    await page.selectOption('#tk', kind);
    await page.press('#ti', 'Enter');
  }
  await page.locator('#tl input').first().check();
  await page.reload();
  await expect(page.locator('#todosum')).toHaveText('1/2');
  await expect(page.locator('#tl li')).toHaveCount(2);
});

test('study log: in December the graph goes Jan ... Nov Dec, with no Dec at the start', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-03T12:00:00'));
  await page.goto('/');
  const labels = await page.locator('#months span').allTextContents();
  expect(labels[0]).toBe('Jan');
  expect(labels[labels.length - 1]).toBe('Dec');
  expect(labels.filter((l) => l === 'Dec')).toHaveLength(1);
});

test('installable and offline: manifest + icons are served and the app reloads with no network', async ({
  page,
  context,
  request,
}) => {
  await page.goto('/');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload(); // now controlled by the service worker
  const manifest = await (await request.get('/manifest.webmanifest')).json();
  expect(manifest.display).toBe('standalone');
  for (const icon of manifest.icons) expect((await request.get('/' + icon.src)).ok(), icon.src).toBe(true);

  await context.setOffline(true);
  await page.reload();
  await expect(page.locator('#clock')).toHaveText('50:00');
  await expect(page.locator('#cells i.today')).toHaveCount(1);
  await context.setOffline(false);
});

for (const [name, w, h] of [
  ['laptop', 1366, 768],
  ['phone', 390, 844],
] as const) {
  test(`layout on a ${name}: nothing overlaps and the page does not scroll sideways`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await page.goto('/');
    const noScroll = await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
    expect(noScroll).toBe(true);
    const box = async (sel: string) => (await page.locator(sel).boundingBox())!;
    const [side, study, hud] = [await box('.side'), await box('#study'), await box('.hud')];
    const overlap = (a: typeof side, b: typeof side) =>
      a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
    expect(overlap(side, study), 'side vs study log').toBe(false);
    expect(overlap(hud, study), 'hud vs study log').toBe(false);
  });
}

/** A stand-in for YouTube: records the play/pause/volume commands the page posts to the player. */
const FAKE_PLAYER = `<!doctype html><title>fake</title><script>
window.addEventListener('message', (e) => { try { parent.postMessage({ fake: JSON.parse(e.data) }, '*'); } catch {} });
</script>`;

test('video sound: no YouTube traffic until turned on; then a CSP-allowed player that follows the timer', async ({
  page,
}) => {
  const w = watch(page);
  const commands: string[] = [];
  let embedUrl = '';
  await page.route('https://www.youtube-nocookie.com/**', (route) => {
    embedUrl = route.request().url();
    return route.fulfill({ contentType: 'text/html', body: FAKE_PLAYER });
  });
  await page.exposeFunction('record', (f: string) => commands.push(f));
  await page.addInitScript(() =>
    window.addEventListener('message', (e) => {
      const d = e.data as { fake?: { func: string } };
      if (d?.fake) (window as unknown as { record(f: string): void }).record(d.fake.func);
    }),
  );
  await page.goto('/');
  await expect(page.locator('#video')).toBeEnabled();
  expect(w.urls.some((u) => u.includes('youtube'))).toBe(false); // nothing before the click
  await expect(page.locator('#vpanel')).toBeHidden();

  await page.locator('#video').click();
  await expect(page.locator('#vbox iframe')).toBeVisible();
  await expect.poll(() => embedUrl).toContain('/embed/qB3g1rMye7Q?');
  expect(embedUrl).toContain('enablejsapi=1');
  const box = await page.locator('#vbox iframe').boundingBox();
  expect(box!.width).toBeGreaterThanOrEqual(200); // YouTube's minimum visible size
  expect(box!.height).toBeGreaterThanOrEqual(200);
  await expect.poll(() => commands).toContain('playVideo');

  await page.locator('#go').click(); // start the timer, then pause it
  await page.locator('#go').click();
  await expect.poll(() => commands[commands.length - 1]).toBe('pauseVideo');

  await page.locator('#brown').click(); // exclusive with brown noise
  await expect(page.locator('#vpanel')).toBeHidden();
  expect(w.errors.filter((e) => /Content Security Policy|Refused/i.test(e))).toEqual([]); // the CSP allowed the frame
});

test('the CSP allows framing only youtube-nocookie.com', async ({ page }) => {
  await page.goto('/');
  const csp = await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute('content');
  expect(csp).toContain('frame-src https://www.youtube-nocookie.com;');
  expect(csp).not.toMatch(/script-src[^;]*youtube/);
});

for (const vp of [
  { width: 1366, height: 768 },
  { width: 390, height: 844 },
]) {
  test(`video panel does not cover the timer controls (${vp.width}x${vp.height})`, async ({ page }) => {
    await page.setViewportSize(vp);
    await page.route('https://www.youtube-nocookie.com/**', (r) => r.fulfill({ contentType: 'text/html', body: 'x' }));
    await page.goto('/');
    await page.locator('#video').click();
    await expect(page.locator('#vpanel')).toBeVisible();
    const p = (await page.locator('#vpanel').boundingBox())!;
    for (const sel of ['#go', '#reset', '#clock', '#study']) {
      const b = (await page.locator(sel).boundingBox())!;
      const overlap = b.x < p.x + p.width && b.x + b.width > p.x && b.y < p.y + p.height && b.y + b.height > p.y;
      expect(overlap, `${sel} overlaps the video panel`).toBe(false);
    }
  });
}
