import { CommonModule } from '@angular/common';
import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { RouterModule } from '@angular/router';
import {
  StudioSettingCheckItem,
  YouTubeStudioSettingsAudit,
} from '../../../core/models/analytics.models';
import { LocaleService } from '../../../core/services/locale.service';

type SettingsTab = 'all' | 'fix' | 'Algorithm' | 'Conversion' | 'Security' | 'myths';

@Component({
  selector: 'app-studio-settings-audit',
  standalone: true,
  imports: [CommonModule, RouterModule],
  template: `
    @if (audit(); as a) {
      <section class="settings-card" aria-labelledby="studio-settings-audit-title">
        <div class="settings-head">
          <div>
            <span class="settings-kicker">{{ locale.t('social.studio.kicker') }}</span>
            <h3 id="studio-settings-audit-title"><span aria-hidden="true">⚙️</span> {{ locale.t('social.studio.title') }}</h3>
            <p class="settings-summary">{{ a.summaryNote }}</p>
          </div>
          <div class="settings-actions">
            <div class="live-score-pill" [class.perfect]="liveCompletedCount() === a.settings.length" role="status" aria-live="polite">
              <span>{{ locale.t('social.studio.yourScore') }}</span>
              <strong>{{ locale.num(liveCompletedCount()) }} / {{ locale.num(a.settings.length) }}</strong>
            </div>
            <a href="https://studio.youtube.com" target="_blank" rel="noopener noreferrer" class="s-btn primary">
              {{ locale.t('social.studio.openStudio') }} <span aria-hidden="true">↗</span><span class="sr-only">{{ locale.t('social.common.opensNewTab') }}</span>
            </a>
            <a [href]="a.guideChannelUrl || 'https://www.youtube.com/@keshavsinghworld'" target="_blank" rel="noopener noreferrer" class="s-btn">
              <span aria-hidden="true">▶</span> {{ locale.t('social.studio.videoGuide') }} <span aria-hidden="true">↗</span><span class="sr-only">{{ locale.t('social.common.opensNewTab') }}</span>
            </a>
          </div>
        </div>

        <!-- 15-Segment Interactive Progress Bar -->
        <div class="segment-bar" role="group" [attr.aria-label]="locale.t('social.studio.trackerAria')">
          @for (item of a.settings; track item.id) {
            <button
              type="button"
              class="seg-pill"
              [class.done]="isChecked(item)"
              [class.fix]="!isChecked(item) && item.verdict === 'fix'"
              [class.sec]="item.number === 15"
              [title]="'#' + item.number + ' ' + item.title"
              [attr.aria-label]="'#' + item.number + ' ' + item.title + (isChecked(item) ? locale.t('social.studio.segDone') : (item.verdict === 'fix' ? locale.t('social.studio.segNeedsFix') : ''))"
              [attr.aria-pressed]="isChecked(item)"
              (click)="toggleChecked(item.id)">
              {{ item.number }}<span aria-hidden="true">{{ isChecked(item) ? ' ✓' : (item.number === 15 ? ' 🔒' : (item.number === 3 ? ' ⚠' : '')) }}</span>
            </button>
          }
          <button
            type="button"
            class="seg-pill myths-pill"
            [class.active]="tab() === 'myths'"
            [attr.aria-pressed]="tab() === 'myths'"
            [attr.aria-label]="locale.t('social.studio.fakeAria', { count: a.fakeTips.length })"
            (click)="tab.set('myths')">
            {{ locale.t('social.studio.fakeShort', { count: a.fakeTips.length }) }}
          </button>
        </div>

        @if (a.stuckInLowViewTrap) {
          <div class="trap-banner" role="alert">
            <strong><span aria-hidden="true">🚨</span> {{ locale.t('social.studio.trapTitle') }}</strong>
            <p>{{ locale.t('social.studio.trapIntro') }}</p>
            <ul class="trap-list">
              <li><strong>{{ locale.t('social.studio.trap1') }}</strong></li>
              <li><strong>{{ locale.t('social.studio.trap2') }}</strong></li>
              <li><strong>{{ locale.t('social.studio.trap3') }}</strong></li>
              <li><strong>{{ locale.t('social.studio.trap5', { lang: a.detectedLanguageHint }) }}</strong></li>
            </ul>
          </div>
        }

        <div class="mobile-tip-strip">
          <span><span aria-hidden="true">📱</span> {{ a.mobileStudioTip }}</span>
          <span class="lang-chip">{{ locale.t('social.studio.detectedLanguage') }} <strong>{{ a.detectedLanguageHint }}</strong></span>
        </div>

        <div class="chip-filters" role="group" [attr.aria-label]="locale.t('social.studio.filterAria')">
          @for (t of tabs(); track t.key) {
            <button
              type="button"
              [class.active]="tab() === t.key"
              [attr.aria-pressed]="tab() === t.key"
              (click)="tab.set(t.key)">
              @if (t.icon) { <span aria-hidden="true">{{ t.icon }}</span> }<span>{{ t.label }}</span>
            </button>
          }
        </div>
        <p class="sr-only" aria-live="polite">{{ tabSummary() }}</p>

        @if (tab() !== 'myths') {
          <div class="settings-grid">
            @for (item of visibleSettings(); track item.id) {
              <article
                class="setting-item"
                [attr.data-verdict]="isChecked(item) ? 'good' : item.verdict"
                [class.security-card]="item.act === 'Security'">
                <div class="setting-top">
                  <div class="setting-meta">
                    <span class="num-chip">#{{ item.number }}</span>
                    <span class="verdict-chip" [attr.data-verdict]="isChecked(item) ? 'good' : item.verdict">
                      {{ isChecked(item) ? locale.t('social.studio.fixedVerified') : verdictBadge(item.verdict) }}
                    </span>
                    <span class="act-chip">{{ locale.t('social.studio.act.' + item.act, item.act) }}</span>
                  </div>
                  <label class="self-check">
                    <input
                      type="checkbox"
                      [checked]="isChecked(item)"
                      [attr.aria-label]="locale.t('social.studio.markDoneAria', { number: item.number, title: item.title })"
                      (change)="toggleChecked(item.id)" />
                    <span aria-hidden="true">{{ locale.t('social.studio.markDone') }}</span>
                  </label>
                </div>

                <h4>{{ item.title }}</h4>
                <div class="studio-path">⚙ {{ item.studioPath }}</div>
                <p class="evidence-text"><strong>{{ locale.t('social.studio.channelSignal') }}</strong> {{ item.channelEvidence }}</p>
                <p class="fix-text"><strong>{{ locale.t('social.studio.action') }}</strong> {{ item.fixRecommendation }}</p>

                @if (item.steps.length > 0) {
                  <ol class="step-list">
                    @for (step of item.steps; track $index) {
                      <li>{{ step }}</li>
                    }
                  </ol>
                }
              </article>
            } @empty {
              <div class="inline-empty success" role="status">
                <span><span aria-hidden="true">🎉</span> {{ locale.t('social.studio.allCleared') }}</span>
                <button type="button" class="s-btn" (click)="tab.set('all')">{{ locale.t('social.studio.reviewAll') }}</button>
              </div>
            }
          </div>
        }

        <!-- Dark-Mode 5 Fake Tips Debunker (always shown on 'myths' tab or compact below 'all') -->
        @if (tab() === 'myths' || tab() === 'all') {
          <div class="myths-box">
            <div class="myths-head">
              <div>
                <span class="myths-kicker">{{ locale.t('social.studio.mythsKicker') }}</span>
                <h4><span aria-hidden="true">❌</span> {{ locale.t('social.studio.mythsTitle', { count: a.fakeTips.length }) }}</h4>
              </div>
              <span class="myths-badge" aria-hidden="true">{{ locale.t('social.studio.fakeShort', { count: a.fakeTips.length }) }}</span>
            </div>
            <div class="myths-grid">
              @for (m of a.fakeTips; track m.number) {
                <div class="myth-item">
                  <div class="myth-top">
                    <span class="myth-num">#{{ m.number }}</span>
                    <strong>{{ m.myth }}</strong>
                    <span class="myth-stamp" aria-hidden="true">{{ locale.t('social.studio.fakeStamp') }}</span>
                  </div>
                  <p>{{ m.reality }}</p>
                </div>
              }
            </div>
          </div>
        }
      </section>
    }
  `,
  styles: [`
    .settings-card {
      background: var(--surface);
      border: 1px solid #cbd5e1;
      border-radius: var(--radius-lg);
      box-shadow: var(--shadow-sm);
      padding: 1.2rem 1.3rem;
      display: flex;
      flex-direction: column;
      gap: 0.95rem;
    }
    .settings-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 1rem; flex-wrap: wrap; }
    .settings-kicker { display: block; font-size: 0.72rem; font-weight: 800; text-transform: uppercase; letter-spacing: .04em; color: #dc2626; margin-bottom: 0.2rem; }
    .settings-head h3 { margin: 0 0 0.25rem; font-size: 1.15rem; color: #0f172a; }
    .settings-summary { margin: 0; font-size: 0.85rem; color: #475569; line-height: 1.45; max-width: 740px; }
    .settings-actions { display: flex; gap: 0.5rem; flex-wrap: wrap; align-items: center; }
    .live-score-pill {
      display: inline-flex; align-items: center; gap: 0.4rem;
      padding: 0.38rem 0.8rem; border-radius: 999px;
      background: #0f172a; color: #fde047; font-size: 0.82rem; font-weight: 700;
      border: 1px solid #facc15;
    }
    .live-score-pill.perfect { background: #065f46; color: #ecfdf5; border-color: #34d399; }
    .s-btn {
      font-size: 0.78rem; font-weight: 700; padding: 0.4rem 0.78rem; border-radius: 8px;
      text-decoration: none; border: 1px solid #cbd5e1; background: var(--surface); color: #1e293b; cursor: pointer;
      display: inline-flex; align-items: center; gap: 0.3rem; min-height: 36px;
      transition: background-color 0.15s ease, border-color 0.15s ease;
    }
    .s-btn:hover { border-color: var(--primary); background: #eff6ff; }
    .s-btn.primary { background: #eff6ff; border-color: #93c5fd; color: #1d4ed8; }
    .segment-bar { display: flex; flex-wrap: wrap; gap: 0.35rem; align-items: center; }
    .seg-pill {
      padding: 0.28rem 0.56rem; border-radius: 8px; font-size: 0.75rem; font-weight: 800;
      border: 1px solid #cbd5e1; background: #f8fafc; color: #475569; cursor: pointer;
      min-width: 36px; min-height: 32px;
    }
    .seg-pill.done { background: #10b981; border-color: #059669; color: #fff; }
    .seg-pill.fix { background: #fee2e2; border-color: #ef4444; color: #b91c1c; }
    .seg-pill.sec { border-color: #f59e0b; }
    .seg-pill.myths-pill { background: #fef2f2; border-color: #ef4444; color: #b91c1c; margin-left: auto; }
    .seg-pill.myths-pill.active { background: #dc2626; color: #fff; }
    .trap-banner {
      background: #fef2f2; border: 1px solid #fca5a5; border-left: 4px solid #dc2626;
      border-radius: 10px; padding: 0.85rem 1rem;
    }
    .trap-banner strong { display: block; font-size: 0.88rem; color: #991b1b; margin-bottom: 0.25rem; }
    .trap-banner p { margin: 0; font-size: 0.82rem; color: #7f1d1d; line-height: 1.45; }
    .mobile-tip-strip {
      display: flex; justify-content: space-between; align-items: center; gap: 0.75rem; flex-wrap: wrap;
      background: #f8fafc; border: 1px dashed #cbd5e1; border-radius: 10px;
      padding: 0.55rem 0.85rem; font-size: 0.79rem; color: #334155;
    }
    .lang-chip { background: #eff6ff; color: #1e40af; padding: 0.2rem 0.6rem; border-radius: 999px; font-size: 0.75rem; }
    .settings-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(310px, 1fr)); gap: 0.85rem; }
    .setting-item {
      border: 1px solid #e2e8f0; border-left: 4px solid #0284c7; border-radius: 12px;
      padding: 0.95rem 1rem; background: #f8fafc; display: flex; flex-direction: column; gap: 0.42rem;
    }
    .setting-item[data-verdict="good"] { border-left-color: #10b981; background: #f0fdf4; }
    .setting-item[data-verdict="fix"] { border-left-color: #ef4444; background: #fffafa; }
    .setting-item.security-card { border-left-color: #f59e0b; background: #fffbeb; }
    .setting-top { display: flex; justify-content: space-between; align-items: center; gap: 0.5rem; flex-wrap: wrap; }
    .setting-meta { display: flex; align-items: center; gap: 0.35rem; flex-wrap: wrap; }
    .num-chip { background: #0f172a; color: #fff; font-size: 0.72rem; font-weight: 800; padding: 0.16rem 0.48rem; border-radius: 6px; }
    .verdict-chip { font-size: 0.7rem; font-weight: 800; padding: 0.16rem 0.5rem; border-radius: 999px; }
    .verdict-chip[data-verdict="good"] { background: #dcfce7; color: #166534; }
    .verdict-chip[data-verdict="fix"] { background: #fee2e2; color: #991b1b; }
    .verdict-chip[data-verdict="verify"] { background: #e0f2fe; color: #075985; }
    .act-chip { font-size: 0.7rem; font-weight: 700; color: #64748b; }
    .self-check {
      display: inline-flex; align-items: center; gap: 0.35rem; font-size: 0.75rem; font-weight: 700; color: #334155; cursor: pointer;
      padding: 0.2rem 0.5rem; border-radius: 999px; border: 1px solid #cbd5e1; background: var(--surface); min-height: 30px;
    }
    .self-check input { width: 16px; height: 16px; margin: 0; accent-color: var(--success); cursor: pointer; }
    .setting-item h4 { margin: 0; font-size: 0.94rem; color: #0f172a; }
    .studio-path {
      font-size: 0.75rem; font-weight: 700; color: #1d4ed8; background: #eff6ff;
      padding: 0.22rem 0.55rem; border-radius: 6px; align-self: flex-start;
    }
    .evidence-text, .fix-text { margin: 0; font-size: 0.8rem; color: #334155; line-height: 1.44; }
    .step-list { margin: 0.15rem 0 0; padding-left: 1.1rem; font-size: 0.78rem; color: #475569; display: flex; flex-direction: column; gap: 0.2rem; }
    .myths-box {
      background: linear-gradient(135deg, #0b0616 0%, #1c0a22 55%, #230812 100%);
      border: 1px solid #ef4444; border-radius: 14px; padding: 1.1rem 1.2rem; color: #f8fafc;
      display: flex; flex-direction: column; gap: 0.85rem;
    }
    .myths-head { display: flex; justify-content: space-between; align-items: center; gap: 0.75rem; flex-wrap: wrap; }
    .myths-kicker { display: block; font-size: 0.7rem; font-weight: 800; letter-spacing: .06em; color: #fde047; }
    .myths-head h4 { margin: 0.15rem 0 0; font-size: 1.05rem; color: #fff; }
    .myths-badge { background: #dc2626; color: #fff; border: 1px solid #fde047; font-size: 0.75rem; font-weight: 900; padding: 0.25rem 0.65rem; border-radius: 999px; }
    .myths-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 0.7rem; }
    .myth-item { background: rgba(255, 255, 255, 0.06); border: 1px solid rgba(255, 255, 255, 0.14); border-radius: 10px; padding: 0.8rem; }
    .myth-top { display: flex; align-items: center; gap: 0.45rem; flex-wrap: wrap; margin-bottom: 0.35rem; }
    .myth-num { background: #dc2626; color: #fff; font-size: 0.72rem; font-weight: 800; padding: 0.12rem 0.45rem; border-radius: 6px; }
    .myth-top strong { font-size: 0.84rem; color: #fff; flex: 1; }
    .myth-stamp { font-size: 0.68rem; font-weight: 900; color: #fde047; border: 1px solid #ef4444; background: rgba(220,38,38,0.35); padding: 0.1rem 0.4rem; border-radius: 6px; }
    .myth-item p { margin: 0; font-size: 0.78rem; color: #fecaca; line-height: 1.4; }

    @media (max-width: 560px) {
      .settings-card { padding: 1rem; }
      .settings-actions { width: 100%; }
      .settings-actions .s-btn { flex: 1 1 auto; justify-content: center; }
      .settings-grid, .myths-grid { grid-template-columns: 1fr; }
      .seg-pill.myths-pill { margin-left: 0; }
    }
  `],
})
export class StudioSettingsAuditComponent {
  readonly locale = inject(LocaleService);
  readonly audit = input<YouTubeStudioSettingsAudit | null | undefined>(null);
  readonly channelKey = input<string>('default');

