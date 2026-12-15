/**
 * Framework-free language resolution for SocialPulse.
 *
 * Kept free of Angular imports (and of non-erasable TypeScript syntax) so it can be unit tested
 * directly with `node --test` — see `frontend/test/locale-resolution.test.mjs`.
 *
 * Contract shared by every keshavsingh.in app:
 *  1. Only 'hi' and 'en' are supported.
 *  2. Initial language: admin forceLocale → visitor choice (ks_lang cookie, then the legacy
 *     localStorage key) → browser/system language (navigator.languages) → site default → 'en'.
 *  3. Picking a language writes the shared `ks_lang` cookie (Domain=.keshavsingh.in on that domain)
 *     so the choice follows the visitor across every keshavsingh.in app.
 */

export type LanguageCode = 'en' | 'hi';

export const SUPPORTED_LANGUAGE_CODES: readonly LanguageCode[] = ['en', 'hi'];

/** Shared cross-app cookie that stores the visitor's explicit language choice. */
export const LANGUAGE_COOKIE = 'ks_lang';

/** Legacy per-app localStorage key (kept so existing visitors keep their choice). */
export const LEGACY_STORAGE_KEY = 'social.language';

const ONE_YEAR_SECONDS = 31536000;
const SHARED_COOKIE_DOMAIN = 'keshavsingh.in';

/** Strict parse of an explicit choice: only exactly 'hi' or 'en' (case/whitespace tolerant). */
export function parseExplicitLanguage(raw: string | null | undefined): LanguageCode | null {
  const value = (raw ?? '').trim().toLowerCase();
  return value === 'hi' || value === 'en' ? value : null;
}

/** Maps a BCP-47 tag (e.g. 'hi-IN', 'en_GB') to a supported language by its base language. */
export function languageFromTag(tag: string | null | undefined): LanguageCode | null {
  const base = (tag ?? '').trim().toLowerCase().split(/[-_]/)[0];
  return base === 'hi' || base === 'en' ? base : null;
}

/** First navigator language whose base language is supported (navigator.languages, then navigator.language). */
export function languageFromNavigator(
  languages: readonly string[] | null | undefined,
  language?: string | null
): LanguageCode | null {
  const tags = languages && languages.length > 0 ? languages : (language ? [language] : []);
  for (const tag of tags) {
    const match = languageFromTag(tag);
    if (match) return match;
  }
  return null;
}

/** Reads the `ks_lang` value out of a `document.cookie` string; invalid values are ignored. */
export function readLanguageCookie(cookieString: string | null | undefined): LanguageCode | null {
  if (!cookieString) return null;
  for (const part of cookieString.split(';')) {
    const eq = part.indexOf('=');
    if (eq < 0) continue;
    const name = part.slice(0, eq).trim();
    if (name !== LANGUAGE_COOKIE) continue;
    let value = part.slice(eq + 1).trim();
    try {
      value = decodeURIComponent(value);
    } catch {
      // Keep the raw value; strict parsing below rejects anything unexpected.
    }
    return parseExplicitLanguage(value);
  }
  return null;
}

/** True when the cookie may be scoped to the shared parent domain. */
export function isSharedLanguageDomain(hostname: string | null | undefined): boolean {
  const host = (hostname ?? '').trim().toLowerCase();
  return host === SHARED_COOKIE_DOMAIN || host.endsWith('.' + SHARED_COOKIE_DOMAIN);
}

/** Builds the `document.cookie` assignment for an explicit language choice. */
export function buildLanguageCookie(lang: LanguageCode, hostname: string | null | undefined, protocol: string | null | undefined): string {
  const parts = [
    `${LANGUAGE_COOKIE}=${lang}`,
    'path=/',
    `max-age=${ONE_YEAR_SECONDS}`,
    'SameSite=Lax',
  ];
  if (isSharedLanguageDomain(hostname)) {
    parts.push(`Domain=.${SHARED_COOKIE_DOMAIN}`);
  }
  if ((protocol ?? '').toLowerCase() === 'https:') {
    parts.push('Secure');
  }
  return parts.join('; ');
}

export interface LanguagePolicyInput {
  defaultLocale?: string | null;
  enabledLocales?: readonly string[] | null;
  forceLocale?: boolean | null;
  allowVisitorLanguageSwitch?: boolean | null;
}

export interface LanguageResolutionInput {
  /** Value of the shared `ks_lang` cookie. */
  cookie?: string | null;
  /** Value of the app's legacy localStorage key. */
  legacyStored?: string | null;
  /** navigator.languages */
  navigatorLanguages?: readonly string[] | null;
  /** navigator.language */
  navigatorLanguage?: string | null;
  /** Site/admin localization policy, when it has loaded. */
  policy?: LanguagePolicyInput | null;
}

export type LanguageSource = 'force' | 'cookie' | 'legacy' | 'browser' | 'site-default' | 'fallback';

export interface LanguageResolution {
  language: LanguageCode;
  source: LanguageSource;
}

function enabledSet(policy: LanguagePolicyInput | null | undefined): Set<LanguageCode> {
  const set = new Set<LanguageCode>();
  for (const raw of policy?.enabledLocales ?? []) {
    const code = languageFromTag(raw);
    if (code) set.add(code);
  }
  if (set.size === 0) {
    SUPPORTED_LANGUAGE_CODES.forEach(c => set.add(c));
  }
  return set;
}

/**
 * Resolves the language to show, in contract order:
 * forceLocale → cookie → legacy key → navigator.languages → site default → 'en'.
 * A language the site has disabled is skipped. An explicit choice is skipped when the admin
 * disallows visitor switching (the browser language still applies in that case).
 */
export function resolveLanguage(input: LanguageResolutionInput): LanguageResolution {
  const policy = input.policy ?? null;
  const siteDefault = languageFromTag(policy?.defaultLocale ?? null);

  if (policy?.forceLocale && siteDefault) {
    return { language: siteDefault, source: 'force' };
  }

  const enabled = enabledSet(policy);
  const allowed = (code: LanguageCode | null): code is LanguageCode => !!code && enabled.has(code);
  const visitorMayChoose = policy?.allowVisitorLanguageSwitch !== false;

  if (visitorMayChoose) {
    const cookie = parseExplicitLanguage(input.cookie);
    if (allowed(cookie)) return { language: cookie, source: 'cookie' };

    const legacy = parseExplicitLanguage(input.legacyStored);
    if (allowed(legacy)) return { language: legacy, source: 'legacy' };
  }

  const browser = languageFromNavigator(input.navigatorLanguages, input.navigatorLanguage);
  if (allowed(browser)) return { language: browser, source: 'browser' };

  if (allowed(siteDefault)) return { language: siteDefault, source: 'site-default' };

  if (enabled.has('en')) return { language: 'en', source: 'fallback' };
  return { language: enabled.values().next().value ?? 'en', source: 'fallback' };
}

/** Intl locale used for dates, numbers and currency. */
export function intlLocaleFor(lang: LanguageCode): string {
  return lang === 'hi' ? 'hi-IN' : 'en-IN';
}

/** Replaces `{name}` placeholders with the matching parameter value. */
export function interpolate(template: string, params: Record<string, string | number | null | undefined>): string {
  return template.replace(/\{(\w+)\}/g, (whole, name: string) => {
    const value = params[name];
    return value === null || value === undefined ? whole : String(value);
  });
}
