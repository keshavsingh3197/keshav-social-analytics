// Every built-in UI string must exist in both languages; Hindi must be Devanagari, not transliteration.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';

const dir = new URL('../src/app/core/i18n/strings/', import.meta.url);
const files = readdirSync(dir).filter(f => f.endsWith('.strings.ts'));
const sections = await Promise.all(files.map(async f => Object.values(await import(new URL(f, dir).href))[0]));

// Values that are intentionally identical in both languages (product names / pure formats).
const SAME_BY_DESIGN = new Set([
  'social.policy.studio',
  'social.admin.httpCode',
  'social.analyzer.revenueValue',
  'social.earnings.nicheOption',
  'social.dash.rpmSuffix',
]);

test('string sections are found', () => {
  assert.ok(files.length >= 7, files.join(','));
});

test('no key is defined twice across sections', () => {
  const seen = new Map();
  files.forEach((file, i) => {
    for (const key of Object.keys(sections[i])) {
      assert.ok(!seen.has(key), `${key} in ${file} and ${seen.get(key)}`);
      seen.set(key, file);
    }
  });
});

test('every key has non-empty English and Hindi text', () => {
  for (const section of sections) {
    for (const [key, pair] of Object.entries(section)) {
      assert.equal(pair.length, 2, key);
      assert.ok(pair[0].trim(), `${key} en empty`);
      assert.ok(pair[1].trim(), `${key} hi empty`);
    }
  }
});

test('Hindi values are Devanagari and English values contain none', () => {
  const devanagari = /[ऀ-ॿ]/;
  for (const section of sections) {
    for (const [key, [en, hi]] of Object.entries(section)) {
      assert.ok(!devanagari.test(en), `${key}: English text contains Devanagari`);
      if (SAME_BY_DESIGN.has(key)) continue;
      assert.ok(devanagari.test(hi), `${key}: Hindi text has no Devanagari: ${hi}`);
    }
  }
});

test('placeholders match between languages', () => {
  const names = s => [...s.matchAll(/\{(\w+)\}/g)].map(m => m[1]).sort().join(',');
  for (const section of sections) {
    for (const [key, [en, hi]] of Object.entries(section)) {
      assert.equal(names(hi), names(en), `${key}: placeholders differ`);
    }
  }
});

test('every literal translation key used in the app has built-in text', async () => {
  const { readFileSync } = await import('node:fs');
  const { join } = await import('node:path');
  const { fileURLToPath } = await import('node:url');
  const appDir = fileURLToPath(new URL('../src/app/', import.meta.url));
  const known = new Set(sections.flatMap(s => Object.keys(s)));
  const walk = d => readdirSync(d, { withFileTypes: true }).flatMap(e =>
    e.isDirectory() ? walk(join(d, e.name)) : (e.name.endsWith('.ts') && !e.name.endsWith('.strings.ts') ? [join(d, e.name)] : []));
  const missing = [];
  // ecosystem-config.service.ts reads central config *values* (not translations) by key.
  for (const file of walk(appDir).filter(f => !f.endsWith('ecosystem-config.service.ts'))) {
    const src = readFileSync(file, 'utf8');
    for (const m of src.matchAll(/['"]((?:social|ecosystem)\.[A-Za-z0-9_.]+)['"]/g)) {
      const key = m[1];
      if (key.endsWith('.') || key === 'social.language' || key === 'social.language.visitorSet') continue;
      if (!known.has(key)) missing.push(`${key} (${file})`);
    }
  }
  assert.deepEqual(missing, []);
});
