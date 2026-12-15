import { Component, EventEmitter, Input, Output, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { LocaleService } from '../../../core/services/locale.service';

export type SocialLoadingVariant = 'spinner' | 'cards' | 'rows' | 'kpis' | 'audit';

@Component({
  selector: 'app-loading-state',
  standalone: true,
  imports: [CommonModule],
  template: `
    @if (error) {
      <div class="error-card" role="alert">
        <span class="error-icon" aria-hidden="true">⚠️</span>
        <div class="error-body">
          <strong>{{ locale.t(errorTitle || 'social.loading.errorTitle') }}</strong>
          <span>{{ locale.t(error) }}</span>
        </div>
        @if (showRetry) {
          <button type="button" class="btn-retry" (click)="retry.emit()"><span aria-hidden="true">🔄</span> {{ locale.t('social.loading.retry') }}</button>
        }
      </div>
    } @else if (variant === 'kpis') {
      <div class="skel-kpis" role="status" aria-busy="true" [attr.aria-label]="locale.t(label)">
        @for (i of items(count); track i) {
          <div class="skel-card skel-kpi">
            <span class="skel-bar w-65 h-lg"></span>
            <span class="skel-bar w-80 h-xs"></span>
          </div>
        }
      </div>
    } @else if (variant === 'audit') {
      <div class="skel-wrap" role="status" aria-busy="true" [attr.aria-label]="locale.t(label)">
        <div class="loading-pill"><span class="mini-spin" aria-hidden="true"></span>{{ locale.t(label) }}</div>
        <div class="skel-card skel-audit-hero">
          <span class="skel-bar w-45 h-lg"></span>
          <span class="skel-bar w-75 h-sm"></span>
          <span class="skel-bar w-90 h-sm"></span>
        </div>
        <div class="skel-cards">
          @for (i of items(3); track i) {
            <div class="skel-card">
              <span class="skel-bar w-60 h-md"></span>
              <span class="skel-bar w-100 h-sm"></span>
              <span class="skel-bar w-85 h-sm"></span>
            </div>
          }
        </div>
      </div>
    } @else if (variant === 'cards') {
      <div class="skel-wrap" role="status" aria-busy="true" [attr.aria-label]="locale.t(label)">
        @if (label) {
          <div class="loading-pill"><span class="mini-spin" aria-hidden="true"></span>{{ locale.t(label) }}</div>
        }
        <div class="skel-cards">
          @for (i of items(count); track i) {
            <div class="skel-card">
              <span class="skel-bar w-70 h-md"></span>
              <span class="skel-bar w-100 h-sm"></span>
              <span class="skel-bar w-85 h-sm"></span>
              <span class="skel-bar w-45 h-xs"></span>
            </div>
          }
        </div>
      </div>
    } @else if (variant === 'rows') {
      <div class="skel-wrap" role="status" aria-busy="true" [attr.aria-label]="locale.t(label)">
        @if (label) {
          <div class="loading-pill"><span class="mini-spin" aria-hidden="true"></span>{{ locale.t(label) }}</div>
        }
        @for (i of items(count); track i) {
          <div class="skel-card skel-row">
            <span class="skel-bar w-35 h-sm"></span>
            <span class="skel-bar w-45 h-sm"></span>
            <span class="skel-bar w-15 h-sm"></span>
          </div>
        }
      </div>
    } @else {
      <div class="spinner-box" role="status" aria-busy="true" [attr.aria-label]="locale.t(label)">
        <span class="mini-spin lg" aria-hidden="true"></span>
        <span>{{ locale.t(label) }}</span>
      </div>
    }
  `,
  styles: [`
    :host { display: block; width: 100%; }
    .skel-wrap { display: flex; flex-direction: column; gap: 0.75rem; }
    .loading-pill {
      display: inline-flex;
      align-items: center;
      gap: 0.5rem;
      align-self: flex-start;
      padding: 0.38rem 0.8rem;
      border-radius: 999px;
      background: #eff6ff;
      border: 1px solid #bfdbfe;
      color: #1d4ed8;
      font-size: 0.82rem;
      font-weight: 600;
    }
    .mini-spin {
      width: 14px;
      height: 14px;
      border-radius: 999px;
      border: 2px solid rgba(37, 99, 235, 0.22);
      border-top-color: #2563eb;
      animation: s-spin 0.75s linear infinite;
      flex: none;
    }
    .mini-spin.lg { width: 26px; height: 26px; border-width: 3px; }
    .skel-kpis {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
      gap: 0.75rem;
    }
    .skel-kpi {
      background: rgba(255, 255, 255, 0.08);
      border-color: rgba(255, 255, 255, 0.14);
    }
    .skel-cards {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
      gap: 0.9rem;
    }
    .skel-card {
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 12px;
      padding: 1rem;
      display: flex;
      flex-direction: column;
      gap: 0.6rem;
    }
    .skel-audit-hero { padding: 1.4rem; }
    .skel-row {
      flex-direction: row;
      align-items: center;
      justify-content: space-between;
      gap: 0.75rem;
    }
    .skel-bar {
      display: block;
      border-radius: 999px;
      background: linear-gradient(90deg, #e2e8f0 20%, #f1f5f9 50%, #e2e8f0 80%);
      background-size: 200% 100%;
      animation: s-shimmer 1.35s ease-in-out infinite;
    }
    .skel-kpi .skel-bar {
      background: linear-gradient(90deg, rgba(255,255,255,0.14) 20%, rgba(255,255,255,0.3) 50%, rgba(255,255,255,0.14) 80%);
      background-size: 200% 100%;
    }
    .h-xs { height: 10px; }
    .h-sm { height: 13px; }
    .h-md { height: 18px; }
    .h-lg { height: 26px; }
    .w-15 { width: 15%; }
    .w-35 { width: 35%; }
    .w-45 { width: 45%; }
    .w-60 { width: 60%; }
    .w-65 { width: 65%; }
    .w-70 { width: 70%; }
    .w-75 { width: 75%; }
    .w-80 { width: 80%; }
    .w-85 { width: 85%; }
    .w-90 { width: 90%; }
    .w-100 { width: 100%; }
    .spinner-box {
      background: #ffffff;
      border: 1px dashed #cbd5e1;
      border-radius: 12px;
      padding: 2rem 1rem;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 0.6rem;
      color: #475569;
      font-weight: 600;
    }
    .error-card {
      background: #fef2f2;
      border: 1px solid #fecaca;
      border-left: 4px solid var(--danger);
      color: #991b1b;
      border-radius: var(--radius-md);
      padding: 1rem 1.2rem;
      display: flex;
      align-items: center;
      gap: 0.75rem;
      flex-wrap: wrap;
    }
    .error-icon { font-size: 1.25rem; flex: none; }
    .error-body {
      display: flex;
      flex-direction: column;
      gap: 0.15rem;
      flex: 1 1 220px;
      min-width: 0;
      font-size: 0.88rem;
      line-height: 1.45;
      overflow-wrap: anywhere;
    }
    .error-body strong { font-size: 0.92rem; color: #7f1d1d; }
    .btn-retry {
      background: var(--primary);
      color: #ffffff;
      border: none;
      border-radius: var(--radius-sm);
      padding: 0.5rem 1rem;
      min-height: 38px;
      font-weight: 700;
      cursor: pointer;
      flex: none;
      transition: background-color 0.15s ease;
    }
    .btn-retry:hover { background: var(--primary-hover); }
    @keyframes s-shimmer {
      0% { background-position: 200% 0; }
      100% { background-position: -200% 0; }
    }
    @keyframes s-spin {
      to { transform: rotate(360deg); }
    }
    @media (prefers-reduced-motion: reduce) {
      .skel-bar { animation: none; }
      .mini-spin { animation-duration: 1.5s; }
    }
  `],
})
export class LoadingStateComponent {
  @Input() variant: SocialLoadingVariant = 'cards';
  @Input() count = 3;
  readonly locale = inject(LocaleService);
  /** Translation key (or already-localized text) for the loading label. */
  @Input() label = 'social.loading.default';
  /** Translation key, or an API message that is shown as-is. */
  @Input() error: string | null = null;
  /** Translation key (or already-localized text) for the error heading. */
  @Input() errorTitle = 'social.loading.errorTitle';
  @Input() showRetry = true;
  @Output() retry = new EventEmitter<void>();

  items(n: number): number[] {
    return Array.from({ length: Math.min(12, Math.max(1, Math.trunc(n) || 1)) }, (_, i) => i);
  }
}
