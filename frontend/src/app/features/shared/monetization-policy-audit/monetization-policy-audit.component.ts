import { CommonModule } from '@angular/common';
import { Component, computed, inject, input, signal } from '@angular/core';
import { RouterModule } from '@angular/router';
import { MonetizationComplianceAudit, PolicyChecklistItem } from '../../../core/models/analytics.models';
import { LocaleService } from '../../../core/services/locale.service';

type VerdictFilter = 'all' | 'wrong' | 'good' | 'verify';

const POLICY_URL = 'https://support.google.com/youtube/answer/1311392?hl=en';

@Component({
  selector: 'app-monetization-policy-audit',
  standalone: true,
  imports: [CommonModule, RouterModule],
  template: `
    @if (audit(); as a) {
      <section class="policy-card" aria-labelledby="policy-audit-title">
        <div class="policy-head">
          <div>
            <span class="policy-kicker">{{ locale.t('social.policy.kicker') }}</span>
            <h3 id="policy-audit-title"><span aria-hidden="true">🛡️</span> {{ locale.t('social.policy.title') }}</h3>
            <p class="policy-summary">{{ a.summaryNote }}</p>
          </div>
          <div class="policy-actions">
            <span class="policy-score" [attr.data-status]="a.overallStatus.toLowerCase()">
              {{ locale.num(a.scoreOutOf100) }}/{{ locale.num(100) }} · {{ statusLabel(a.overallStatus) }}
            </span>
            <a [href]="a.policyUrl || defaultPolicyUrl" target="_blank" rel="noopener noreferrer" class="policy-btn primary">
              {{ locale.t('social.policy.officialRules') }} <span aria-hidden="true">↗</span><span class="sr-only">{{ locale.t('social.common.opensNewTab') }}</span>
            </a>
            <a href="https://studio.youtube.com" target="_blank" rel="noopener noreferrer" class="policy-btn">
              {{ locale.t('social.policy.studio') }} <span aria-hidden="true">↗</span><span class="sr-only">{{ locale.t('social.common.opensNewTab') }}</span>
            </a>
            @if (fullAdvisorHandle()) {
              <a routerLink="/advisor" [queryParams]="{ handle: fullAdvisorHandle(), platform: 'YouTube' }" class="policy-btn">
                {{ locale.t('social.policy.openAdvisor') }} <span aria-hidden="true">→</span>
              </a>
            }
          </div>
        </div>

        <div class="seed-warning-box" role="note">
          <strong>{{ locale.t('social.seedWarning.title') }}</strong>
          <p>{{ locale.t('social.seedWarning.body') }}</p>
        </div>

        <div class="chip-filters" role="group" [attr.aria-label]="locale.t('social.policy.filterAria')">
          @for (f of filters; track f.key) {
            <button
              type="button"
              [class.active]="filter() === f.key"
              [attr.aria-pressed]="filter() === f.key"
              aria-controls="policy-audit-grid"
              (click)="filter.set(f.key)">
              @if (f.icon) { <span aria-hidden="true">{{ f.icon }}</span> }<span>{{ locale.t(f.label) }} ({{ locale.num(countFor(f.key)) }})</span>
            </button>
          }
        </div>
        <p class="sr-only" aria-live="polite">{{ locale.t('social.policy.showing', { visible: locale.num(visibleItems().length), total: locale.num(a.items.length) }) }}</p>

        <div class="policy-grid" id="policy-audit-grid">
          @for (item of visibleItems(); track item.id) {
            <article class="policy-item" [attr.data-verdict]="item.verdict">
              <div class="policy-item-top">
                <span class="verdict-pill" [attr.data-verdict]="item.verdict">
                  <span aria-hidden="true">{{ verdictIcon(item.verdict) }}</span> {{ verdictLabel(item.verdict) }}
                </span>
                <span class="policy-cat">{{ item.category }}</span>
              </div>
              <h4>{{ item.title }}</h4>
              <p class="policy-detail">{{ item.detail }}</p>
              @if (item.steps.length > 0) {
                <ol class="policy-steps">
                  @for (step of item.steps; track $index) {
                    <li>{{ step }}</li>
                  }
                </ol>
              }
            </article>
          } @empty {
            <div class="inline-empty">
              <p>{{ locale.t('social.policy.noMatch') }}</p>
              @if (filter() !== 'all') {
                <button type="button" class="policy-btn" (click)="filter.set('all')">{{ locale.t('social.policy.showAll') }}</button>
              }
            </div>
          }
        </div>
      </section>
    }
  `,
  styles: [`
    .policy-card {
      background: var(--surface);
      border: 1px solid #cbd5e1;
      border-radius: var(--radius-lg);
      box-shadow: var(--shadow-sm);
      padding: 1.15rem 1.25rem;
      display: flex;
      flex-direction: column;
      gap: 0.9rem;
    }
    .policy-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 1rem; flex-wrap: wrap; }
    .policy-kicker { display: block; font-size: 0.72rem; font-weight: 700; text-transform: uppercase; letter-spacing: .04em; color: #2563eb; margin-bottom: 0.2rem; }
    .policy-head h3 { margin: 0 0 0.25rem; font-size: 1.1rem; color: #0f172a; }
    .policy-summary { margin: 0; font-size: 0.85rem; color: #475569; line-height: 1.45; max-width: 720px; }
    .policy-actions { display: flex; gap: 0.5rem; flex-wrap: wrap; align-items: center; }
    .policy-score {
      font-size: 0.78rem; font-weight: 800; padding: 0.35rem 0.75rem; border-radius: 999px;
      background: #ecfdf5; color: #047857; border: 1px solid #a7f3d0;
    }
    .policy-score[data-status="needsattention"] { background: #fffbeb; color: #b45309; border-color: #fde68a; }
    .policy-score[data-status="atrisk"] { background: #fef2f2; color: #b91c1c; border-color: #fecaca; }
    .policy-btn {
      font-size: 0.78rem; font-weight: 700; padding: 0.4rem 0.75rem; border-radius: 8px; text-decoration: none;
      border: 1px solid #cbd5e1; background: var(--surface); color: #1e293b; cursor: pointer;
      display: inline-flex; align-items: center; gap: 0.3rem; min-height: 36px;
      transition: background-color 0.15s ease, border-color 0.15s ease;
    }
    .policy-btn:hover { border-color: var(--primary); background: #eff6ff; }
    .policy-btn.primary { background: #eff6ff; border-color: #93c5fd; color: #1d4ed8; }
    .policy-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(285px, 1fr)); gap: 0.85rem; }
    .policy-item {
      border: 1px solid #e2e8f0; border-left-width: 4px; border-radius: 10px;
      padding: 0.9rem 1rem; background: #f8fafc; display: flex; flex-direction: column; gap: 0.4rem;
    }
    .policy-item[data-verdict="good"] { border-left-color: #10b981; }
    .policy-item[data-verdict="wrong"] { border-left-color: #ef4444; background: #fffafa; }
    .policy-item[data-verdict="verify"] { border-left-color: #0284c7; background: #f8fbff; }
    .seed-warning-box {
      border-radius: 10px;
      padding: 0.85rem 1rem;
      background: #fff7ed;
      border: 1px solid #fdba74;
      border-left: 4px solid #ea580c;
      display: flex;
      flex-direction: column;
      gap: 0.3rem;
    }
    .seed-warning-box strong { font-size: 0.88rem; color: #9a3412; }
    .seed-warning-box p { margin: 0; font-size: 0.81rem; color: #7c2d12; line-height: 1.48; }
    .policy-item-top { display: flex; justify-content: space-between; align-items: center; gap: 0.5rem; flex-wrap: wrap; }
    .verdict-pill { font-size: 0.7rem; font-weight: 800; padding: 0.16rem 0.5rem; border-radius: 999px; }
    .verdict-pill[data-verdict="good"] { background: #dcfce7; color: #166534; }
    .verdict-pill[data-verdict="wrong"] { background: #fee2e2; color: #991b1b; }
    .verdict-pill[data-verdict="verify"] { background: #e0f2fe; color: #075985; }
    .policy-cat { font-size: 0.72rem; font-weight: 600; color: #64748b; }
    .policy-item h4 { margin: 0; font-size: 0.92rem; color: #0f172a; }
    .policy-detail { margin: 0; font-size: 0.81rem; color: #475569; line-height: 1.45; }
    .policy-steps { margin: 0.2rem 0 0; padding-left: 1.15rem; font-size: 0.79rem; color: #334155; display: flex; flex-direction: column; gap: 0.25rem; line-height: 1.4; }

    @media (max-width: 560px) {
      .policy-card { padding: 1rem; }
      .policy-actions { width: 100%; }
      .policy-actions .policy-btn { flex: 1 1 auto; justify-content: center; }
      .policy-grid { grid-template-columns: 1fr; }
    }
  `],
})
export class MonetizationPolicyAuditComponent {
  readonly locale = inject(LocaleService);
  readonly audit = input<MonetizationComplianceAudit | null | undefined>(null);
  readonly fullAdvisorHandle = input<string | null | undefined>(null);

