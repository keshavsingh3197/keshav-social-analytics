import { HttpClient } from '@angular/common/http';
import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { catchError, of, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  LEGACY_STORAGE_KEY,
  LanguageCode,
  LanguagePolicyInput,
  buildLanguageCookie,
  interpolate,
  intlLocaleFor,
  readLanguageCookie,
  resolveLanguage,
} from '../i18n/locale-resolution';
import { UI_STRINGS_EN, UI_STRINGS_HI } from '../i18n/ui-strings';

export type { LanguageCode } from '../i18n/locale-resolution';

/**
 * Marks the legacy localStorage value as an explicit visitor choice. Older builds wrote
 * `social.language` on every visit (even when the visitor never picked a language), so the legacy
 * value is only trusted when this flag is set — otherwise the browser language wins.
 */
const LEGACY_CHOICE_FLAG_KEY = 'social.language.visitorSet';

export const SUPPORTED_LANGUAGES: { code: LanguageCode; label: string; shortLabel: string }[] = [
  { code: 'en', label: 'English', shortLabel: 'EN' },
  { code: 'hi', label: 'हिन्दी', shortLabel: 'हिं' },
];

export interface LocalizationPolicy {
  siteKey: string;
  defaultLocale: LanguageCode;
  enabledLocales: string[];
  allowVisitorLanguageSwitch: boolean;
  showLanguagePicker: boolean;
  forceLocale: boolean;
  controlledBy: string;
  overrideCentralLocalization: boolean;
}

export interface SiteLocalizationConfigDto {
  id?: string;
  overrideCentralLocalization: boolean;
  defaultLocale: LanguageCode;
  enabledLocales: string[];
  allowVisitorLanguageSwitch: boolean;
  showLanguagePicker: boolean;
  forceLocale: boolean;
}

export interface SiteLocalizationAdminState {
  centralAdminPolicy: LocalizationPolicy;
  localSettings: SiteLocalizationConfigDto;
  effectivePolicy: LocalizationPolicy;
}

interface BundleResponse {
  locale: LanguageCode;
  version: string;
  policy: LocalizationPolicy;
  entries: Record<string, string>;
  source: string;
}

export type TranslationParams = Record<string, string | number | null | undefined>;

function safeLocalStorage(): Storage | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

@Injectable({ providedIn: 'root' })
export class LocaleService {
  private http = inject(HttpClient);
  private loaded = false;

  readonly language = signal<LanguageCode>(this.resolveInitial(null));
  readonly policy = signal<LocalizationPolicy>({
    siteKey: 'social',
    defaultLocale: 'en',
    enabledLocales: ['en', 'hi'],
    allowVisitorLanguageSwitch: true,
    showLanguagePicker: true,
    forceLocale: false,
    controlledBy: 'admin',
    overrideCentralLocalization: false,
  });
  /** Server (central catalogue) entries — only ever for the active language. */
  readonly entries = signal<Record<string, string>>({});

  /** Intl locale for dates, numbers and currency ('hi-IN' / 'en-IN'). */
  readonly intlLocale = computed(() => intlLocaleFor(this.language()));

  readonly showPicker = computed(() => {
    const p = this.policy();
    return p.showLanguagePicker && !p.forceLocale && p.enabledLocales.length > 1;
  });

  readonly canSwitch = computed(() => {
    const p = this.policy();
    return p.allowVisitorLanguageSwitch && !p.forceLocale;
  });

  readonly availableLanguages = computed(() => {
    const enabled = new Set(this.policy().enabledLocales.map(x => x.toLowerCase()));
    return SUPPORTED_LANGUAGES.filter(l => enabled.has(l.code));
  });

  constructor() {
    effect(() => {
      const lang = this.language();
      if (typeof document === 'undefined') return;
      document.documentElement.lang = lang;
      document.title = this.t('social.meta.title');
      document.querySelector('meta[name="description"]')?.setAttribute('content', this.t('social.meta.description'));
    });
    this.init();
  }

  init(): void {
    if (this.loaded) return;
    this.loaded = true;
    this.fetchBundle(this.language(), true);
  }

  /** Switch language. `visitorChoice` = picked in the header picker (persisted to the shared cookie). */
  set(code: LanguageCode, visitorChoice = true): void {
    if (visitorChoice && !this.canSwitch()) return;
    const normalized: LanguageCode = code === 'hi' ? 'hi' : 'en';
    if (visitorChoice) {
      this.persistChoice(normalized);
    }
    this.switchTo(normalized);
  }

  /**
   * Translates `key` for the active language. The second argument is either a fallback string or
   * `{placeholder: value}` params for `{placeholder}` tokens in the text.
   * Unknown keys return the fallback (or the key itself), so text that is not a key — e.g. a message
   * the API already returned — is shown unchanged.
   */
  t(key: string, paramsOrFallback?: TranslationParams | string): string {
    const lang = this.language();
    const map = this.entries();
    const builtIn = lang === 'hi' ? UI_STRINGS_HI : UI_STRINGS_EN;
    const fallback = typeof paramsOrFallback === 'string' ? paramsOrFallback : undefined;
    const text = map[key] || builtIn[key] || fallback || key;
    return paramsOrFallback && typeof paramsOrFallback === 'object' ? interpolate(text, paramsOrFallback) : text;
  }

