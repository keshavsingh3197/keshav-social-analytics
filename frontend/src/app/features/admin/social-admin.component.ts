import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs';
import { AuthService } from '../../core/services/auth.service';
import { AnalyticsService } from '../../core/services/analytics.service';
import { EcosystemConfigService } from '../../core/services/ecosystem-config.service';
import {
  LocaleService,
  TranslationParams,
  SiteLocalizationAdminState,
  SiteLocalizationConfigDto
} from '../../core/services/locale.service';
import { LoadingStateComponent } from '../shared/loading/loading-state.component';
import {
  AdMonetizationConfig,
  AdminStatus,
  ChannelMetrics,
  EarningsConfig,
  FunnelCampaign,
  GrowthConfig,
  GrowthSuggestion,
  IntegrationSettingsView,
  SiteConfig,
  SocialPlatform
} from '../../core/models/analytics.models';

type AdminTab = 'channels' | 'funnels' | 'growth' | 'earnings' | 'site';

@Component({
  selector: 'app-social-admin',
  standalone: true,
  imports: [CommonModule, FormsModule, LoadingStateComponent],
  template: `
    <div class="admin-page">
      @if (!auth.isAdmin()) {
        <div class="denied-card" role="alert">
          <h1><span aria-hidden="true">🛡️</span> {{ locale.t('social.admin.deniedTitle') }}</h1>
          <p>{{ locale.t('social.admin.deniedBody') }}</p>
          <button (click)="auth.loginRedirect()" class="btn-primary">{{ locale.t('social.header.signIn') }}</button>
        </div>
      } @else {
        <!-- Top Admin Banner -->
        <section class="admin-hero">
          <div>
            <span class="admin-chip"><span aria-hidden="true">🛡️</span> {{ locale.t('social.admin.chip') }}</span>
            <h1>{{ locale.t('social.admin.title') }}</h1>
            <p>
              {{ locale.t('social.admin.intro') }}
              @if (status(); as st) {
                {{ locale.t('social.admin.storage') }} <strong>{{ st.storageMode }}</strong> • {{ locale.t('social.admin.signedInAs') }} <strong>{{ st.adminUser }}</strong>
              }
            </p>
          </div>
          <div class="hero-actions">
            <a [href]="ecosystem.adminPortalUrl() + '/website'" target="_blank" rel="noopener" class="btn-outline">
              <span aria-hidden="true">🌐</span> {{ locale.t('social.admin.websiteRegistry') }}
            </a>
            <a [href]="ecosystem.adminPortalUrl() + '/settings'" target="_blank" rel="noopener" class="btn-outline">
              <span aria-hidden="true">⚙️</span> {{ locale.t('social.admin.centralConfig') }}
            </a>
          </div>
        </section>

        @if (feedback(); as fb) {
          <div class="feedback-bar" [class.error]="fb.isError" [attr.role]="fb.isError ? 'alert' : 'status'">
            <span>{{ locale.t(fb.key, fb.params) }}{{ fb.code ? locale.t('social.admin.httpCode', { code: fb.code }) : '' }}</span>
            <button type="button" (click)="feedback.set(null)" [attr.aria-label]="locale.t('social.common.dismissMessage')">✕</button>
          </div>
        }

        @if (loadingData()) {
          <app-loading-state variant="rows" [count]="3" label="social.admin.loading" />
        }

        <!-- Tab Switcher -->
        <nav class="tab-bar" [attr.aria-label]="locale.t('social.admin.sectionsAria')">
          <button type="button" [class.active]="activeTab() === 'channels'" [attr.aria-pressed]="activeTab() === 'channels'" (click)="activeTab.set('channels')">
            <span aria-hidden="true">📺</span> {{ locale.t('social.admin.tabChannels', { count: locale.num(channels().length) }) }}
          </button>
          <button type="button" [class.active]="activeTab() === 'funnels'" [attr.aria-pressed]="activeTab() === 'funnels'" (click)="activeTab.set('funnels')">
            <span aria-hidden="true">🎯</span> {{ locale.t('social.admin.tabFunnels', { count: locale.num(funnels().length) }) }}
          </button>
          <button type="button" [class.active]="activeTab() === 'growth'" [attr.aria-pressed]="activeTab() === 'growth'" (click)="activeTab.set('growth')">
            <span aria-hidden="true">🚀</span> {{ locale.t('social.admin.tabGrowth', { count: locale.num(suggestions().length) }) }}
          </button>
          <button type="button" [class.active]="activeTab() === 'earnings'" [attr.aria-pressed]="activeTab() === 'earnings'" (click)="activeTab.set('earnings')">
            <span aria-hidden="true">💰</span> {{ locale.t('social.admin.tabEarnings') }}
          </button>
          <button type="button" [class.active]="activeTab() === 'site'" [attr.aria-pressed]="activeTab() === 'site'" (click)="openSiteTab()">
            <span aria-hidden="true">⚙️</span> {{ locale.t('social.admin.tabSite') }}
          </button>
        </nav>

        <!-- TAB 1: CHANNELS CRUD -->
        @if (activeTab() === 'channels') {
          <section class="panel sync-panel">
            <div class="row-between">
              <div>
                <h2><span aria-hidden="true">⚡</span> {{ locale.t('social.admin.syncTitle') }}</h2>
                <p class="muted">{{ locale.t('social.admin.syncBody') }}</p>
              </div>
              <div class="btn-row">
                <button (click)="runSyncEcosystem(true)" [disabled]="syncing()" class="btn-primary">
                  @if (syncing()) { <span class="btn-spin" aria-hidden="true"></span>{{ locale.t('social.admin.syncing') }} } @else { <span aria-hidden="true">🔄</span> {{ locale.t('social.admin.syncAll') }} }
                </button>
                <button (click)="runRefreshYouTube()" [disabled]="syncing()" class="btn-secondary">
                  <span aria-hidden="true">📺</span> {{ locale.t('social.admin.refreshYouTube') }}
                </button>
                <button (click)="runPurgeLegacy()" [disabled]="syncing()" class="btn-sm danger">
                  <span aria-hidden="true">🧹</span> {{ locale.t('social.admin.purgeLegacy') }}
                </button>
              </div>
            </div>
          </section>

          <section class="panel">
            <h2>{{ locale.t(channelForm.id ? 'social.admin.editChannel' : 'social.admin.addChannel') }}</h2>
            <div class="form-grid">
              <div class="field">
                <label for="sa-channelForm-channelName">{{ locale.t('social.admin.channelName') }}</label>
                <input id="sa-channelForm-channelName" [(ngModel)]="channelForm.channelName" [placeholder]="locale.t('social.admin.channelNamePlaceholder')" />
              </div>
              <div class="field">
                <label for="sa-channelForm-channelHandle">{{ locale.t('social.admin.handle') }}</label>
                <input id="sa-channelForm-channelHandle" [(ngModel)]="channelForm.channelHandle" placeholder="@handle" />
              </div>
              <div class="field">
                <label for="sa-channelForm-platform">{{ locale.t('social.admin.platform') }}</label>
                <select id="sa-channelForm-platform" [(ngModel)]="channelForm.platform">
                  <option value="YouTube">YouTube</option>
                  <option value="Instagram">Instagram</option>
                  <option value="Facebook">Facebook</option>
                  <option value="LinkedIn">LinkedIn</option>
                  <option value="TikTok">TikTok</option>
                  <option value="Twitter">Twitter</option>
                </select>
              </div>
              <div class="field">
                <label for="sa-channelForm-niche">{{ locale.t('social.admin.niche') }}</label>
                <input id="sa-channelForm-niche" [(ngModel)]="channelForm.niche" [placeholder]="locale.t('social.admin.nichePlaceholder')" />
              </div>
              <div class="field">
                <label for="sa-channelForm-followersOrSubscribers">{{ locale.t('social.admin.subscribers') }}</label>
                <input type="number" id="sa-channelForm-followersOrSubscribers" [(ngModel)]="channelForm.followersOrSubscribers" />
              </div>
              <div class="field">
                <label for="sa-channelForm-totalViewsLast30Days">{{ locale.t('social.admin.views30') }}</label>
                <input type="number" id="sa-channelForm-totalViewsLast30Days" [(ngModel)]="channelForm.totalViewsLast30Days" />
              </div>
              <div class="field">
                <label for="sa-channelForm-engagementRatePercentage">{{ locale.t('social.admin.engagement') }}</label>
                <input type="number" step="0.1" id="sa-channelForm-engagementRatePercentage" [(ngModel)]="channelForm.engagementRatePercentage" />
              </div>
              <div class="field">
                <label for="sa-channelForm-averageViewDurationMinutes">{{ locale.t('social.admin.watchDuration') }}</label>
                <input type="number" step="0.1" id="sa-channelForm-averageViewDurationMinutes" [(ngModel)]="channelForm.averageViewDurationMinutes" />
              </div>
              <div class="field">
                <label for="sa-channelForm-videosOrPostsCount">{{ locale.t('social.admin.posts') }}</label>
                <input type="number" id="sa-channelForm-videosOrPostsCount" [(ngModel)]="channelForm.videosOrPostsCount" />
              </div>
              <div class="field">
                <label for="sa-channelForm-growthRateMonthlyPercentage">{{ locale.t('social.admin.monthlyGrowth') }}</label>
                <input type="number" step="0.1" id="sa-channelForm-growthRateMonthlyPercentage" [(ngModel)]="channelForm.growthRateMonthlyPercentage" />
              </div>
              <div class="field">
                <label for="sa-channelForm-rpmUsd">{{ locale.t('social.admin.rpm') }}</label>
                <input type="number" step="0.01" id="sa-channelForm-rpmUsd" [(ngModel)]="channelForm.rpmUsd" />
              </div>
              <div class="field">
                <label for="sa-channelForm-estimatedMonthlyRevenue">{{ locale.t('social.admin.monthlyRevenue') }}</label>
                <input type="number" step="0.01" id="sa-channelForm-estimatedMonthlyRevenue" [(ngModel)]="channelForm.estimatedMonthlyRevenue" />
              </div>
              <div class="field field-wide">
                <label for="sa-channelForm-channelUrl">{{ locale.t('social.admin.channelUrl') }}</label>
                <input id="sa-channelForm-channelUrl" [(ngModel)]="channelForm.channelUrl" placeholder="https://www.youtube.com/@handle" />
              </div>
              <div class="field checkbox-field">
                <label>
                  <input type="checkbox" [(ngModel)]="channelForm.isActive" /> {{ locale.t('social.admin.activeOnDashboard') }}
                </label>
              </div>
            </div>
            <div class="btn-row">
              <button (click)="saveChannel()" class="btn-primary"><span aria-hidden="true">💾</span> {{ locale.t('social.admin.saveChannel') }}</button>
              <button (click)="resetChannelForm()" class="btn-secondary">{{ locale.t('social.admin.resetForm') }}</button>
            </div>

            <div class="table-wrap" role="region" [attr.aria-label]="locale.t('social.admin.channelsTableAria')" tabindex="0">
              <table class="admin-table">
                <thead>
                  <tr>
                    <th scope="col">{{ locale.t('social.admin.colChannel') }}</th>
                    <th scope="col">{{ locale.t('social.admin.colPlatformSource') }}</th>
                    <th scope="col">{{ locale.t('social.admin.colViews30') }}</th>
                    <th scope="col">{{ locale.t('social.admin.colFollowers') }}</th>
                    <th scope="col">{{ locale.t('social.admin.colLiveVideos') }}</th>
                    <th scope="col">{{ locale.t('social.admin.colRevenue') }}</th>
                    <th scope="col">{{ locale.t('social.admin.colStatus') }}</th>
                    <th scope="col">{{ locale.t('social.admin.colActions') }}</th>
                  </tr>
                </thead>
                <tbody>
                  @for (ch of channels(); track ch.id) {
                    <tr>
                      <td><strong>{{ ch.channelName }}</strong><br><small>{{ ch.channelHandle }}</small></td>
                      <td>{{ ch.platform }}<br><small>{{ ch.dataSource || locale.t('social.admin.sourceAdmin') }}</small></td>
                      <td>{{ locale.num(ch.totalViewsLast30Days) }}</td>
                      <td>{{ locale.num(ch.followersOrSubscribers) }}</td>
                      <td>{{ locale.num(ch.recentVideos?.length || ch.videosOrPostsCount) }}</td>
                      <td>{{ locale.usd(ch.estimatedMonthlyRevenue || 0, 2) }}</td>
                      <td><span class="pill" [class.inactive]="ch.isActive === false">{{ locale.t(ch.isActive === false ? 'social.admin.hidden' : 'social.admin.active') }}</span></td>
                      <td class="act-cell">
                        @if (ch.platform === 'YouTube') {
                          <button (click)="syncSingleChannel(ch.id)" class="btn-sm"><span aria-hidden="true">⚡</span> {{ locale.t('social.admin.sync') }}</button>
                        }
                        <button (click)="editChannel(ch)" class="btn-sm">{{ locale.t('social.admin.edit') }}</button>
                        <button (click)="removeChannel(ch.id)" class="btn-sm danger">{{ locale.t('social.admin.delete') }}</button>
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          </section>
        }

        <!-- TAB 2: TRAFFIC FUNNELS CRUD -->
        @if (activeTab() === 'funnels') {
          <section class="panel">
            <h2>{{ locale.t(funnelForm.id ? 'social.admin.editFunnel' : 'social.admin.createFunnel') }}</h2>
            <div class="form-grid">
              <div class="field">
                <label for="sa-funnelForm-title">{{ locale.t('social.admin.campaignTitle') }}</label>
                <input id="sa-funnelForm-title" [(ngModel)]="funnelForm.title" [placeholder]="locale.t('social.admin.campaignTitlePlaceholder')" />
              </div>
              <div class="field">
                <label for="sa-funnelForm-sourcePlatform">{{ locale.t('social.admin.sourcePlatform') }}</label>
                <input id="sa-funnelForm-sourcePlatform" [(ngModel)]="funnelForm.sourcePlatform" [placeholder]="locale.t('social.admin.sourcePlaceholder')" />
              </div>
              <div class="field">
                <label for="sa-funnelForm-destinationUrl">{{ locale.t('social.admin.destinationUrl') }}</label>
                <input id="sa-funnelForm-destinationUrl" [(ngModel)]="funnelForm.destinationUrl" placeholder="https://..." />
              </div>
              <div class="field">
                <label for="sa-funnelForm-trackingSlug">{{ locale.t('social.admin.trackingSlug') }}</label>
                <input id="sa-funnelForm-trackingSlug" [(ngModel)]="funnelForm.trackingSlug" placeholder="campaign-slug" />
              </div>
              <div class="field">
                <label for="sa-funnelForm-totalClicks">{{ locale.t('social.admin.totalClicks') }}</label>
                <input type="number" id="sa-funnelForm-totalClicks" [(ngModel)]="funnelForm.totalClicks" />
              </div>
              <div class="field">
                <label for="sa-funnelForm-conversions">{{ locale.t('social.admin.conversions') }}</label>
                <input type="number" id="sa-funnelForm-conversions" [(ngModel)]="funnelForm.conversions" />
              </div>
              <div class="field checkbox-field">
                <label><input type="checkbox" [(ngModel)]="funnelForm.isActive" /> {{ locale.t('social.admin.activeCampaign') }}</label>
              </div>
            </div>
            <div class="btn-row">
              <button (click)="saveFunnel()" class="btn-primary"><span aria-hidden="true">💾</span> {{ locale.t('social.admin.saveFunnel') }}</button>
              <button (click)="resetFunnelForm()" class="btn-secondary">{{ locale.t('social.admin.resetForm') }}</button>
            </div>

            <div class="table-wrap" role="region" [attr.aria-label]="locale.t('social.admin.funnelsTableAria')" tabindex="0">
              <table class="admin-table">
                <thead>
                  <tr>
                    <th scope="col">{{ locale.t('social.admin.colTitle') }}</th>
                    <th scope="col">{{ locale.t('social.admin.colSlug') }}</th>
                    <th scope="col">{{ locale.t('social.admin.colTarget') }}</th>
                    <th scope="col">{{ locale.t('social.admin.colClicksConv') }}</th>
                    <th scope="col">{{ locale.t('social.admin.colStatus') }}</th>
                    <th scope="col">{{ locale.t('social.admin.colActions') }}</th>
                  </tr>
                </thead>
                <tbody>
                  @for (f of funnels(); track f.id) {
                    <tr>
                      <td><strong>{{ f.title }}</strong><br><small>{{ f.sourcePlatform }}</small></td>
                      <td><code>/t/{{ f.trackingSlug }}</code></td>
                      <td><small>{{ f.destinationUrl }}</small></td>
                      <td>{{ locale.num(f.totalClicks) }} / {{ locale.num(f.conversions) }} ({{ locale.num(f.conversionRatePercentage, 2) }}%)</td>
                      <td><span class="pill" [class.inactive]="!f.isActive">{{ locale.t(f.isActive ? 'social.admin.active' : 'social.admin.paused') }}</span></td>
                      <td class="act-cell">
                        <button (click)="addConversion(f.id!)" class="btn-sm">{{ locale.t('social.admin.addConversion') }}</button>
                        <button (click)="editFunnel(f)" class="btn-sm">{{ locale.t('social.admin.edit') }}</button>
                        <button (click)="removeFunnel(f.id!)" class="btn-sm danger">{{ locale.t('social.admin.delete') }}</button>
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          </section>
        }

        <!-- TAB 3: GROWTH ADVISOR & CONFIG -->
        @if (activeTab() === 'growth') {
          <section class="panel">
            <h2>{{ locale.t(suggestionForm.id ? 'social.admin.editRule' : 'social.admin.addRule') }}</h2>
            <div class="form-grid">
              <div class="field">
                <label for="sa-suggestionForm-category">{{ locale.t('social.admin.category') }}</label>
                <input id="sa-suggestionForm-category" [(ngModel)]="suggestionForm.category" [placeholder]="locale.t('social.admin.categoryPlaceholder')" />
              </div>
              <div class="field">
                <label for="sa-suggestionForm-title">{{ locale.t('social.admin.fieldTitle') }}</label>
                <input id="sa-suggestionForm-title" [(ngModel)]="suggestionForm.title" [placeholder]="locale.t('social.admin.titlePlaceholder')" />
              </div>
              <div class="field">
                <label for="sa-suggestionForm-impact">{{ locale.t('social.admin.impact') }}</label>
                <select id="sa-suggestionForm-impact" [(ngModel)]="suggestionForm.impact">
                  <option value="High">{{ locale.t('social.admin.impactHigh') }}</option>
                  <option value="Medium">{{ locale.t('social.admin.impactMedium') }}</option>
                  <option value="Low">{{ locale.t('social.admin.impactLow') }}</option>
                </select>
              </div>
              <div class="field">
                <label for="sa-suggestionForm-applicablePlatform">{{ locale.t('social.admin.applicablePlatform') }}</label>
                <select id="sa-suggestionForm-applicablePlatform" [(ngModel)]="suggestionForm.applicablePlatform">
                  <option value="YouTube">YouTube</option>
                  <option value="Instagram">Instagram</option>
                  <option value="Facebook">Facebook</option>
                  <option value="LinkedIn">LinkedIn</option>
                  <option value="TikTok">TikTok</option>
                </select>
              </div>
              <div class="field">
                <label for="sa-suggestionForm-estimatedGain">{{ locale.t('social.admin.estimatedGain') }}</label>
                <input id="sa-suggestionForm-estimatedGain" [(ngModel)]="suggestionForm.estimatedGain" [placeholder]="locale.t('social.admin.gainPlaceholder')" />
              </div>
              <div class="field field-wide">
                <label for="sa-suggestionForm-description">{{ locale.t('social.admin.description') }}</label>
                <input id="sa-suggestionForm-description" [(ngModel)]="suggestionForm.description" />
              </div>
              <div class="field field-wide">
                <label for="sa-suggestionForm-actionItem">{{ locale.t('social.admin.actionItem') }}</label>
                <input id="sa-suggestionForm-actionItem" [(ngModel)]="suggestionForm.actionItem" />
              </div>
            </div>
            <div class="btn-row">
              <button (click)="saveSuggestion()" class="btn-primary"><span aria-hidden="true">💾</span> {{ locale.t('social.admin.saveRule') }}</button>
              <button (click)="resetSuggestionForm()" class="btn-secondary">{{ locale.t('social.admin.reset') }}</button>
            </div>

            <div class="table-wrap" role="region" [attr.aria-label]="locale.t('social.admin.suggestionsTableAria')" tabindex="0">
              <table class="admin-table">
                <thead>
                  <tr>
                    <th scope="col">{{ locale.t('social.admin.colTitle') }}</th>
                    <th scope="col">{{ locale.t('social.admin.colPlatform') }}</th>
                    <th scope="col">{{ locale.t('social.admin.colImpact') }}</th>
                    <th scope="col">{{ locale.t('social.admin.colGain') }}</th>
                    <th scope="col">{{ locale.t('social.admin.colActions') }}</th>
                  </tr>
                </thead>
                <tbody>
                  @for (s of suggestions(); track s.id) {
                    <tr>
                      <td><strong>{{ s.title }}</strong><br><small>{{ s.category }}</small></td>
                      <td>{{ s.applicablePlatform }}</td>
                      <td>{{ impactLabel(s.impact) }}</td>
                      <td>{{ s.estimatedGain }}</td>
                      <td class="act-cell">
                        <button (click)="editSuggestion(s)" class="btn-sm">{{ locale.t('social.admin.edit') }}</button>
                        <button (click)="removeSuggestion(s.id)" class="btn-sm danger">{{ locale.t('social.admin.delete') }}</button>
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>

            <hr class="divider" />
            <h2>{{ locale.t('social.admin.targetsTitle') }}</h2>
            <div class="form-grid">
              <div class="field">
                <label for="sa-growthConfigForm-targetEngagementPercent">{{ locale.t('social.admin.targetEngagement') }}</label>
                <input type="number" step="0.1" id="sa-growthConfigForm-targetEngagementPercent" [(ngModel)]="growthConfigForm.targetEngagementPercent" />
              </div>
              <div class="field">
                <label for="sa-growthConfigForm-targetAvgWatchMinutes">{{ locale.t('social.admin.targetWatch') }}</label>
                <input type="number" step="0.1" id="sa-growthConfigForm-targetAvgWatchMinutes" [(ngModel)]="growthConfigForm.targetAvgWatchMinutes" />
              </div>
              <div class="field field-wide">
                <label for="sa-keywordsCsv">{{ locale.t('social.admin.keywords') }}</label>
                <input id="sa-keywordsCsv" [(ngModel)]="keywordsCsv" [placeholder]="locale.t('social.admin.keywordsPlaceholder')" />
              </div>
              @for (entry of uploadTimeEntries; track entry.platform) {
                <div class="field">
                  <label [attr.for]="'sa-entry-window-' + $index">{{ locale.t('social.admin.bestTime', { platform: entry.platform }) }}</label>
                  <input [attr.id]="'sa-entry-window-' + $index" [(ngModel)]="entry.window" />
                </div>
              }
            </div>
            <div class="btn-row">
              <button (click)="saveGrowthConfig()" class="btn-primary"><span aria-hidden="true">💾</span> {{ locale.t('social.admin.saveAdvisor') }}</button>
            </div>
          </section>
        }

        <!-- TAB 4: EARNINGS BENCHMARKS & NICHES -->
        @if (activeTab() === 'earnings') {
          <section class="panel">
            <h2>{{ locale.t('social.admin.benchmarksTitle') }}</h2>
            <div class="stack">
              @for (b of earningsForm.platformBenchmarks; track $index) {
                <div class="subcard">
                  <div class="form-grid">
                    <div class="field"><label [attr.for]="'sa-b-platform-' + $index">{{ locale.t('social.admin.platform') }}</label><input [attr.id]="'sa-b-platform-' + $index" [(ngModel)]="b.platform" /></div>
                    <div class="field"><label [attr.for]="'sa-b-icon-' + $index">{{ locale.t('social.admin.icon') }}</label><input [attr.id]="'sa-b-icon-' + $index" [(ngModel)]="b.icon" /></div>
                    <div class="field"><label [attr.for]="'sa-b-defaultMonthlyViews-' + $index">{{ locale.t('social.admin.defaultViews') }}</label><input type="number" [attr.id]="'sa-b-defaultMonthlyViews-' + $index" [(ngModel)]="b.defaultMonthlyViews" /></div>
                    <div class="field"><label [attr.for]="'sa-b-defaultRpmUsd-' + $index">{{ locale.t('social.admin.defaultRpm') }}</label><input type="number" step="0.01" [attr.id]="'sa-b-defaultRpmUsd-' + $index" [(ngModel)]="b.defaultRpmUsd" /></div>
                    <div class="field"><label [attr.for]="'sa-b-defaultSponsorshipUsd-' + $index">{{ locale.t('social.admin.defaultSponsor') }}</label><input type="number" [attr.id]="'sa-b-defaultSponsorshipUsd-' + $index" [(ngModel)]="b.defaultSponsorshipUsd" /></div>
                    <div class="field"><label [attr.for]="'sa-b-affiliateConversionRatePercent-' + $index">{{ locale.t('social.admin.affiliateConv') }}</label><input type="number" step="0.1" [attr.id]="'sa-b-affiliateConversionRatePercent-' + $index" [(ngModel)]="b.affiliateConversionRatePercent" /></div>
                  </div>
                </div>
              }
            </div>

            <hr class="divider" />
            <div class="row-between">
              <h2>{{ locale.t('social.admin.nichesTitle') }}</h2>
              <button (click)="addNiche()" class="btn-sm">{{ locale.t('social.admin.addNiche') }}</button>
            </div>
            <div class="stack">
              @for (n of earningsForm.niches; track $index) {
                <div class="subcard">
                  <div class="form-grid">
                    <div class="field"><label [attr.for]="'sa-n-name-' + $index">{{ locale.t('social.admin.nicheName') }}</label><input [attr.id]="'sa-n-name-' + $index" [(ngModel)]="n.name" /></div>
                    <div class="field"><label [attr.for]="'sa-n-minRpmUsd-' + $index">{{ locale.t('social.admin.minRpm') }}</label><input type="number" step="0.1" [attr.id]="'sa-n-minRpmUsd-' + $index" [(ngModel)]="n.minRpmUsd" /></div>
                    <div class="field"><label [attr.for]="'sa-n-maxRpmUsd-' + $index">{{ locale.t('social.admin.maxRpm') }}</label><input type="number" step="0.1" [attr.id]="'sa-n-maxRpmUsd-' + $index" [(ngModel)]="n.maxRpmUsd" /></div>
                    <div class="field"><label [attr.for]="'sa-n-suggestedRpmUsd-' + $index">{{ locale.t('social.admin.suggestedRpm') }}</label><input type="number" step="0.1" [attr.id]="'sa-n-suggestedRpmUsd-' + $index" [(ngModel)]="n.suggestedRpmUsd" /></div>
                    <div class="field field-wide"><label [attr.for]="'sa-n-tip-' + $index">{{ locale.t('social.admin.tip') }}</label><input [attr.id]="'sa-n-tip-' + $index" [(ngModel)]="n.tip" /></div>
                  </div>
                  <button (click)="removeNiche($index)" class="btn-sm danger">{{ locale.t('social.admin.removeNiche') }}</button>
                </div>
              }
            </div>

            <hr class="divider" />
            <div class="row-between">
              <h2>{{ locale.t('social.admin.opportunitiesTitle') }}</h2>
              <button (click)="addOpportunity()" class="btn-sm">{{ locale.t('social.admin.addOpportunity') }}</button>
            </div>
            <div class="stack">
              @for (opp of earningsForm.opportunities; track $index) {
                <div class="subcard">
                  <div class="form-grid">
                    <div class="field"><label [attr.for]="'sa-opp-title-' + $index">{{ locale.t('social.admin.fieldTitle') }}</label><input [attr.id]="'sa-opp-title-' + $index" [(ngModel)]="opp.title" /></div>
                    <div class="field"><label [attr.for]="'sa-opp-platform-' + $index">{{ locale.t('social.admin.platformOrAll') }}</label><input [attr.id]="'sa-opp-platform-' + $index" [(ngModel)]="opp.platform" /></div>
                    <div class="field"><label [attr.for]="'sa-opp-actionUrl-' + $index">{{ locale.t('social.admin.actionUrl') }}</label><input [attr.id]="'sa-opp-actionUrl-' + $index" [(ngModel)]="opp.actionUrl" /></div>
                    <div class="field field-wide"><label [attr.for]="'sa-opp-description-' + $index">{{ locale.t('social.admin.description') }}</label><input [attr.id]="'sa-opp-description-' + $index" [(ngModel)]="opp.description" /></div>
                  </div>
                  <button (click)="removeOpportunity($index)" class="btn-sm danger">{{ locale.t('social.admin.remove') }}</button>
                </div>
              }
            </div>

            <div class="btn-row">
              <button (click)="saveEarningsConfig()" class="btn-primary"><span aria-hidden="true">💾</span> {{ locale.t('social.admin.saveEarnings') }}</button>
            </div>
          </section>
        }

        <!-- TAB 5: SITE CONFIG & CENTRAL GLOBAL ECOSYSTEM -->
        @if (activeTab() === 'site') {
          <section class="panel">
            <h2>{{ locale.t('social.admin.appSettings') }}</h2>
            <div class="form-grid">
              <div class="field field-wide"><label for="sa-siteForm-heroTitle">{{ locale.t('social.admin.heroTitle') }}</label><input id="sa-siteForm-heroTitle" [(ngModel)]="siteForm.heroTitle" /></div>
              <div class="field field-wide"><label for="sa-siteForm-heroSubtitle">{{ locale.t('social.admin.heroSubtitle') }}</label><textarea rows="3" id="sa-siteForm-heroSubtitle" [(ngModel)]="siteForm.heroSubtitle"></textarea></div>
              <div class="field"><label for="sa-siteForm-youtubeSnippetHeader">{{ locale.t('social.admin.snippetHeader') }}</label><input id="sa-siteForm-youtubeSnippetHeader" [(ngModel)]="siteForm.youtubeSnippetHeader" /></div>
              <div class="field"><label for="sa-siteForm-youtubeSnippetFooter">{{ locale.t('social.admin.snippetFooter') }}</label><input id="sa-siteForm-youtubeSnippetFooter" [(ngModel)]="siteForm.youtubeSnippetFooter" /></div>
              <div class="field"><label for="sa-siteForm-hashtags">{{ locale.t('social.admin.hashtags') }}</label><input id="sa-siteForm-hashtags" [(ngModel)]="siteForm.hashtags" /></div>
              <div class="field"><label for="sa-siteForm-defaultDestinationBaseUrl">{{ locale.t('social.admin.defaultDestination') }}</label><input id="sa-siteForm-defaultDestinationBaseUrl" [(ngModel)]="siteForm.defaultDestinationBaseUrl" /></div>
            </div>
            <div class="btn-row">
              <button (click)="saveSiteConfig()" class="btn-primary"><span aria-hidden="true">💾</span> {{ locale.t('social.admin.saveSiteAds') }}</button>
            </div>

            <hr class="divider" />
            <h2><span aria-hidden="true">💰</span> {{ locale.t('social.admin.adsTitle') }}</h2>
            <p class="muted">{{ locale.t('social.admin.adsBody') }}</p>
            <div class="form-grid">
              <div class="field field-wide">
                <label class="chk">
                  <input type="checkbox" [(ngModel)]="adsForm.adsEnabled" />
                  <span>{{ locale.t('social.admin.enableAds') }}</span>
                </label>
              </div>
              <div class="field field-wide">
                <label>{{ locale.t('social.admin.publisherId') }}</label>
                <div class="central-pill-row">
                  <span class="status-pill" [class.ok]="!!(adsForm.adSenseClientId || integrationsView()?.adSenseClientId)">
                    {{ adsForm.adSenseClientId || integrationsView()?.adSenseClientId || locale.t('social.admin.notConfiguredCentral') }}
                  </span>
                  <a [href]="ecosystem.adminPortalUrl() + '/settings?tab=integrations'" target="_blank" rel="noopener" class="btn-sm">
                    {{ locale.t('social.admin.managePublisherId') }} <span aria-hidden="true">→</span>
                  </a>
                </div>
              </div>
              <div class="field">
                <label for="sa-adsForm-adLabel">{{ locale.t('social.admin.adLabel') }}</label>
                <input id="sa-adsForm-adLabel" [(ngModel)]="adsForm.adLabel" [placeholder]="locale.t('social.ads.advertisement')" />
              </div>
              <div class="field"><label for="sa-adsForm-headerAdSlotId">{{ locale.t('social.admin.headerSlot') }}</label><input id="sa-adsForm-headerAdSlotId" [(ngModel)]="adsForm.headerAdSlotId" [placeholder]="locale.t('social.admin.slotPlaceholder')" /></div>
              <div class="field"><label for="sa-adsForm-inFeedAdSlotId">{{ locale.t('social.admin.inFeedSlot') }}</label><input id="sa-adsForm-inFeedAdSlotId" [(ngModel)]="adsForm.inFeedAdSlotId" [placeholder]="locale.t('social.admin.slotPlaceholder')" /></div>
              <div class="field"><label for="sa-adsForm-sidebarAdSlotId">{{ locale.t('social.admin.sidebarSlot') }}</label><input id="sa-adsForm-sidebarAdSlotId" [(ngModel)]="adsForm.sidebarAdSlotId" [placeholder]="locale.t('social.admin.slotPlaceholder')" /></div>
              <div class="field"><label for="sa-adsForm-footerAdSlotId">{{ locale.t('social.admin.footerSlot') }}</label><input id="sa-adsForm-footerAdSlotId" [(ngModel)]="adsForm.footerAdSlotId" [placeholder]="locale.t('social.admin.slotPlaceholder')" /></div>

              <div class="field field-wide">
                <label class="chk">
                  <input type="checkbox" [(ngModel)]="adsForm.sponsorBannerEnabled" />
                  <span>{{ locale.t('social.admin.enableSponsor') }}</span>
                </label>
              </div>
              <div class="field"><label for="sa-adsForm-sponsorBadge">{{ locale.t('social.admin.sponsorBadge') }}</label><input id="sa-adsForm-sponsorBadge" [(ngModel)]="adsForm.sponsorBadge" [placeholder]="locale.t('social.ads.featured')" /></div>
              <div class="field"><label for="sa-adsForm-sponsorTitle">{{ locale.t('social.admin.sponsorTitle') }}</label><input id="sa-adsForm-sponsorTitle" [(ngModel)]="adsForm.sponsorTitle" [placeholder]="locale.t('social.admin.sponsorTitlePlaceholder')" /></div>
              <div class="field field-wide"><label for="sa-adsForm-sponsorDescription">{{ locale.t('social.admin.sponsorDescription') }}</label><input id="sa-adsForm-sponsorDescription" [(ngModel)]="adsForm.sponsorDescription" [placeholder]="locale.t('social.admin.sponsorDescPlaceholder')" /></div>
              <div class="field"><label for="sa-adsForm-sponsorCtaText">{{ locale.t('social.admin.sponsorCta') }}</label><input id="sa-adsForm-sponsorCtaText" [(ngModel)]="adsForm.sponsorCtaText" [placeholder]="locale.t('social.ads.learnMore')" /></div>
              <div class="field"><label for="sa-adsForm-sponsorUrl">{{ locale.t('social.admin.sponsorUrl') }}</label><input id="sa-adsForm-sponsorUrl" [(ngModel)]="adsForm.sponsorUrl" placeholder="https://..." /></div>
            </div>
            <div class="btn-row">
              <button (click)="saveSiteConfig()" class="btn-primary"><span aria-hidden="true">💾</span> {{ locale.t('social.admin.saveAdsSponsor') }}</button>
            </div>

            <hr class="divider" />
            <h2><span aria-hidden="true">🔑</span> {{ locale.t('social.admin.credentialsTitle') }}</h2>
            <p class="muted">{{ locale.t('social.admin.credentialsBody') }}</p>
            <div class="global-summary">
              <div>
                <strong>{{ locale.t('social.admin.ytApiKey') }}</strong>
                @if (integrationsView()?.hasYouTubeApiKey) {
                  <span> {{ locale.t('social.admin.configured', { value: integrationsView()?.youTubeApiKeyMasked || '••••' }) }}</span>
                } @else {
                  <span> {{ locale.t('social.admin.keylessFallback') }}</span>
                }
              </div>
              <div>
                <strong>{{ locale.t('social.admin.oauthApp') }}</strong>
                @if (integrationsView()?.isYouTubeOAuthConfigured) {
                  <span> {{ locale.t('social.admin.activeValue', { value: integrationsView()?.googleClientId }) }}</span>
                } @else {
                  <span> {{ locale.t('social.admin.notSetCentral') }}</span>
                }
              </div>
              <div>
                <strong>{{ locale.t('social.admin.publisherIdLabel') }}</strong>
                <span> {{ integrationsView()?.adSenseClientId || adsForm.adSenseClientId || locale.t('social.admin.notSetCentral') }}</span>
              </div>
            </div>
            <div class="form-grid">
              <div class="field">
                <label for="sa-integrationsForm-ecosystemConfigUrl">{{ locale.t('social.admin.configApiUrl') }}</label>
                <input id="sa-integrationsForm-ecosystemConfigUrl" [(ngModel)]="integrationsForm.ecosystemConfigUrl" placeholder="https://id.keshavsingh.in/api/config" />
              </div>
              <div class="field">
                <label for="sa-integrationsForm-oAuthRedirectUri">{{ locale.t('social.admin.redirectUri') }}</label>
                <input id="sa-integrationsForm-oAuthRedirectUri" [(ngModel)]="integrationsForm.oAuthRedirectUri" placeholder="https://social.keshavsingh.in/youtube/callback" />
              </div>
            </div>
            <div class="btn-row">
              <button (click)="saveIntegrations()" class="btn-primary"><span aria-hidden="true">💾</span> {{ locale.t('social.admin.saveRouting') }}</button>
              <a [href]="ecosystem.adminPortalUrl() + '/settings?tab=integrations'" target="_blank" rel="noopener" class="btn-secondary link-btn">
                {{ locale.t('social.admin.manageSecrets') }} <span aria-hidden="true">→</span>
              </a>
            </div>

            <hr class="divider" />
            <h2><span aria-hidden="true">🌐</span> {{ locale.t('social.admin.localizationTitle') }}</h2>
            <p class="muted">{{ locale.t('social.admin.localizationBody') }}</p>
            @if (locAdminState(); as st) {
              <div class="global-summary">
                <div><strong>{{ locale.t('social.admin.centralPolicy') }}</strong> {{ st.centralAdminPolicy.defaultLocale.toUpperCase() }} ({{ st.centralAdminPolicy.enabledLocales.join(', ') }})</div>
                <div><strong>{{ locale.t('social.admin.effectiveNow') }}</strong> {{ st.effectivePolicy.defaultLocale.toUpperCase() }} • {{ locale.t('social.admin.controlledBy') }} <code>{{ st.effectivePolicy.controlledBy }}</code></div>
              </div>
            }
            <div class="form-grid">
              <div class="field field-wide">
                <label class="chk">
                  <input type="checkbox" [(ngModel)]="locForm.overrideCentralLocalization" />
                  <span>{{ locale.t('social.admin.overrideCentral') }}</span>
                </label>
              </div>
              <div class="field">
                <label for="sa-locForm-defaultLocale">{{ locale.t('social.admin.siteDefaultLanguage') }}</label>
                <select id="sa-locForm-defaultLocale" [(ngModel)]="locForm.defaultLocale" [disabled]="!locForm.overrideCentralLocalization">
                  <option value="en">{{ locale.t('social.admin.langEnglishDefault') }}</option>
                  <option value="hi">हिन्दी (hi)</option>
                </select>
              </div>
              <div class="field">
                <label>{{ locale.t('social.admin.enabledLanguages') }}</label>
                <div style="display:flex;gap:1rem;padding-top:0.35rem;">
                  <label class="chk">
                    <input type="checkbox" [checked]="hasLocLocale('en')" [disabled]="!locForm.overrideCentralLocalization" (change)="toggleLocLocale('en', $event)" />
                    <span>English (en)</span>
                  </label>
                  <label class="chk">
                    <input type="checkbox" [checked]="hasLocLocale('hi')" [disabled]="!locForm.overrideCentralLocalization" (change)="toggleLocLocale('hi', $event)" />
                    <span>हिन्दी (hi)</span>
                  </label>
                </div>
              </div>
              <div class="field field-wide" style="display:flex;flex-wrap:wrap;gap:1.25rem;">
                <label class="chk">
                  <input type="checkbox" [(ngModel)]="locForm.showLanguagePicker" [disabled]="!locForm.overrideCentralLocalization" />
                  <span>{{ locale.t('social.admin.showSwitcher') }}</span>
                </label>
                <label class="chk">
                  <input type="checkbox" [(ngModel)]="locForm.allowVisitorLanguageSwitch" [disabled]="!locForm.overrideCentralLocalization" />
                  <span>{{ locale.t('social.admin.allowSwitch') }}</span>
                </label>
                <label class="chk">
                  <input type="checkbox" [(ngModel)]="locForm.forceLocale" [disabled]="!locForm.overrideCentralLocalization" />
                  <span>{{ locale.t('social.admin.forceDefault') }}</span>
                </label>
              </div>
            </div>
            <div class="btn-row">
              <button type="button" (click)="saveLocalizationPolicy()" [disabled]="locSaving()" class="btn-primary">
                @if (locSaving()) { {{ locale.t('social.admin.saving') }} } @else { <span aria-hidden="true">💾</span> {{ locale.t('social.admin.saveLocalization') }} }
              </button>
              <a [href]="ecosystem.adminPortalUrl() + '/website'" target="_blank" rel="noopener" class="btn-secondary link-btn">
                {{ locale.t('social.admin.editWebsiteDefaults') }} <span aria-hidden="true">→</span>
              </a>
            </div>

            <hr class="divider" />
            <h2>{{ locale.t('social.admin.globalTitle') }}</h2>
            <p class="muted">{{ locale.t('social.admin.globalBody') }}</p>
            <div class="global-summary">
              <div><strong>{{ locale.t('social.admin.creatorName') }}</strong> {{ ecosystem.creatorName() || locale.t('social.admin.notConfigured') }}</div>
              <div><strong>{{ locale.t('social.admin.primaryChannel') }}</strong> {{ ecosystem.youtubeChannelName() || locale.t('social.admin.none') }} ({{ ecosystem.youtubeChannelUrl() || '—' }})</div>
              <div><strong>{{ locale.t('social.admin.syncedChannels') }}</strong> {{ locale.t('social.admin.channelCount', { count: locale.num(ecosystem.channels().length) }) }}</div>
              <div><strong>{{ locale.t('social.admin.footerCopyright') }}</strong> {{ ecosystem.copyrightNotice() || '—' }}</div>
              <div><strong>{{ locale.t('social.admin.registeredApps') }}</strong> {{ locale.t('social.admin.appsSynced', { count: locale.num(ecosystem.websites().length) }) }}</div>
            </div>
            <div class="btn-row">
              <a [href]="ecosystem.adminPortalUrl() + '/website'" target="_blank" rel="noopener" class="btn-primary">
                {{ locale.t('social.admin.manageCentral') }} <span aria-hidden="true">→</span>
              </a>
            </div>
          </section>
        }
      }
    </div>
  `,
  styles: [`
    .admin-page { max-width: 1300px; margin: 0 auto; padding: 1.5rem 1rem 3rem; display: flex; flex-direction: column; gap: 1.5rem; }
    .denied-card { background: #fff; border: 1px solid #fecaca; border-radius: 14px; padding: 2.5rem; text-align: center; max-width: 500px; margin: 3rem auto; }
    .admin-hero { background: linear-gradient(135deg, #0f172a 0%, #1e293b 100%); color: #fff; border-radius: 14px; padding: 1.75rem; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 1rem; }
    .admin-chip { display: inline-block; background: #2563eb; color: #fff; font-size: 0.75rem; font-weight: 700; padding: 0.25rem 0.65rem; border-radius: 999px; margin-bottom: 0.5rem; }
    .admin-hero h1 { margin: 0 0 0.35rem; font-size: 1.55rem; }
    .admin-hero p { margin: 0; color: #cbd5e1; font-size: 0.9rem; }
    .hero-actions { display: flex; gap: 0.65rem; flex-wrap: wrap; }
    .btn-outline { border: 1px solid #475569; color: #f8fafc; padding: 0.55rem 0.95rem; border-radius: 8px; text-decoration: none; font-size: 0.85rem; font-weight: 600; }
    .btn-outline:hover { background: #334155; }
    .feedback-bar { background: #ecfdf5; border: 1px solid #a7f3d0; color: #065f46; padding: 0.75rem 1rem; border-radius: 8px; display: flex; justify-content: space-between; align-items: center; font-weight: 600; font-size: 0.9rem; }
    .feedback-bar.error { background: #fef2f2; border-color: #fecaca; color: #991b1b; }
    .feedback-bar button { background: transparent; border: none; cursor: pointer; font-weight: 700; }
    .tab-bar { display: flex; gap: 0.5rem; overflow-x: auto; scrollbar-width: thin; padding: 5px; margin: -5px; }
    .tab-bar button { white-space: nowrap; flex-shrink: 0; background: #fff; border: 1px solid #e2e8f0; color: #334155; padding: 0.6rem 1rem; border-radius: 8px; font-weight: 600; cursor: pointer; font-size: 0.9rem; }
    .tab-bar button:hover:not(.active) { background: #f1f5f9; }
    .tab-bar button.active { background: #2563eb; color: #fff; border-color: #2563eb; }
    .panel { background: #fff; border: 1px solid #e2e8f0; border-radius: 14px; padding: 1.5rem; display: flex; flex-direction: column; gap: 1.25rem; }
    .panel h2 { margin: 0; font-size: 1.15rem; color: #0f172a; }
    .form-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 0.9rem; }
    .field { display: flex; flex-direction: column; gap: 0.3rem; }
    .field-wide { grid-column: 1 / -1; }
    .field label { font-size: 0.78rem; font-weight: 700; color: #475569; text-transform: uppercase; letter-spacing: 0.02em; }
    .field label.chk, label.chk { display: inline-flex; flex-direction: row; align-items: center; gap: 0.55rem; font-size: 0.9rem; font-weight: 600; color: #1e293b; text-transform: none; letter-spacing: normal; cursor: pointer; }
    .field label.chk input[type="checkbox"], label.chk input[type="checkbox"] { width: auto; margin: 0; accent-color: #2563eb; cursor: pointer; }
    .central-pill-row { display: flex; align-items: center; flex-wrap: wrap; gap: 0.65rem; }
    .status-pill { display: inline-flex; align-items: center; padding: 0.35rem 0.75rem; border-radius: 999px; font-size: 0.82rem; font-weight: 600; background: #f1f5f9; color: #475569; border: 1px solid #cbd5e1; }
    .status-pill.ok { background: #ecfdf5; color: #047857; border-color: #a7f3d0; }
    .link-btn { text-decoration: none; display: inline-flex; align-items: center; }
    .field input, .field select, .field textarea { border: 1px solid #cbd5e1; border-radius: 7px; padding: 0.5rem 0.65rem; font-size: 0.9rem; color: #0f172a; font-family: inherit; }
    .checkbox-field { justify-content: flex-end; }
    .checkbox-field label { text-transform: none; font-size: 0.9rem; display: flex; align-items: center; gap: 0.45rem; cursor: pointer; }
    .btn-row { display: flex; gap: 0.75rem; flex-wrap: wrap; }
    .btn-primary { background: #2563eb; color: #fff; border: none; padding: 0.6rem 1.2rem; border-radius: 8px; font-weight: 600; cursor: pointer; text-decoration: none; font-size: 0.9rem; }
    .btn-primary:hover { background: #1d4ed8; }
    .btn-secondary { background: #f1f5f9; color: #334155; border: 1px solid #cbd5e1; padding: 0.6rem 1rem; border-radius: 8px; font-weight: 600; cursor: pointer; }
    .table-wrap { overflow-x: auto; }
    .admin-table { width: 100%; border-collapse: collapse; font-size: 0.88rem; }
    .admin-table th, .admin-table td { text-align: left; padding: 0.65rem 0.75rem; border-bottom: 1px solid #e2e8f0; }
    .admin-table th { background: #f8fafc; font-weight: 700; color: #475569; font-size: 0.78rem; text-transform: uppercase; }
    .act-cell { display: flex; gap: 0.4rem; flex-wrap: wrap; }
    .btn-sm { background: #eff6ff; color: #1d4ed8; border: 1px solid #bfdbfe; padding: 0.3rem 0.6rem; border-radius: 6px; font-size: 0.8rem; font-weight: 600; cursor: pointer; }
    .btn-sm.danger { background: #fef2f2; color: #dc2626; border-color: #fecaca; }
    .pill { background: #ecfdf5; color: #047857; padding: 0.15rem 0.5rem; border-radius: 999px; font-size: 0.75rem; font-weight: 700; }
    .pill.inactive { background: #f1f5f9; color: #64748b; }
    .divider { border: none; border-top: 1px solid #e2e8f0; margin: 0.5rem 0; }
    .stack { display: flex; flex-direction: column; gap: 0.85rem; }
    .subcard { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 1rem; display: flex; flex-direction: column; gap: 0.75rem; }
    .row-between { display: flex; justify-content: space-between; align-items: center; }
    .muted { color: #64748b; font-size: 0.9rem; margin: 0; }
    .global-summary { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 1rem; display: flex; flex-direction: column; gap: 0.4rem; font-size: 0.9rem; color: #1e293b; }
  `]
})
export class SocialAdminComponent implements OnInit {
  readonly auth = inject(AuthService);
  private analytics = inject(AnalyticsService);
  readonly ecosystem = inject(EcosystemConfigService);
  readonly locale = inject(LocaleService);

