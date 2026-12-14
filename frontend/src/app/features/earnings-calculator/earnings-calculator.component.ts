import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs';
import { AnalyticsService } from '../../core/services/analytics.service';
import { LocaleService } from '../../core/services/locale.service';
import { AdSlotComponent } from '../shared/ad-slot/ad-slot.component';
import { LoadingStateComponent } from '../shared/loading/loading-state.component';
import {
  ChannelMetrics,
  EarningsCalculationRequest,
  EarningsConfig,
  EarningsReport,
  SocialPlatform
} from '../../core/models/analytics.models';

@Component({
  selector: 'app-earnings-calculator',
  standalone: true,
  imports: [CommonModule, FormsModule, AdSlotComponent, LoadingStateComponent],
  template: `
    <div class="calculator-page">
      <div class="header-box">
        <h1>{{ locale.t('social.earnings.title') }}</h1>
        <p>
          Simulate revenue potential from real channel view velocity or any &#64;handle. Calculate AdSense RPM,
          brand sponsorships, and website referral affiliate earnings in seconds.
        </p>
      </div>

      @if (!config() && (loadingConfig() || configError())) {
        <app-loading-state
          variant="rows"
          [count]="2"
          label="Loading RPM benchmarks &amp; creator presets…"
          errorTitle="Couldn't load RPM benchmarks"
          [error]="configError() || null"
          (retry)="loadConfig()" />
      }

      <div class="handle-autofill-bar">
        <label class="preset-lbl" for="earn-lookup-handle">🔍 Auto-fill from any &#64;handle or Channel URL:</label>
        <form class="autofill-form" (ngSubmit)="autoFillFromHandle()">
          <input
            type="text"
            id="earn-lookup-handle"
            autocomplete="off"
            [(ngModel)]="lookupHandle"
            name="lookupHandle"
            placeholder="Enter @handle or YouTube URL (e.g. @mkbhd)"
            class="form-input autofill-input" />
          <button type="submit" class="btn-autofill" [disabled]="lookingUp() || !lookupHandle.trim()">
            @if (lookingUp()) { <span class="btn-spin" aria-hidden="true"></span>Fetching... } @else { ⚡ Fetch Stats }
          </button>
        </form>
        <div class="autofill-status" aria-live="polite">
          @if (activeChannelLabel()) {
            <span class="active-chip"><span aria-hidden="true">✓</span> Loaded: {{ activeChannelLabel() }}</span>
          }
        </div>
        @if (lookupMsg()) {
          <span class="lookup-err" role="alert">{{ lookupMsg() }}</span>
        }
      </div>

      @if (channels().length > 0) {
        <div class="live-preset-bar" role="group" aria-labelledby="earn-saved-label">
          <span class="preset-lbl" id="earn-saved-label">⚡ Load My Saved Channel Metrics:</span>
          @for (ch of channels(); track ch.id) {
            <button
              type="button"
              class="live-ch-btn"
              [class.active]="activeChannelLabel() === ch.channelName + ' (' + ch.channelHandle + ')'"
              [attr.aria-pressed]="activeChannelLabel() === ch.channelName + ' (' + ch.channelHandle + ')'"
              (click)="applyChannelPreset(ch)">
              <span>▶ {{ ch.channelName }}</span>
              <small>{{ ch.channelHandle }} • {{ ch.totalViewsLast30Days | number }} views</small>
            </button>
          }
        </div>
      }

      <div class="calculator-layout">
        <!-- Controls Panel -->
        <section class="controls-panel" aria-labelledby="earn-params-title">
          <h2 id="earn-params-title">Channel Parameters</h2>

          <div class="control-group">
            <span class="group-label" id="earn-platform-label">Platform</span>
            <div class="platform-selector" role="group" aria-labelledby="earn-platform-label">
              @for (bench of benchmarks(); track bench.platform) {
                <button 
                  type="button"
                  [class.active]="request().platform === bench.platform"
                  [attr.aria-pressed]="request().platform === bench.platform"
                  (click)="setPlatform(bench.platform)"
                  class="plat-btn">
                  <span aria-hidden="true">{{ bench.icon }}</span> {{ bench.platform }}
                </button>
              }
            </div>
          </div>

          <div class="control-group">
            <label for="earn-niche">Content Niche</label>
            <select id="earn-niche" [ngModel]="request().niche" (ngModelChange)="onNicheChange($event)" class="form-input">
              @for (niche of niches(); track niche.id) {
                <option [value]="niche.name">
                  {{ niche.name }} (RPM: \${{ niche.minRpmUsd }} - \${{ niche.maxRpmUsd }})
                </option>
              }
            </select>
          </div>

          <div class="control-group">
            <div class="label-row">
              <label for="earn-monthlyViews">Monthly Traffic / Views</label>
              <span class="val-highlight" aria-hidden="true">{{ request().monthlyViews | number }} views</span>
            </div>
            <input id="earn-monthlyViews" 
              type="range" 
              min="10000" 
              max="2000000" 
              step="10000" 
              [attr.aria-valuetext]="(request().monthlyViews | number) + ' views per month'"
              [ngModel]="request().monthlyViews" 
              (ngModelChange)="updateNumericField('monthlyViews', $event)"
              class="range-slider" />
          </div>

          <div class="control-group">
            <div class="label-row">
              <label for="earn-estimatedRpm">Estimated RPM (Ad Revenue per 1,000 views)</label>
              <span class="val-highlight" aria-hidden="true">\${{ request().estimatedRpm }}</span>
            </div>
            <input id="earn-estimatedRpm" 
              type="range" 
              min="0.5" 
              max="15.0" 
              step="0.25" 
              [attr.aria-valuetext]="'$' + request().estimatedRpm + ' per 1,000 views'"
              [ngModel]="request().estimatedRpm" 
              (ngModelChange)="updateNumericField('estimatedRpm', $event)"
              class="range-slider" />
          </div>

          <div class="control-group">
            <div class="label-row">
              <label for="earn-monthlySponsorshipDeals">Monthly Sponsorship Deals</label>
              <span class="val-highlight" aria-hidden="true">{{ request().monthlySponsorshipDeals }} deal(s)</span>
            </div>
            <input id="earn-monthlySponsorshipDeals" 
              type="range" 
              min="0" 
              max="6" 
              step="1" 
              [attr.aria-valuetext]="request().monthlySponsorshipDeals + ' deals per month'"
              [ngModel]="request().monthlySponsorshipDeals" 
              (ngModelChange)="updateNumericField('monthlySponsorshipDeals', $event)"
              class="range-slider" />
          </div>

          <div class="control-group">
            <label for="earn-avgSponsorshipRate">Avg Sponsorship Deal Payout ($)</label>
            <input id="earn-avgSponsorshipRate" 
              type="number" 
              inputmode="decimal"
              min="0"
              max="1000000"
              step="10"
              [attr.aria-invalid]="sponsorshipRateError() ? 'true' : null"
              [attr.aria-describedby]="sponsorshipRateError() ? 'earn-avgSponsorshipRate-err' : 'earn-avgSponsorshipRate-hint'"
              [ngModel]="request().avgSponsorshipRate" 
              (ngModelChange)="onSponsorshipRateChange($event)" 
              class="form-input"
              [class.invalid]="sponsorshipRateError()" />
            @if (sponsorshipRateError(); as msg) {
              <small class="field-error" id="earn-avgSponsorshipRate-err">{{ msg }}</small>
            } @else {
              <small class="field-hint" id="earn-avgSponsorshipRate-hint">Allowed range: $0 – $1,000,000 per deal.</small>
            }
          </div>

          <div class="control-group">
            <div class="label-row">
              <label for="earn-affiliateConversionRatePercentage">Affiliate / Sibling Website Conversion (%)</label>
              <span class="val-highlight" aria-hidden="true">{{ request().affiliateConversionRatePercentage }}%</span>
            </div>
            <input id="earn-affiliateConversionRatePercentage" 
              type="range" 
              min="0.1" 
              max="2.5" 
              step="0.1" 
              [attr.aria-valuetext]="request().affiliateConversionRatePercentage + ' percent'"
              [ngModel]="request().affiliateConversionRatePercentage" 
              (ngModelChange)="updateNumericField('affiliateConversionRatePercentage', $event)"
              class="range-slider" />
          </div>
        </section>

        <!-- Live Projection Result Panel -->
        <section class="results-panel" aria-label="Projected earnings" [attr.aria-busy]="calculating()">
          @if (calcError()) {
            <app-loading-state
              errorTitle="Couldn't calculate earnings"
              [error]="calcError()"
              (retry)="recalculate()" />
          }
          @if (report(); as rep) {
            <div class="summary-hero">
              <span class="hero-lbl">Total Estimated Monthly Income</span>
              <div class="hero-amount">\${{ rep.totalEstimatedMonthlyRevenue | number }}</div>
              <span class="hero-sub">(\${{ rep.totalEstimatedYearlyRevenue | number }} projected annually)</span>
              <div class="effective-rpm-chip">
                Effective RPM across all streams: <strong>\${{ rep.effectiveRpm }}</strong> / 1k views
              </div>
            </div>

            <div class="streams-breakdown">
              <h3 id="earn-streams-title">Revenue Streams Distribution</h3>
              <div class="stream-bars">
                @for (stream of rep.streams; track stream.streamName) {
                  <div class="stream-item">
                    <div class="st-info">
                      <span class="st-name">{{ stream.streamName }}</span>
                      <span class="st-amt">\${{ stream.amount | number }} ({{ stream.percentageShare }}%)</span>
                    </div>
                    <div class="bar-bg" aria-hidden="true">
                      <div class="bar-fill" [style.width.%]="stream.percentageShare"></div>
                    </div>
                  </div>
                }
              </div>
            </div>

            <div class="monetization-tips">
              <h3><span aria-hidden="true">💡</span> High-ROI Monetization Actions</h3>
              <ul>
                @for (tip of rep.monetizationOpportunities; track tip) {
                  <li>{{ tip }}</li>
                }
              </ul>
            </div>
          } @else if (!calcError() && !configError() && !loadingConfig() && !calculating()) {
            <div class="results-empty" role="status">
              <span aria-hidden="true">📊</span>
              <p>Adjust the channel parameters to see your projected monthly income.</p>
            </div>
          }

          <app-ad-slot placement="sidebar" />
        </section>
      </div>
    </div>
  `,
  styles: [`
    .calculator-page {
      max-width: 1300px;
      margin: 0 auto;
      padding: 1.5rem 1rem 3rem;
      display: flex;
      flex-direction: column;
      gap: 1.5rem;
    }
    .header-box h1 {
      font-size: 1.9rem;
      font-weight: 800;
      color: #0f172a;
      margin: 0 0 0.5rem;
    }
    .header-box p {
      color: #64748b;
      margin: 0;
      font-size: 1rem;
      max-width: 800px;
      line-height: 1.5;
    }
    .calculator-layout {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 1.5rem;
    }
    @media (max-width: 900px) {
      .calculator-layout { grid-template-columns: 1fr; }
    }
    .controls-panel {
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 14px;
      padding: 1.5rem;
      display: flex;
      flex-direction: column;
      gap: 1.25rem;
      box-shadow: 0 1px 3px rgba(0,0,0,0.02);
    }
    .controls-panel h2 {
      margin: 0;
      font-size: 1.2rem;
      color: #1e293b;
    }
    .control-group {
      display: flex;
      flex-direction: column;
      gap: 0.4rem;
    }
    .control-group label,
    .group-label {
      font-size: 0.85rem;
      font-weight: 600;
      color: #475569;
    }
    .label-row {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      gap: 0.75rem;
    }
    .val-highlight {
      white-space: nowrap;
      font-weight: 700;
      color: #2563eb;
      font-size: 0.9rem;
    }
    .platform-selector {
      display: flex;
      gap: 0.5rem;
      flex-wrap: wrap;
    }
    .plat-btn {
      padding: 0.4rem 0.8rem;
      border: 1px solid #cbd5e1;
      border-radius: 6px;
      background: #f8fafc;
      cursor: pointer;
      font-size: 0.85rem;
      font-weight: 600;
      transition: all 0.15s ease;
    }
    .plat-btn:hover:not(.active) { border-color: var(--primary); background: #eff6ff; }
    .plat-btn { min-height: 38px; color: var(--text-main); }
    .plat-btn.active {
      background: #2563eb;
      color: white;
      border-color: #2563eb;
    }
    .form-input {
      padding: 0.6rem 0.8rem;
      border: 1px solid #cbd5e1;
      border-radius: 6px;
      font-size: 0.9rem;
      font-family: inherit;
      background: var(--surface);
      color: var(--text-main);
      min-height: 40px;
      width: 100%;
    }
    .form-input:focus-visible { border-color: var(--primary); }
    .form-input.invalid { border-color: var(--danger); background: #fffafa; }
    .field-error { color: #b91c1c; font-size: 0.78rem; font-weight: 600; }
    .field-hint { color: var(--text-muted); font-size: 0.76rem; }
    .results-empty {
      display: flex; flex-direction: column; align-items: center; gap: 0.4rem; text-align: center;
      background: var(--surface); border: 1px dashed #cbd5e1; border-radius: var(--radius-lg);
      padding: 2rem 1.25rem; color: var(--text-muted); font-size: 0.9rem;
    }
    .results-empty span { font-size: 1.8rem; }
    .results-empty p { margin: 0; max-width: 320px; line-height: 1.5; }
    .range-slider {
      width: 100%;
      accent-color: #2563eb;
      cursor: pointer;
    }

    .results-panel {
      display: flex;
      flex-direction: column;
      gap: 1.25rem;
    }
    .summary-hero {
      background: linear-gradient(135deg, #059669 0%, #065f46 100%);
      color: #ffffff;
      padding: 1.75rem;
      border-radius: 14px;
      box-shadow: 0 4px 15px rgba(5, 150, 105, 0.2);
      text-align: center;
    }
    .hero-lbl {
      font-size: 0.9rem;
      opacity: 0.9;
      text-transform: uppercase;
      letter-spacing: 0.04em;
    }
    .hero-amount {
      font-size: 2.8rem;
      font-weight: 800;
      margin: 0.4rem 0;
    }
    .hero-sub {
      font-size: 0.95rem;
      opacity: 0.9;
    }
    .effective-rpm-chip {
      margin-top: 1rem;
      background: rgba(255, 255, 255, 0.15);
      display: inline-block;
      padding: 0.4rem 0.9rem;
      border-radius: 9999px;
      font-size: 0.85rem;
    }

    .streams-breakdown {
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 14px;
      padding: 1.25rem;
    }
    .streams-breakdown h3 {
      margin: 0 0 1rem;
      font-size: 1.1rem;
      color: #1e293b;
    }
    .stream-bars {
      display: flex;
      flex-direction: column;
      gap: 0.8rem;
    }
    .st-info {
      display: flex;
      justify-content: space-between;
      font-size: 0.85rem;
      font-weight: 600;
      color: #334155;
      margin-bottom: 0.25rem;
    }
    .bar-bg {
      background: #f1f5f9;
      height: 10px;
      border-radius: 9999px;
      overflow: hidden;
    }
    .bar-fill {
      background: #2563eb;
      height: 100%;
      border-radius: 9999px;
      transition: width 0.3s ease;
    }

    .monetization-tips {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 14px;
      padding: 1.25rem;
    }
    .monetization-tips h3 {
      margin: 0 0 0.75rem;
      font-size: 1.05rem;
      color: #1e293b;
    }
    .monetization-tips ul {
      margin: 0;
      padding-left: 1.2rem;
      color: #475569;
      font-size: 0.9rem;
      line-height: 1.6;
    }
    .live-preset-bar {
      display: flex;
      align-items: center;
      gap: 0.65rem;
      flex-wrap: wrap;
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 12px;
      padding: 0.75rem 1rem;
    }
    .preset-lbl {
      font-size: 0.82rem;
      font-weight: 700;
      color: #475569;
      text-transform: uppercase;
      letter-spacing: 0.03em;
    }
    .live-ch-btn {
      display: inline-flex;
      flex-direction: column;
      align-items: flex-start;
      gap: 0.1rem;
      padding: 0.45rem 0.85rem;
      border-radius: 8px;
      background: #ffffff;
      border: 1px solid #cbd5e1;
      cursor: pointer;
      color: #0f172a;
      font-weight: 600;
      font-size: 0.85rem;
      transition: all 0.15s ease;
    }
    .live-ch-btn small { color: #64748b; font-weight: 500; font-size: 0.74rem; }
    .live-ch-btn:hover,
    .live-ch-btn.active { border-color: #2563eb; background: #eff6ff; color: #1d4ed8; }
    .live-ch-btn.active { box-shadow: inset 0 0 0 1px #2563eb; }
    .autofill-status:empty { display: none; }
    .handle-autofill-bar {
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 14px;
      padding: 0.9rem 1.15rem;
      display: flex;
      align-items: center;
      gap: 0.75rem;
      flex-wrap: wrap;
    }
    .handle-autofill-bar .preset-lbl { flex-basis: 100%; }
    .autofill-form { display: flex; gap: 0.5rem; flex: 1; min-width: 250px; flex-wrap: wrap; }
    .autofill-input { flex: 1; min-width: 0; width: auto; }
    @media (max-width: 520px) {
      .autofill-form { min-width: 0; flex-basis: 100%; }
      .btn-autofill { flex: 1 1 100%; }
      .hero-amount { font-size: 2.2rem; }
      .summary-hero, .controls-panel { padding: 1.15rem; }
      .label-row { flex-wrap: wrap; gap: 0.15rem 0.75rem; }
    }
    .btn-autofill {
      padding: 0.55rem 1rem;
      border-radius: 8px;
      background: #0f172a;
      color: #fff;
      font-weight: 700;
      border: none;
      cursor: pointer;
      font-size: 0.85rem;
      min-height: 40px;
    }
    .active-chip {
      font-size: 0.78rem;
      font-weight: 700;
      color: #065f46;
      background: #ecfdf5;
      padding: 0.25rem 0.65rem;
      border-radius: 999px;
    }
    .lookup-err { font-size: 0.8rem; color: #b91c1c; font-weight: 600; }
  `]
})
export class EarningsCalculatorComponent implements OnInit {
  private analytics = inject(AnalyticsService);
  readonly locale = inject(LocaleService);

