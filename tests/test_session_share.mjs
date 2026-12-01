import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const imported = await import('../public/session_share.js');
const SS = imported.default || globalThis.SessionShare;

test('parses session ids and rejects hostile input', () => {
  assert.equal(SS.parseSessionQuery('?session=flt-abc_123'), 'flt-abc_123');
  assert.equal(SS.parseSessionQuery('?theme=dark&session=XYZ.9:A'), 'XYZ.9:A');
  assert.equal(SS.parseSessionQuery('?session='), null);
  assert.equal(SS.parseSessionQuery('?session=../../etc'), null);
  assert.equal(SS.parseSessionQuery('?session=<script>'), null);
  assert.equal(SS.parseSessionQuery(''), null);
  assert.equal(SS.parseSessionQuery('?theme=dark'), null);
  assert.equal(SS.parseSessionQuery(null), null);
});

test('builds links preserving theme/embed params', () => {
  assert.equal(SS.buildSessionQuery('', 'flt-1'), '?session=flt-1');
  assert.equal(SS.buildSessionQuery('?theme=dark', 'flt-1'), '?theme=dark&session=flt-1');
  assert.equal(SS.buildSessionQuery('?session=old&theme=dark', 'flt-2'), '?theme=dark&session=flt-2');
  assert.equal(SS.buildSessionQuery('?session=old', null), '');
  assert.equal(SS.buildSessionQuery('?session=old', 'bad id!'), '');
});

test('deck wires session deep links with textContent-safe handlers', () => {
  for (const f of ['public/session_share.js', 'public/flight_deck.js', 'public/index.html']) {
    assert.ok(fs.existsSync(path.join(ROOT, f)), `missing ${f}`);
  }
  const html = fs.readFileSync(path.join(ROOT, 'public', 'index.html'), 'utf8');
  for (const needle of ['session_share.js', 'btnCopySessionLink', 'Copy Session Link']) {
    assert.ok(html.includes(needle), `index.html missing: ${needle}`);
  }
  const js = fs.readFileSync(path.join(ROOT, 'public', 'flight_deck.js'), 'utf8');
  for (const needle of ['syncSessionUrl', 'deepLinkedSessionId', 'SessionShare.parseSessionQuery', 'SessionShare.buildSessionQuery', 'btnCopySessionLink']) {
    assert.ok(js.includes(needle), `flight_deck.js missing: ${needle}`);
  }
  const span = js.slice(js.indexOf('function syncSessionUrl'), js.indexOf('function syncSessionUrl') + 2000);
  assert.ok(!/\.innerHTML\s*=/.test(span), 'deep-link path must not use innerHTML');
});