  readonly locAdminState = signal<SiteLocalizationAdminState | null>(null);
  readonly locSaving = signal(false);
  locForm: SiteLocalizationConfigDto = {
    overrideCentralLocalization: false,
    defaultLocale: 'en',
    enabledLocales: ['en', 'hi'],
    allowVisitorLanguageSwitch: true,
    showLanguagePicker: true,
    forceLocale: false
  };

  readonly activeTab = signal<AdminTab>('channels');
  readonly status = signal<AdminStatus | null>(null);
  /** Feedback as a translation key (or an API message shown as-is), params and optional HTTP status. */
  readonly feedback = signal<{ key: string; params?: TranslationParams; code?: number; isError: boolean } | null>(null);
  readonly syncing = signal(false);
  readonly loadingData = signal(false);
  readonly integrationsView = signal<IntegrationSettingsView | null>(null);

  readonly channels = signal<ChannelMetrics[]>([]);
  readonly funnels = signal<FunnelCampaign[]>([]);
  readonly suggestions = signal<GrowthSuggestion[]>([]);

  integrationsForm = {
    ecosystemConfigUrl: 'https://id.keshavsingh.in/api/config',
    oAuthRedirectUri: ''
  };

  channelForm: ChannelMetrics = this.emptyChannel();
  funnelForm: FunnelCampaign = this.emptyFunnel();
  suggestionForm: GrowthSuggestion = this.emptySuggestion();
  growthConfigForm: GrowthConfig = { bestUploadTimes: {}, highDemandKeywords: [], targetEngagementPercent: 6.5, targetAvgWatchMinutes: 5 };
  uploadTimeEntries: Array<{ platform: string; window: string }> = [];
  keywordsCsv = '';

