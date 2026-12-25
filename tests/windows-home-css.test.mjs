import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import test from 'node:test';
import { adaptWindowsHomeCss } from '../tools/windows-home-css.mjs';

test('Windows modern Home excludes every legacy hero chain, including media rules', async () => {
  const prefix = '__DREAM_SELECTOR_HOME_ROUTE__ > div:first-child';
  const source = `${prefix} { min-height: 248px; }\n@media (max-width: 800px) { ${prefix} { min-height: 100px; } }`;
  const guard = ':not(:where([class~="group/home-composer-layout"]))';
  const adapted = adaptWindowsHomeCss(source);
  assert.equal(adapted.split(prefix + guard).length, source.split(prefix).length);
  assert.equal(adapted.replaceAll(guard, ''), source,
    'Only the legacy home chain may change; shared colors and other routes remain intact');
  assert.ok(adapted.includes('@media'));
  const compiled = await fs.readFile(new URL('../windows/assets/dream-skin.css', import.meta.url), 'utf8');
  const compiledPrefix = '[role="main"]:has([data-testid="home-icon"]) > div:first-child';
  assert.equal(compiled.split(compiledPrefix + guard).length, compiled.split(compiledPrefix).length);
  assert.throws(() => adaptWindowsHomeCss('body {}'), /legacy selector missing/);
});
