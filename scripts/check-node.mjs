// Runs before `npm test`. The unit tests use jsdom 31, which needs a Node that has zlib.createZstdDecompress
// (Node 22.15+). On an older Node the failure is cryptic ("Cannot read properties of undefined (reading 'bind')"),
// so say what is wrong and how to fix it.
//
// Deliberately uses a default import and a feature check: a named import of a missing export would itself
// crash with a confusing SyntaxError before this code could run.
import zlib from 'node:zlib';
import { readFileSync } from 'node:fs';

if (typeof zlib.createZstdDecompress !== 'function') {
  const { engines } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
  console.error(`
  The unit tests need a newer Node.js than the one you are running (${process.version}).
  Required: ${engines.node}

  Fix:  nvm install 22 && nvm use      (https://github.com/nvm-sh/nvm)
  Then: rm -rf node_modules && npm install

  typecheck, lint and build still work on your current Node; only the tests need the upgrade.
`);
  process.exit(1);
}