  earningsForm: EarningsConfig = { platformBenchmarks: [], niches: [], opportunities: [] };
  adsForm: AdMonetizationConfig = this.emptyAds();
  siteForm: SiteConfig = {
    heroTitle: '',
    heroSubtitle: '',
    youtubeSnippetHeader: '',
    youtubeSnippetFooter: '',
    hashtags: '',
    defaultDestinationBaseUrl: '',
    adminPortalUrl: 'https://admin.keshavsingh.in'
  };

  ngOnInit(): void {
    this.ecosystem.load();
    if (this.auth.isAdmin()) {
      this.loadAll();
    }
  }

  private loadAll(): void {
    let pending = 8;
    const done = () => {
      pending -= 1;
      if (pending <= 0) this.loadingData.set(false);
    };
    this.loadingData.set(true);
    this.analytics.getAdminStatus().pipe(finalize(done)).subscribe({
      next: s => this.status.set(s),
      error: err => this.notifyError('social.admin.err.verifySession', err)
    });
    this.analytics.getAdminChannels().pipe(finalize(done)).subscribe({
      next: list => this.channels.set(list),
      error: err => this.notifyError('social.admin.err.loadChannels', err)
    });
    this.analytics.getAdminFunnels().pipe(finalize(done)).subscribe({
      next: list => this.funnels.set(list),
      error: err => this.notifyError('social.admin.err.loadFunnels', err)
    });
    this.analytics.getAdminSuggestions().pipe(finalize(done)).subscribe({
      next: list => this.suggestions.set(list),
      error: err => this.notifyError('social.admin.err.loadRecommendations', err)
    });
    this.analytics.getIntegrations().pipe(finalize(done)).subscribe({
      next: v => {
        this.integrationsView.set(v);
        this.integrationsForm.ecosystemConfigUrl = v.ecosystemConfigUrl || 'https://id.keshavsingh.in/api/config';
        this.integrationsForm.oAuthRedirectUri = v.oAuthRedirectUri || '';
      },
      error: err => this.notifyError('social.admin.err.loadIntegrations', err)
    });
    this.analytics.getGrowthConfig().pipe(finalize(done)).subscribe(cfg => {
      this.growthConfigForm = cfg;
      this.keywordsCsv = (cfg.highDemandKeywords || []).join(', ');
      this.uploadTimeEntries = Object.entries(cfg.bestUploadTimes || {}).map(([platform, window]) => ({ platform, window }));
    });
    this.analytics.getEarningsConfig().pipe(finalize(done)).subscribe(cfg => {
      this.earningsForm = {
        ...cfg,
        platformBenchmarks: cfg.platformBenchmarks.map(x => ({ ...x })),
        niches: cfg.niches.map(x => ({ ...x })),
        opportunities: cfg.opportunities.map(x => ({ ...x }))
      };
    });
    this.analytics.getSiteConfig().pipe(finalize(done)).subscribe(cfg => {
      this.siteForm = { ...cfg };
      this.adsForm = { ...this.emptyAds(), ...(cfg.ads || {}) };
    });
  }