  readonly tab = signal<SettingsTab>('all');

  readonly tabs = computed<readonly { key: SettingsTab; icon: string; label: string }[]>(() => {
    const a = this.audit();
    const total = a?.settings.length ?? 0;
    return [
      { key: 'all', icon: '', label: this.locale.t('social.studio.tabAll', { count: total }) },
      { key: 'fix', icon: '🚨', label: this.locale.t('social.studio.tabFix', { count: this.counts().fix }) },
      { key: 'Algorithm', icon: '', label: this.locale.t('social.studio.tabAlgorithm') },
      { key: 'Conversion', icon: '', label: this.locale.t('social.studio.tabConversion') },
      { key: 'Security', icon: '🔒', label: this.locale.t('social.studio.tabSecurity') },
      { key: 'myths', icon: '❌', label: this.locale.t('social.studio.tabMyths', { count: a?.fakeTips.length ?? 0 }) },
    ];
  });

  readonly tabSummary = computed(() => {
    const a = this.audit();
    if (!a) return '';
    if (this.tab() === 'myths') return this.locale.t('social.studio.showingMyths', { count: a.fakeTips.length });
    return this.locale.t('social.studio.showingSettings', { visible: this.visibleSettings().length, total: a.settings.length });
  });
  readonly checkedIds = signal<Record<string, boolean>>({});

