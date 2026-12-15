/**
 * Built-in English + Hindi UI strings for SocialPulse.
 *
 * Every entry is a `[English, Hindi]` pair, so a key can never exist in only one language.
 * Server bundle entries (`/api/i18n/bundle/{locale}`, from the central admin catalogue) take
 * precedence; these maps are the always-available fallback. `test/ui-strings.test.mjs` checks that
 * every value is non-empty and that Hindi values are written in Devanagari.
 */
import { ADMIN_STRINGS } from './strings/admin.strings';
import { ADVISOR_STRINGS } from './strings/advisor.strings';
import { AUDIT_STRINGS } from './strings/audit.strings';
import { COMMON_STRINGS } from './strings/common.strings';
import { DASHBOARD_STRINGS } from './strings/dashboard.strings';
import { EARNINGS_STRINGS } from './strings/earnings.strings';
import { FUNNEL_STRINGS } from './strings/funnel.strings';

export const UI_STRING_SECTIONS: Record<string, Record<string, readonly [string, string]>> = {
  common: COMMON_STRINGS,
  dashboard: DASHBOARD_STRINGS,
  audit: AUDIT_STRINGS,
  earnings: EARNINGS_STRINGS,
  advisor: ADVISOR_STRINGS,
  funnel: FUNNEL_STRINGS,
  admin: ADMIN_STRINGS,
};

function build(index: 0 | 1): Record<string, string> {
  const out: Record<string, string> = {};
  for (const section of Object.values(UI_STRING_SECTIONS)) {
    for (const [key, pair] of Object.entries(section)) {
      out[key] = pair[index];
    }
  }
  return out;
}

export const UI_STRINGS_EN: Record<string, string> = build(0);
export const UI_STRINGS_HI: Record<string, string> = build(1);