  // ---- Central Sync & Integrations ----
  runSyncEcosystem(purgeLegacy: boolean): void {
    this.syncing.set(true);
    this.analytics.syncEcosystem(purgeLegacy).subscribe({
      next: res => {
        this.syncing.set(false);
        this.notify(res.message);
        this.loadAll();
      },
      error: err => {
        this.syncing.set(false);
        this.notifyError('social.admin.err.syncEcosystem', err);
      }
    });
  }

  runRefreshYouTube(): void {
    this.syncing.set(true);
    this.analytics.syncAllYouTube().subscribe({
      next: res => {
        this.syncing.set(false);
        this.notify(res.message);
        this.loadAll();
      },
      error: err => {
        this.syncing.set(false);
        this.notifyError('social.admin.err.refreshYouTube', err);
      }
    });
  }

  syncSingleChannel(id: string): void {
    this.analytics.syncChannelLive(id).subscribe({
      next: updated => {
        this.channels.update(list => list.map(c => c.id === updated.id ? updated : c));
        this.notify('social.admin.ok.syncedChannel', { name: updated.channelName, count: updated.recentVideos?.length || 0 });
      },
      error: err => this.notifyError('social.admin.err.liveSync', err)
    });
  }

  runPurgeLegacy(): void {
    this.analytics.purgeLegacyDemo().subscribe({
      next: res => {
        this.notify('social.admin.ok.purged', { count: res.purgedChannels });
        this.analytics.getAdminChannels().subscribe(list => this.channels.set(list));
      },
      error: err => this.notifyError('social.admin.err.purge', err)
    });
  }