  readonly defaultPolicyUrl = POLICY_URL;
  readonly filter = signal<VerdictFilter>('all');
  readonly filters: readonly { key: VerdictFilter; icon: string; label: string }[] = [
    { key: 'all', icon: '', label: 'social.policy.filterAll' },
    { key: 'wrong', icon: '⚠️', label: 'social.policy.filterWrong' },
    { key: 'good', icon: '✅', label: 'social.policy.filterGood' },
    { key: 'verify', icon: '📱', label: 'social.policy.filterVerify' },
  ];

  readonly counts = computed(() => {
    const items = this.audit()?.items ?? [];
    return {
      good: items.filter((i) => i.verdict === 'good').length,
      wrong: items.filter((i) => i.verdict === 'wrong').length,
      verify: items.filter((i) => i.verdict === 'verify').length,
    };
  });

  readonly visibleItems = computed<readonly PolicyChecklistItem[]>(() => {
    const items = this.audit()?.items ?? [];
    const f = this.filter();
    if (f === 'all') return items;
    return items.filter((i) => i.verdict === f);
  });

  countFor(key: VerdictFilter): number {
    return key === 'all' ? (this.audit()?.items.length ?? 0) : this.counts()[key];
  }

  statusLabel(status: string): string {
    switch (status) {
      case 'Strong': return this.locale.t('social.policy.status.strong');
      case 'AtRisk': return this.locale.t('social.policy.status.atRisk');
      default: return this.locale.t('social.policy.status.attention');
    }
  }

  verdictIcon(v: string): string {
    switch (v) {
      case 'good': return '✅';
      case 'wrong': return '⚠️';
      default: return '📱';
    }
  }

  verdictLabel(v: string): string {
    switch (v) {
      case 'good': return this.locale.t('social.policy.verdict.good');
      case 'wrong': return this.locale.t('social.policy.verdict.wrong');
      default: return this.locale.t('social.policy.verdict.verify');
    }
  }
}