  readonly config = signal<EarningsConfig | null>(null);
  readonly loadingConfig = signal(true);
  readonly configError = signal('');
  readonly calcError = signal('');
  readonly calculating = signal(false);
  readonly sponsorshipRateError = signal('');
  readonly channels = signal<ChannelMetrics[]>([]);
  readonly benchmarks = computed(() => this.config()?.platformBenchmarks ?? []);
  readonly niches = computed(() => this.config()?.niches ?? []);

  lookupHandle = '';
  readonly lookingUp = signal(false);
  readonly activeChannelLabel = signal('');
  readonly lookupMsg = signal('');

  readonly request = signal<EarningsCalculationRequest>({
    platform: 'YouTube',
    niche: '',
    monthlyViews: 100000,
    estimatedRpm: 3.0,
    monthlySponsorshipDeals: 1,
    avgSponsorshipRate: 250,
    affiliateConversionRatePercentage: 0.5,
    avgAffiliatePayout: 15
  });

  readonly report = signal<EarningsReport | null>(null);

  ngOnInit(): void {
    this.analytics.getChannels().subscribe({
      next: chs => this.channels.set(chs),
      // Saved-channel presets are optional; the calculator still works without them.
      error: () => this.channels.set([])
    });
    this.loadConfig();
  }

  loadConfig(): void {
    this.loadingConfig.set(true);
    this.configError.set('');
    this.analytics.getEarningsConfig()
      .pipe(finalize(() => this.loadingConfig.set(false)))
      .subscribe({
        error: () => this.configError.set('The RPM benchmark service is not responding. Check your connection and try again.'),
        next: cfg => {
          this.config.set(cfg);
          const active = this.analytics.activeLookup();
          if (active) {
            this.applyChannelPreset(active.channel);
            return;
          }
          const firstBench = cfg.platformBenchmarks[0];
          const firstNiche = cfg.niches[0];
          if (firstBench) {
            this.request.update(r => ({
              ...r,
              platform: (firstBench.platform as SocialPlatform) || 'YouTube',
              niche: firstNiche?.name || r.niche,
              monthlyViews: firstBench.defaultMonthlyViews,
              estimatedRpm: firstBench.defaultRpmUsd,
              avgSponsorshipRate: firstBench.defaultSponsorshipUsd,
              affiliateConversionRatePercentage: firstBench.affiliateConversionRatePercent,
              avgAffiliatePayout: firstBench.avgOrderValueUsd
            }));
          }
          this.recalculate();
        }
      });
  }