  saveIntegrations(): void {
    this.analytics.saveIntegrations({
      oAuthRedirectUri: this.integrationsForm.oAuthRedirectUri,
      ecosystemConfigUrl: this.integrationsForm.ecosystemConfigUrl
    }).subscribe({
      next: saved => {
        this.integrationsView.set(saved);
        this.integrationsForm.oAuthRedirectUri = saved.oAuthRedirectUri || '';
        this.notify('social.admin.ok.routingSaved');
      },
      error: err => this.notifyError('social.admin.err.saveIntegrations', err)
    });
  }

  // ---- Channels ----
  editChannel(ch: ChannelMetrics): void { this.channelForm = { ...ch }; }
  resetChannelForm(): void { this.channelForm = this.emptyChannel(); }
  saveChannel(): void {
    this.analytics.saveChannel(this.channelForm).subscribe({
      next: () => {
        this.notify('social.admin.ok.channelSaved');
        this.resetChannelForm();
        this.analytics.getAdminChannels().subscribe(list => this.channels.set(list));
      },
      error: err => this.notifyError('social.admin.err.saveChannel', err)
    });
  }
  removeChannel(id: string): void {
    this.analytics.deleteChannel(id).subscribe({
      next: () => {
        this.channels.update(list => list.filter(c => c.id !== id));
        this.notify('social.admin.ok.channelRemoved');
      },
      error: err => this.notifyError('social.admin.err.deleteChannel', err)
    });
  }