  constructor() {
    effect(() => {
      const a = this.audit();
      const key = this.storageKey();
      const seeded: Record<string, boolean> = {};
      if (a) {
        for (const s of a.settings) {
          if (s.verdict === 'good') seeded[s.id] = true;
        }
      }
      try {
        const savedRaw = typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null;
        if (savedRaw) {
          const parsed = JSON.parse(savedRaw) as Record<string, boolean>;
          Object.assign(seeded, parsed);
        }
      } catch {
        // Ignore storage read errors in restricted environments
      }
      this.checkedIds.set(seeded);
    });
  }

  private storageKey(): string {
    const clean = (this.channelKey() || 'default').trim().toLowerCase().replace(/[^a-z0-9@_-]/g, '');
    return `socialpulse.yt15settings.${clean || 'default'}`;
  }

  isChecked(item: StudioSettingCheckItem): boolean {
    return !!this.checkedIds()[item.id];
  }

  toggleChecked(id: string): void {
    const next = { ...this.checkedIds(), [id]: !this.checkedIds()[id] };
    this.checkedIds.set(next);
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(this.storageKey(), JSON.stringify(next));
      }
    } catch {
      // Ignore storage write errors
    }
  }

  readonly liveCompletedCount = computed(() => {
    const items = this.audit()?.settings ?? [];
    const map = this.checkedIds();
    return items.filter((i) => !!map[i.id]).length;
  });

  readonly counts = computed(() => {
    const items = this.audit()?.settings ?? [];
    const map = this.checkedIds();
    return {
      fix: items.filter((i) => i.verdict === 'fix' && !map[i.id]).length,
    };
  });

  readonly visibleSettings = computed<readonly StudioSettingCheckItem[]>(() => {
    const items = this.audit()?.settings ?? [];
    const t = this.tab();
    const map = this.checkedIds();
    if (t === 'all') return items;
    if (t === 'fix') return items.filter((i) => i.verdict === 'fix' && !map[i.id]);
    return items.filter((i) => i.act === t);
  });

  verdictBadge(v: string): string {
    switch (v) {
      case 'good': return this.locale.t('social.studio.verdict.good');
      case 'fix': return this.locale.t('social.studio.verdict.fix');
      default: return this.locale.t('social.studio.verdict.verify');
    }
  }
}