  /** Locale-aware number (defaults mirror Angular's `number` pipe: up to 3 fraction digits). */
  num(value: number | null | undefined, maxFractionDigits = 3, minFractionDigits = 0): string {
    if (value === null || value === undefined || !Number.isFinite(Number(value))) return '';
    return new Intl.NumberFormat(this.intlLocale(), {
      minimumFractionDigits: minFractionDigits,
      maximumFractionDigits: Math.max(minFractionDigits, maxFractionDigits),
    }).format(Number(value));
  }

  /** Locale-aware US-dollar amount (the analytics engine reports revenue in USD). */
  usd(value: number | null | undefined, maxFractionDigits = 2): string {
    const n = Number(value ?? 0);
    return new Intl.NumberFormat(this.intlLocale(), {
      style: 'currency',
      currency: 'USD',
      currencyDisplay: 'narrowSymbol',
      minimumFractionDigits: 0,
      maximumFractionDigits: maxFractionDigits,
    }).format(Number.isFinite(n) ? n : 0);
  }

  /** Short human number in the active locale, e.g. 1.2M (en-IN: 12L) / 12 लाख. */
  compact(value: number | null | undefined): string {
    const n = Number(value ?? 0);
    return new Intl.NumberFormat(this.intlLocale(), { notation: 'compact', maximumFractionDigits: 1 })
      .format(Number.isFinite(n) ? n : 0);
  }

  /** Locale-aware date. `style`: 'medium' (5 Dec 2026), 'dayMonth' (5 Dec) or 'dayMonthTime' (5 Dec, 14:30). */
  date(value: string | number | Date | null | undefined, style: 'medium' | 'dayMonth' | 'dayMonthTime' = 'medium'): string {
    if (value === null || value === undefined || value === '') return '';
    const d = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(d.getTime())) return '';
    const options: Intl.DateTimeFormatOptions =
      style === 'dayMonth' ? { day: 'numeric', month: 'short' }
      : style === 'dayMonthTime' ? { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false }
      : { dateStyle: 'medium' };
    return new Intl.DateTimeFormat(this.intlLocale(), options).format(d);
  }

  getSiteLocalizationAdminState() {
    return this.http.get<SiteLocalizationAdminState>(`${environment.apiUrl}/settings/localization`);
  }

  updateSiteLocalization(req: SiteLocalizationConfigDto) {
    return this.http
      .put<SiteLocalizationAdminState>(`${environment.apiUrl}/settings/localization`, req)
      .pipe(
        tap(state => {
          this.policy.set(state.effectivePolicy);
          this.switchTo(this.resolveInitial(state.effectivePolicy), true);
        })
      );
  }

  private switchTo(code: LanguageCode, forceRefetch = false): void {
    const changed = code !== this.language();
    if (changed) {
      this.entries.set({}); // never show the previous language's server strings
      this.language.set(code);
    }
    if (changed || forceRefetch) {
      this.fetchBundle(code, false);
    }
  }

  private fetchBundle(code: LanguageCode, initial: boolean): void {
    this.http
      .get<BundleResponse>(`${environment.apiUrl}/i18n/bundle/${code}`)
      .pipe(catchError(() => of(null)))
      .subscribe(res => {
        if (!res) return;
        if (res.policy) this.policy.set(res.policy);
        if (initial && res.policy) {
          // Re-resolve now that the admin policy is known (forceLocale, enabled locales, site default).
          const target = this.resolveInitial(res.policy);
          if (target !== code) {
            this.switchTo(target);
            return;
          }
        }
        if (code !== this.language()) return; // a newer switch superseded this response
        const served: LanguageCode = res.locale === 'hi' ? 'hi' : 'en';
        // Only keep entries that are actually in the active language.
        this.entries.set(served === code ? (res.entries || {}) : {});
      });
  }

  private resolveInitial(policy: LanguagePolicyInput | null): LanguageCode {
    let legacy: string | null = null;
    try {
      const storage = safeLocalStorage();
      legacy = storage?.getItem(LEGACY_CHOICE_FLAG_KEY) === '1' ? storage.getItem(LEGACY_STORAGE_KEY) : null;
    } catch {
      legacy = null;
    }
    const cookie = typeof document !== 'undefined' ? readLanguageCookie(document.cookie) : null;
    const nav = typeof navigator !== 'undefined' ? navigator : null;
    const result = resolveLanguage({
      cookie,
      legacyStored: legacy,
      navigatorLanguages: nav?.languages ?? null,
      navigatorLanguage: nav?.language ?? null,
      policy,
    });
    if (result.source === 'legacy') {
      // Carry the legacy per-app choice over to the shared cross-app cookie.
      this.writeCookie(result.language);
    }
    return result.language;
  }

  private persistChoice(lang: LanguageCode): void {
    this.writeCookie(lang);
    try {
      safeLocalStorage()?.setItem(LEGACY_STORAGE_KEY, lang);
      safeLocalStorage()?.setItem(LEGACY_CHOICE_FLAG_KEY, '1');
    } catch {
      // Storage may be unavailable (private mode); the cookie still carries the choice.
    }
  }

  private writeCookie(lang: LanguageCode): void {
    if (typeof document === 'undefined' || typeof location === 'undefined') return;
    document.cookie = buildLanguageCookie(lang, location.hostname, location.protocol);
  }
}