  // ---- Funnels ----
  editFunnel(f: FunnelCampaign): void { this.funnelForm = { ...f }; }
  resetFunnelForm(): void { this.funnelForm = this.emptyFunnel(); }
  saveFunnel(): void {
    this.analytics.saveFunnel(this.funnelForm).subscribe({
      next: () => {
        this.notify('social.admin.ok.funnelSaved');
        this.resetFunnelForm();
        this.analytics.getAdminFunnels().subscribe(list => this.funnels.set(list));
      },
      error: err => this.notifyError('social.admin.err.saveFunnel', err)
    });
  }
  addConversion(id: string): void {
    this.analytics.recordConversion(id).subscribe({
      next: updated => {
        this.funnels.update(list => list.map(f => f.id === updated.id ? updated : f));
        this.notify('social.admin.ok.conversionRecorded', { title: updated.title });
      },
      error: err => this.notifyError('social.admin.err.updateConversions', err)
    });
  }
  removeFunnel(id: string): void {
    this.analytics.deleteFunnel(id).subscribe({
      next: () => {
        this.funnels.update(list => list.filter(f => f.id !== id));
        this.notify('social.admin.ok.funnelRemoved');
      },
      error: err => this.notifyError('social.admin.err.deleteFunnel', err)
    });
  }