  autoFillFromHandle(): void {
    const q = this.lookupHandle.trim();
    if (!q) return;
    this.lookingUp.set(true);
    this.lookupMsg.set('');
    this.analytics.lookupChannel({
      query: q,
      platform: this.request().platform,
      niche: this.request().niche || undefined
    }).subscribe({
      next: (res) => {
        this.lookingUp.set(false);
        this.applyChannelPreset(res.channel);
      },
      error: (err) => {
        this.lookingUp.set(false);
        this.lookupMsg.set(err?.error?.message || 'Unable to fetch channel metrics.');
      }
    });
  }

  applyChannelPreset(ch: ChannelMetrics): void {
    this.activeChannelLabel.set(`${ch.channelName} (${ch.channelHandle})`);
    this.request.update(r => ({
      ...r,
      platform: ch.platform,
      niche: ch.niche || r.niche,
      monthlyViews: Math.max(ch.totalViewsLast30Days, 1000),
      estimatedRpm: ch.rpmUsd && ch.rpmUsd > 0 ? ch.rpmUsd : r.estimatedRpm
    }));
    this.recalculate();
  }

  setPlatform(plat: string): void {
    this.sponsorshipRateError.set('');
    const bench = this.benchmarks().find(b => b.platform.toLowerCase() === plat.toLowerCase());
    this.request.update(r => ({
      ...r,
      platform: plat as SocialPlatform,
      monthlyViews: bench?.defaultMonthlyViews ?? r.monthlyViews,
      estimatedRpm: bench?.defaultRpmUsd ?? r.estimatedRpm,
      avgSponsorshipRate: bench?.defaultSponsorshipUsd ?? r.avgSponsorshipRate,
      affiliateConversionRatePercentage: bench?.affiliateConversionRatePercent ?? r.affiliateConversionRatePercentage,
      avgAffiliatePayout: bench?.avgOrderValueUsd ?? r.avgAffiliatePayout
    }));
    this.recalculate();
  }

