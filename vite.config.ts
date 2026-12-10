import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { defineConfig, type Plugin } from 'vitest/config';
import { viteSingleFile } from 'vite-plugin-singlefile';

/* Content-Security-Policy. The app loads nothing from other sites, so everything is locked to its own origin.
   (A <meta> CSP cannot set frame-ancestors; if you host this behind a server you control, send that as a real header.) */
const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self' data:",
  "font-src 'self'",
  'frame-src https://www.youtube-nocookie.com', // only the optional video-sound player
  "connect-src 'self'",
  "worker-src 'self'",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
].join('; ');

/** Only for the normal site (dist/): adds the CSP, the manifest links and writes the service worker. */
function siteHardening(outDir: string): Plugin {
  return {
    name: 'matterhorn-site-hardening',
    apply: 'build',
    transformIndexHtml() {
      return [
        { tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: CSP }, injectTo: 'head-prepend' },
        { tag: 'link', attrs: { rel: 'manifest', href: './manifest.webmanifest' }, injectTo: 'head' },
        { tag: 'link', attrs: { rel: 'apple-touch-icon', href: './icons/apple-touch-icon.png' }, injectTo: 'head' },
      ];
    },
    closeBundle() {
      // list every file of the finished build (hashed assets and the public/ files) for the offline cache
      const files: string[] = [];
      const walk = (dir: string): void => {
        for (const name of readdirSync(dir)) {
          const p = join(dir, name);
          if (statSync(p).isDirectory()) walk(p);
          else files.push(relative(outDir, p).split(sep).join('/'));
        }
      };
      walk(outDir);
      const list = files.filter((f) => f !== 'sw.js').sort();
      const hash = createHash('sha256');
      list.forEach((f) => hash.update(f).update(readFileSync(join(outDir, f))));
      const precache = ['./', ...list.map((f) => './' + f)];
      let sw = readFileSync('pwa/sw.js', 'utf8');
      const fill = (token: string, value: string): void => {
        if (!sw.includes(token)) throw new Error(`pwa/sw.js has no ${token} placeholder`); // fail loudly, never ship a broken worker
        sw = sw.replace(token, value);
      };
      fill("'matterhorn-__VERSION__'", `'matterhorn-${hash.digest('hex').slice(0, 10)}'`);
      fill('const PRECACHE = __PRECACHE__;', `const PRECACHE = ${JSON.stringify(precache, null, 2)};`);
      writeFileSync(join(outDir, 'sw.js'), sw);
    },
  };
}

// `npm run build`         -> dist/         (normal site: hashed JS/CSS/font, CSP, installable, works offline; for GitHub Pages)
// `npm run build:single`  -> dist-single/  (ONE self-contained index.html you can double-click; no service worker)
export default defineConfig(({ mode }) => {
  const single = mode === 'single';
  return {
    base: './',
    define: { __PWA__: JSON.stringify(!single) },
    plugins: single ? [viteSingleFile()] : [siteHardening('dist')],
    build: single ? { outDir: 'dist-single', assetsInlineLimit: 100_000_000, cssCodeSplit: false } : { outDir: 'dist' },
    test: { environment: 'jsdom', include: ['tests/**/*.test.ts'] },
  };
});