  // ---- Growth Advisor ----
  editSuggestion(s: GrowthSuggestion): void { this.suggestionForm = { ...s }; }
  resetSuggestionForm(): void { this.suggestionForm = this.emptySuggestion(); }
  saveSuggestion(): void {
    this.analytics.saveSuggestion(this.suggestionForm).subscribe({
      next: () => {
        this.notify('social.admin.ok.ruleSaved');
        this.resetSuggestionForm();
        this.analytics.getAdminSuggestions().subscribe(list => this.suggestions.set(list));
      },
      error: err => this.notifyError('social.admin.err.saveRule', err)
    });
  }
  removeSuggestion(id: string): void {
    this.analytics.deleteSuggestion(id).subscribe({
      next: () => {
        this.suggestions.update(list => list.filter(s => s.id !== id));
        this.notify('social.admin.ok.ruleRemoved');
      },
      error: err => this.notifyError('social.admin.err.deleteRule', err)
    });
  }
  saveGrowthConfig(): void {
    const times: Record<string, string> = {};
    for (const e of this.uploadTimeEntries) {
      if (e.platform.trim()) times[e.platform.trim()] = e.window;
    }
    const payload: GrowthConfig = {
      ...this.growthConfigForm,
      bestUploadTimes: times,
      highDemandKeywords: this.keywordsCsv.split(',').map(k => k.trim()).filter(Boolean)
    };
    this.analytics.saveGrowthConfig(payload).subscribe({
      next: saved => {
        this.growthConfigForm = saved;
        this.notify('social.admin.ok.growthSaved');
      },
      error: err => this.notifyError('social.admin.err.saveGrowth', err)
    });
  }