  onNicheChange(nicheName: string): void {
    const niche = this.niches().find(n => n.name === nicheName);
    this.request.update(r => ({
      ...r,
      niche: nicheName,
      estimatedRpm: niche?.suggestedRpmUsd ?? r.estimatedRpm
    }));
    this.recalculate();
  }

  updateNumericField(
    key: 'monthlyViews' | 'estimatedRpm' | 'monthlySponsorshipDeals' | 'avgSponsorshipRate' | 'affiliateConversionRatePercentage',
    rawValue: unknown
  ): void {
    const val = Number(rawValue);
    if (!Number.isFinite(val)) return;
    this.request.update(r => ({ ...r, [key]: val }));
    this.recalculate();
  }

  onSponsorshipRateChange(rawValue: unknown): void {
    const val = Number(rawValue);
    if (rawValue === null || rawValue === '' || !Number.isFinite(val)) {
      this.sponsorshipRateError.set('Enter a payout amount in dollars.');
      return;
    }
    if (val < 0 || val > 1_000_000) {
      this.sponsorshipRateError.set('Payout must be between $0 and $1,000,000.');
      return;
    }
    this.sponsorshipRateError.set('');
    this.updateNumericField('avgSponsorshipRate', val);
  }

  recalculate(): void {
    this.calculating.set(true);
    this.calcError.set('');
    this.analytics.calculateEarnings(this.request())
      .pipe(finalize(() => this.calculating.set(false)))
      .subscribe({
        next: rep => this.report.set(rep),
        error: () => this.calcError.set('The earnings projection could not be calculated right now.')
      });
  }
}
