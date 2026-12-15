// Language-resolution contract tests. Run with `npm test` (node --test; Node >= 22.18 strips TS types natively).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildLanguageCookie,
  interpolate,
  intlLocaleFor,
  languageFromNavigator,
  parseExplicitLanguage,
  readLanguageCookie,
  resolveLanguage,
} from '../src/app/core/i18n/locale-resolution.ts';

const hiBrowser = { navigatorLanguages: ['hi-IN', 'en-US'], navigatorLanguage: 'hi-IN' };
const enBrowser = { navigatorLanguages: ['en-GB', 'hi'], navigatorLanguage: 'en-GB' };

test('cookie wins over legacy key, browser and site default', () => {
  const r = resolveLanguage({ cookie: 'en', legacyStored: 'hi', ...hiBrowser, policy: { defaultLocale: 'hi' } });
  assert.deepEqual(r, { language: 'en', source: 'cookie' });
});

test('legacy key is used when there is no cookie', () => {
  const r = resolveLanguage({ cookie: null, legacyStored: 'hi', ...enBrowser });
  assert.deepEqual(r, { language: 'hi', source: 'legacy' });
});

test('browser language (navigator.languages order) is used when the visitor never chose', () => {
  assert.deepEqual(resolveLanguage({ ...hiBrowser }), { language: 'hi', source: 'browser' });
  assert.deepEqual(resolveLanguage({ ...enBrowser }), { language: 'en', source: 'browser' });
  // first supported tag wins, unsupported tags are skipped
  assert.equal(resolveLanguage({ navigatorLanguages: ['fr-FR', 'hi-IN', 'en'] }).language, 'hi');
  // falls back to navigator.language when navigator.languages is empty
  assert.equal(resolveLanguage({ navigatorLanguages: [], navigatorLanguage: 'hi-IN' }).language, 'hi');
});

test('site default does NOT override the browser language when the visitor never chose', () => {
  assert.equal(resolveLanguage({ ...hiBrowser, policy: { defaultLocale: 'en', enabledLocales: ['en', 'hi'] } }).language, 'hi');
  assert.equal(resolveLanguage({ ...enBrowser, policy: { defaultLocale: 'hi', enabledLocales: ['en', 'hi'] } }).language, 'en');
});

test('site default, then en, when nothing else matches', () => {
  const noMatch = { navigatorLanguages: ['fr-FR', 'de'] };
  assert.deepEqual(resolveLanguage({ ...noMatch, policy: { defaultLocale: 'hi' } }), { language: 'hi', source: 'site-default' });
  assert.deepEqual(resolveLanguage({ ...noMatch }), { language: 'en', source: 'fallback' });
  assert.deepEqual(resolveLanguage({}), { language: 'en', source: 'fallback' });
});

test('invalid stored values are ignored', () => {
  for (const bad of ['fr', 'hindi', 'HI-IN', 'en-US', '', ' ', 'null', '<script>']) {
    const r = resolveLanguage({ cookie: bad, legacyStored: bad, ...hiBrowser });
    assert.deepEqual(r, { language: 'hi', source: 'browser' }, `value ${JSON.stringify(bad)}`);
  }
  assert.equal(parseExplicitLanguage(' HI '), 'hi');
  assert.equal(parseExplicitLanguage('en-US'), null);
});

test('forceLocale uses the admin locale over every visitor signal', () => {
  const r = resolveLanguage({ cookie: 'en', legacyStored: 'en', ...enBrowser, policy: { forceLocale: true, defaultLocale: 'hi' } });
  assert.deepEqual(r, { language: 'hi', source: 'force' });
});

test('disabled locales are skipped; explicit choice ignored when switching is disallowed', () => {
  assert.equal(resolveLanguage({ cookie: 'hi', ...hiBrowser, policy: { defaultLocale: 'en', enabledLocales: ['en'] } }).language, 'en');
  const locked = resolveLanguage({ cookie: 'en', ...hiBrowser, policy: { defaultLocale: 'en', allowVisitorLanguageSwitch: false } });
  assert.deepEqual(locked, { language: 'hi', source: 'browser' });
});

test('navigator helper', () => {
  assert.equal(languageFromNavigator(['en_US']), 'en');
  assert.equal(languageFromNavigator(null, 'hi'), 'hi');
  assert.equal(languageFromNavigator(['ta-IN']), null);
});

test('reads ks_lang from document.cookie strictly', () => {
  assert.equal(readLanguageCookie('a=1; ks_lang=hi; b=2'), 'hi');
  assert.equal(readLanguageCookie('ks_lang=en'), 'en');
  assert.equal(readLanguageCookie('ks_lang=fr'), null);
  assert.equal(readLanguageCookie('xks_lang=hi'), null);
  assert.equal(readLanguageCookie(''), null);
});

test('cookie is shared across keshavsingh.in only on that domain', () => {
  const shared = buildLanguageCookie('hi', 'social.keshavsingh.in', 'https:');
  assert.match(shared, /^ks_lang=hi; path=\/; max-age=31536000; SameSite=Lax; Domain=\.keshavsingh\.in; Secure$/);
  assert.match(buildLanguageCookie('en', 'keshavsingh.in', 'https:'), /Domain=\.keshavsingh\.in/);
  const local = buildLanguageCookie('en', 'localhost', 'http:');
  assert.equal(local, 'ks_lang=en; path=/; max-age=31536000; SameSite=Lax');
  assert.doesNotMatch(buildLanguageCookie('hi', 'evilkeshavsingh.in', 'https:'), /Domain=/);
});

test('Intl locale and interpolation', () => {
  assert.equal(intlLocaleFor('hi'), 'hi-IN');
  assert.equal(intlLocaleFor('en'), 'en-IN');
  assert.equal(interpolate('{a} of {b} ({c})', { a: 1, b: 'two' }), '1 of two ({c})');
});