  // ---- Earnings Config ----
  addNiche(): void {
    this.earningsForm.niches.push({
      id: 'n-' + Date.now(),
      name: this.locale.t('social.admin.newNiche'),
      minRpmUsd: 1.5,
      maxRpmUsd: 5.0,
      suggestedRpmUsd: 3.0,
      tip: ''
    });
  }
  removeNiche(index: number): void { this.earningsForm.niches.splice(index, 1); }
  addOpportunity(): void {
    this.earningsForm.opportunities.push({
      id: 'opp-' + Date.now(),
      title: this.locale.t('social.admin.newOpportunity'),
      platform: 'All',
      impact: 'High',
      description: '',
      actionUrl: this.ecosystem.websites()[0]?.url || ''
    });
  }
  removeOpportunity(index: number): void { this.earningsForm.opportunities.splice(index, 1); }
  saveEarningsConfig(): void {
    this.analytics.saveEarningsConfig(this.earningsForm).subscribe({
      next: saved => {
        this.earningsForm = saved;
        this.notify('social.admin.ok.earningsSaved');
      },
      error: err => this.notifyError('social.admin.err.saveEarnings', err)
    });
  }

  // ---- Site Config ----
  openSiteTab(): void {
    this.activeTab.set('site');
    this.loadLocalizationState();
  }

  loadLocalizationState(): void {
    this.locale.getSiteLocalizationAdminState().subscribe({
      next: state => {
        this.locAdminState.set(state);
        this.locForm = {
          overrideCentralLocalization: !!state.localSettings.overrideCentralLocalization,
          defaultLocale: state.localSettings.defaultLocale || 'en',
          enabledLocales: [...(state.localSettings.enabledLocales?.length ? state.localSettings.enabledLocales : ['en', 'hi'])],
          allowVisitorLanguageSwitch: state.localSettings.allowVisitorLanguageSwitch,
          showLanguagePicker: state.localSettings.showLanguagePicker,
          forceLocale: state.localSettings.forceLocale
        };
      },
      error: err => this.notifyError('social.admin.err.loadLocalization', err)
    });
  }

  hasLocLocale(code: string): boolean {
    return (this.locForm.enabledLocales || []).includes(code);
  }

  toggleLocLocale(code: string, ev: Event): void {
    const checked = (ev.target as HTMLInputElement).checked;
    const next = new Set(this.locForm.enabledLocales || []);
    if (checked) {
      next.add(code);
    } else if (next.size > 1) {
      next.delete(code);
    }
    this.locForm.enabledLocales = Array.from(next);
    if (!this.locForm.enabledLocales.includes(this.locForm.defaultLocale)) {
      this.locForm.defaultLocale = (this.locForm.enabledLocales[0] as 'en' | 'hi') || 'en';
    }
  }

  saveLocalizationPolicy(): void {
    this.locSaving.set(true);
    this.locale.updateSiteLocalization(this.locForm).subscribe({
      next: state => {
        this.locAdminState.set(state);
        this.locSaving.set(false);
        this.notify('social.admin.ok.localizationSaved');
      },
      error: err => {
        this.locSaving.set(false);
        this.notifyError('social.admin.err.saveLocalization', err);
      }
    });
  }

  saveSiteConfig(): void {
    this.analytics.saveSiteConfig({ ...this.siteForm, ads: { ...this.adsForm } }).subscribe({
      next: saved => {
        this.siteForm = { ...saved };
        this.adsForm = { ...this.emptyAds(), ...(saved.ads || {}) };
        this.notify('social.admin.ok.siteSaved');
      },
      error: err => this.notifyError('social.admin.err.saveSite', err)
    });
  }

  private emptyAds(): AdMonetizationConfig {
    return {
      adsEnabled: false,
      adSenseClientId: '',
      headerAdSlotId: '',
      inFeedAdSlotId: '',
      sidebarAdSlotId: '',
      footerAdSlotId: '',
      // Left empty so the public site shows the localized default (Advertisement / Featured / Learn More).
      adLabel: '',
      sponsorBannerEnabled: false,
      sponsorBadge: '',
      sponsorTitle: '',
      sponsorDescription: '',
      sponsorCtaText: '',
      sponsorUrl: ''
    };
  }

  /** `key` is a translation key, or an API message that is shown as-is. */
  private notify(key: string, params?: TranslationParams): void {
    this.feedback.set({ key, params, isError: false });
  }
  private notifyError(key: string, err: { status?: number }): void {
    this.feedback.set({ key, code: err?.status || undefined, isError: true });
  }

  /** Localized label for High/Medium/Low impact codes (unknown values shown as stored). */
  impactLabel(impact: string): string {
    switch (impact) {
      case 'High': return this.locale.t('social.admin.impactHigh');
      case 'Medium': return this.locale.t('social.admin.impactMedium');
      case 'Low': return this.locale.t('social.admin.impactLow');
      default: return impact;
    }
  }

  private emptyChannel(): ChannelMetrics {
    return {
      id: '',
      channelName: '',
      channelHandle: '',
      platform: 'YouTube' as SocialPlatform,
      niche: this.locale.t('social.admin.nicheDefault'),
      followersOrSubscribers: 0,
      totalViewsLast30Days: 0,
      engagementRatePercentage: 0,
      averageViewDurationMinutes: 0,
      videosOrPostsCount: 0,
      growthRateMonthlyPercentage: 0,
      rpmUsd: 3.2,
      estimatedMonthlyRevenue: 0,
      channelUrl: '',
      isActive: true,
      lastUpdated: new Date().toISOString()
    };
  }

  private emptyFunnel(): FunnelCampaign {
    return {
      id: '',
      title: '',
      sourcePlatform: this.locale.t('social.admin.sourcePlaceholder'),
      destinationUrl: this.ecosystem.websites()[0]?.url || '',
      trackingSlug: '',
      totalClicks: 0,
      conversions: 0,
      conversionRatePercentage: 0,
      isActive: true
    };
  }

  private emptySuggestion(): GrowthSuggestion {
    return {
      id: '',
      category: this.locale.t('social.admin.categoryPlaceholder'),
      title: '',
      description: '',
      impact: 'High',
      actionItem: '',
      estimatedGain: this.locale.t('social.admin.gainDefault'),
      applicablePlatform: 'YouTube'
    };
  }
}
