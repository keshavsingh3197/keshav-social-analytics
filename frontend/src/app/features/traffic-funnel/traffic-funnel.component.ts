import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { AnalyticsService } from '../../core/services/analytics.service';
import { EcosystemConfigService } from '../../core/services/ecosystem-config.service';
import { AuthService } from '../../core/services/auth.service';
import { LocaleService } from '../../core/services/locale.service';
import { AdSlotComponent } from '../shared/ad-slot/ad-slot.component';
import { LoadingStateComponent } from '../shared/loading/loading-state.component';
import { FunnelCampaign, SiteConfig } from '../../core/models/analytics.models';

@Component({
  selector: 'app-traffic-funnel',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, AdSlotComponent, LoadingStateComponent],
  template: `
    <div class="funnel-page">
      <div class="header-box">
        <div class="header-box-row">
          <div>
            <h1>{{ locale.t('social.funnel.title') }}</h1>
            <p>
              Convert video viewers and social visitors into tracked website sessions and conversions.
              Each signed-in creator manages their own private campaigns and short tracking URLs (<code>/t/...</code>).
            </p>
          </div>
          @if (studioPortalUrl(); as studioUrl) {
            <a [href]="studioUrl + '/automation'" target="_blank" rel="noopener" class="btn-studio-auto">
              ⚡ Open Daily Auto-Post Studio →
            </a>
          }
        </div>
      </div>

      <!-- Quick Funnel Presets -->
      <section class="preset-section">
        <h3>🚀 {{ ecosystemTitle() }}</h3>
        <p class="section-sub">
          @if (auth.isAuthenticated()) {
            Generate or copy trackable referral links in your private funnel workspace:
          } @else {
            Featured connected destinations (sign in to create your own tracked referral links):
          }
        </p>

        <div class="preset-grid">
          @for (site of promoSites(); track site.key) {
            <div class="preset-card">
              <div class="preset-icon">{{ site.icon || '🌐' }}</div>
              <div class="preset-details">
                <strong>{{ site.name }}</strong>
                <span>Target: {{ site.url.replace('https://', '') }}</span>
              </div>
              @if (findCampaignByDestination(site.url); as matched) {
                <button (click)="copyLink(matched.trackingSlug)" class="btn-preset">
                  📋 Copy Link
                </button>
              } @else if (auth.isAuthenticated()) {
                <button (click)="createEcosystemCampaign(site.name + ' Funnel', site.url, 'yt-' + site.key)" class="btn-preset" [disabled]="creatingPresetSlug() === ('yt-' + site.key)">
                  @if (creatingPresetSlug() === ('yt-' + site.key)) { <span class="btn-spin" aria-hidden="true"></span>Generating… } @else { Generate Link }
                </button>
              } @else {
                <a [href]="site.url" target="_blank" rel="noopener" class="btn-preset-link">Visit →</a>
              }
            </div>
          }
        </div>
      </section>

      <!-- Create Custom Campaign Bar (Authenticated Users - Private per User) -->
      @if (auth.isAuthenticated()) {
        <section class="create-card">
          <h3>Create New Private Tracked Campaign Link</h3>
          <div class="form-row">
            <input 
              type="text" 
              [ngModel]="campaignTitle()" 
              aria-label="Campaign title"
              (ngModelChange)="campaignTitle.set($event)"
              placeholder="Campaign Title (e.g. YouTube Video #45 Link)" 
              class="f-input" />
            <input 
              type="text" 
              [ngModel]="campaignSource()" 
              aria-label="Traffic source"
              (ngModelChange)="campaignSource.set($event)"
              placeholder="Source (e.g. YouTube Description)" 
              class="f-input" />
            <input 
              type="text" 
              [ngModel]="campaignDestination()" 
              aria-label="Destination URL"
              inputmode="url"
              autocomplete="url"
              (ngModelChange)="campaignDestination.set($event)"
              placeholder="Destination URL (https://...)" 
              class="f-input" />
            <button (click)="submitCampaign()" class="btn-create" [disabled]="creating()">
              @if (creating()) { <span class="btn-spin" aria-hidden="true"></span>Creating… } @else { Create Funnel }
            </button>
          </div>
          @if (statusMessage(); as msg) {
            <div class="status-toast" role="status" aria-live="polite">{{ msg }}</div>
          }
        </section>
      } @else {
        <section class="create-card admin-lock-card">
          <div class="lock-row">
            <span>🔐 Sign in with SSO to create your own tracked <code>/t/...</code> funnel links and view your private click/conversion metrics.</span>
            <button (click)="auth.loginRedirect()" class="btn-preset">Sign in with SSO</button>
          </div>
          @if (statusMessage(); as msg) {
            <div class="status-toast" role="status" aria-live="polite">{{ msg }}</div>
          }
        </section>
      }

      <app-ad-slot placement="infeed" />

      <!-- Active Campaigns Table -->
      <section class="campaigns-section">
        <div class="campaigns-head">
          <h3>Active Traffic Campaigns & Conversion Metrics</h3>
          @if (auth.isAdmin()) {
            <a routerLink="/admin" class="manage-link">Manage all funnels in Admin →</a>
          }
        </div>
        @if (loadingCampaigns() || campaignsError()) {
          <app-loading-state
            variant="rows"
            [count]="3"
            label="Loading active traffic campaigns…"
            errorTitle="Couldn't load campaigns"
            [error]="campaignsError() || null"
            (retry)="loadCampaigns()" />
        } @else {
          <div class="table-wrap" role="region" aria-label="Active traffic campaigns" tabindex="0">
            <table class="funnel-table">
              <thead>
                <tr>
                  <th scope="col">Campaign</th>
                  <th scope="col">Source Platform</th>
                  <th scope="col">Destination Target</th>
                  <th scope="col">Tracked Link</th>
                  <th scope="col">Clicks</th>
                  <th scope="col">Conversions</th>
                  <th scope="col">Conversion Rate</th>
                  <th scope="col">Actions</th>
                </tr>
              </thead>
              <tbody>
                @for (camp of campaigns(); track camp.id) {
                  <tr>
                    <td><strong>{{ camp.title }}</strong></td>
                    <td><span class="source-tag">{{ camp.sourcePlatform }}</span></td>
                    <td><a [href]="camp.destinationUrl" target="_blank" rel="noopener noreferrer" class="dest-link" [title]="camp.destinationUrl">{{ camp.destinationUrl }}</a></td>
                    <td>
                      <a [routerLink]="['/t', camp.trackingSlug]" class="slug-link">
                        <code class="slug-code">{{ trackingUrl(camp.trackingSlug) }}</code>
                      </a>
                    </td>
                    <td><strong>{{ camp.totalClicks | number }}</strong></td>
                    <td>{{ camp.conversions | number }}</td>
                    <td>
                      <span class="c-rate">{{ camp.conversionRatePercentage }}%</span>
                    </td>
                    <td>
                      <div class="row-btns">
                        <button type="button" (click)="copyLink(camp.trackingSlug)" class="btn-copy" [attr.aria-label]="'Copy tracked link for ' + camp.title"><span aria-hidden="true">📋</span> Copy</button>
                        @if (auth.isAuthenticated()) {
                          <button type="button" (click)="recordUserConversion(camp)" class="btn-copy conv" [attr.aria-label]="'+1 conversion for ' + camp.title" [disabled]="busyCampaignId() === camp.id">+1 Conv</button>
                          <button type="button" (click)="deleteUserCampaign(camp)" class="btn-copy del" [attr.aria-label]="'Delete ' + camp.title" [disabled]="busyCampaignId() === camp.id">Delete</button>
                        }
                      </div>
                    </td>
                  </tr>
                } @empty {
                  <tr>
                    <td colspan="8" class="empty-row">
                      <span class="empty-row-icon" aria-hidden="true">🎯</span>
                      <strong>No traffic funnel campaigns yet.</strong>
                      @if (auth.isAuthenticated()) {
                        <span>Create your first tracked link with the form above.</span>
                      }
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      </section>

      <!-- Video Description Template Generator -->
      <section class="description-template-card">
        <h3><span aria-hidden="true">📝</span> Pre-formatted YouTube Video Description Template</h3>
        <p class="section-sub">Dynamically built from your active ecosystem URLs & funnel links:</p>
        <div class="template-box" role="region" aria-label="Video description template" tabindex="0">
          <pre>{{ videoDescriptionSnippet() }}</pre>
        </div>
        <div class="snippet-actions">
          <button type="button" (click)="copySnippet()" class="btn-snippet" [class.copied]="snippetCopyState() === 'copied'">
            @if (snippetCopyState() === 'copied') { <span aria-hidden="true">✓</span> Copied! } @else { <span aria-hidden="true">📋</span> Copy Description Snippet }
          </button>
          <span class="snippet-feedback" role="status" aria-live="polite" [class.error]="snippetCopyState() === 'failed'">
            @if (snippetCopyState() === 'copied') { Description template copied to clipboard. }
            @if (snippetCopyState() === 'failed') { Copy blocked by the browser — select the text above and copy it manually. }
          </span>
        </div>
      </section>
    </div>
  `,
  styles: [`
    .funnel-page {
      max-width: 1300px;
      margin: 0 auto;
      padding: 1.5rem 1rem 3rem;
      display: flex;
      flex-direction: column;
      gap: 1.75rem;
    }
    .header-box-row { display: flex; justify-content: space-between; align-items: flex-start; gap: 1rem; flex-wrap: wrap; }
    .btn-studio-auto {
      background: #0f172a;
      color: #ffffff;
      padding: 0.55rem 1rem;
      border-radius: 8px;
      font-weight: 700;
      font-size: 0.85rem;
      text-decoration: none;
      white-space: nowrap;
    }
    .btn-studio-auto:hover { background: #1e293b; }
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
      max-width: 850px;
      line-height: 1.5;
    }

    .preset-section h3, .campaigns-section h3 {
      margin: 0 0 0.3rem;
      font-size: 1.2rem;
      color: #0f172a;
    }
    .section-sub {
      margin: 0 0 1rem;
      color: #64748b;
      font-size: 0.9rem;
    }
    .preset-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(320px, 1fr));
      gap: 1rem;
    }
    .preset-card {
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 12px;
      padding: 1rem 1.25rem;
      display: flex;
      align-items: center;
      gap: 1rem;
    }
    .preset-icon { font-size: 1.75rem; }
    .preset-details {
      display: flex;
      flex-direction: column;
      flex: 1;
    }
    .preset-details strong { font-size: 0.95rem; color: #1e293b; }
    .preset-details span { font-size: 0.8rem; color: #64748b; }
    .btn-preset {
      background: #eff6ff;
      color: #2563eb;
      border: 1px solid #bfdbfe;
      padding: 0.4rem 0.8rem;
      border-radius: 6px;
      font-weight: 600;
      font-size: 0.85rem;
      cursor: pointer;
    }
    .btn-preset:hover { background: #dbeafe; }

    .create-card {
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 12px;
      padding: 1.25rem;
    }
    .create-card h3 { margin: 0 0 0.8rem; font-size: 1.1rem; color: #1e293b; }
    .form-row {
      display: flex;
      gap: 0.75rem;
      flex-wrap: wrap;
    }
    .f-input {
      flex: 1;
      min-width: 200px;
      padding: 0.6rem 0.8rem;
      border: 1px solid #cbd5e1;
      border-radius: 6px;
      font-size: 0.9rem;
    }
    .btn-create {
      background: #059669;
      color: white;
      border: none;
      padding: 0.6rem 1.2rem;
      border-radius: 6px;
      font-weight: 600;
      cursor: pointer;
    }
    .btn-create:hover { background: #047857; }

    .funnel-table td.empty-row {
      text-align: center;
      color: #64748b;
      padding: 2rem 1rem;
    }
    .empty-row strong, .empty-row span { display: block; }
    .empty-row strong { color: #0f172a; margin-bottom: 0.2rem; }
    .empty-row-icon { font-size: 1.75rem; margin-bottom: 0.35rem; }
    .table-wrap {
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 12px;
      overflow-x: auto;
    }
    .funnel-table {
      width: 100%;
      border-collapse: collapse;
      text-align: left;
      font-size: 0.9rem;
    }
    .funnel-table th {
      background: #f8fafc;
      color: #475569;
      font-weight: 600;
      padding: 0.85rem 1rem;
      border-bottom: 1px solid #e2e8f0;
    }
    .funnel-table td {
      padding: 0.85rem 1rem;
      border-bottom: 1px solid #f1f5f9;
      color: #334155;
    }
    .source-tag {
      background: #f1f5f9;
      color: #475569;
      padding: 0.2rem 0.5rem;
      border-radius: 4px;
      font-size: 0.8rem;
    }
    .dest-link {
      color: #2563eb;
      text-decoration: none;
      font-weight: 500;
    }
    .slug-code {
      background: #f1f5f9;
      padding: 0.2rem 0.4rem;
      border-radius: 4px;
      color: #0f172a;
      font-size: 0.8rem;
    }
    .c-rate {
      color: #059669;
      font-weight: 700;
    }
    .btn-copy {
      background: #f8fafc;
      border: 1px solid #cbd5e1;
      padding: 0.3rem 0.6rem;
      border-radius: 6px;
      font-size: 0.8rem;
      cursor: pointer;
    }
    .btn-copy:hover { background: #e2e8f0; }

    .description-template-card {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 12px;
      padding: 1.25rem;
    }
    .template-box {
      background: #1e293b;
      color: #e2e8f0;
      padding: 1rem;
      border-radius: 8px;
      overflow-x: auto;
      margin-bottom: 0.85rem;
    }
    .template-box pre {
      margin: 0;
      font-family: Consolas, monospace;
      font-size: 0.88rem;
      line-height: 1.5;
    }
    .btn-snippet {
      background: #2563eb;
      color: white;
      border: none;
      padding: 0.55rem 1.1rem;
      border-radius: 6px;
      font-weight: 600;
      cursor: pointer;
    }
    .btn-snippet:hover { background: #1d4ed8; }
    .btn-snippet { min-height: 40px; transition: background-color 0.15s ease; }
    .btn-snippet.copied { background: var(--success); }
    .snippet-actions { display: flex; align-items: center; gap: 0.75rem; flex-wrap: wrap; }
    .snippet-feedback { font-size: 0.84rem; font-weight: 600; color: #065f46; }
    .snippet-feedback.error { color: #b91c1c; }
    .template-box pre { white-space: pre-wrap; overflow-wrap: anywhere; }
    .status-toast {
      margin-top: 0.75rem;
      background: #ecfdf5;
      color: #065f46;
      border: 1px solid #a7f3d0;
      padding: 0.5rem 0.85rem;
      border-radius: 6px;
      font-size: 0.85rem;
      font-weight: 600;
    }
    .btn-preset-link {
      background: #e2e8f0;
      color: #1e293b;
      text-decoration: none;
      padding: 0.4rem 0.75rem;
      border-radius: 6px;
      font-size: 0.8rem;
      font-weight: 600;
      white-space: nowrap;
    }
    .lock-row { display: flex; justify-content: space-between; align-items: center; gap: 1rem; flex-wrap: wrap; font-size: 0.9rem; color: #475569; }
    .campaigns-head { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 0.5rem; margin-bottom: 0.75rem; }
    .campaigns-head h3 { margin: 0; }
    .manage-link { color: #2563eb; text-decoration: none; font-weight: 600; font-size: 0.88rem; }
    .slug-link { text-decoration: none; }
    .row-btns { display: flex; gap: 0.35rem; flex-wrap: wrap; }
    .btn-copy.conv { background: #ecfdf5; color: #065f46; border-color: #a7f3d0; }
    .btn-copy.del { background: #fef2f2; color: #b91c1c; border-color: #fecaca; }
  `]
})
export class TrafficFunnelComponent implements OnInit {
  private analytics = inject(AnalyticsService);
  private ecosystem = inject(EcosystemConfigService);
  readonly auth = inject(AuthService);
  readonly locale = inject(LocaleService);

  readonly campaigns = signal<FunnelCampaign[]>([]);
  readonly siteConfig = signal<SiteConfig | null>(null);
  readonly promoSites = this.ecosystem.promoSiblingSites;
  readonly studioPortalUrl = this.ecosystem.studioPortalUrl;
  readonly loadingCampaigns = signal(true);
  readonly campaignsError = signal('');
  readonly snippetCopyState = signal<'idle' | 'copied' | 'failed'>('idle');
  readonly creating = signal(false);
  readonly creatingPresetSlug = signal<string | null>(null);
  readonly busyCampaignId = signal<string | null>(null);
  readonly campaignTitle = signal('');
  readonly campaignSource = signal('YouTube Description');
  readonly campaignDestination = signal('');
  readonly statusMessage = signal<string | null>(null);

  readonly ecosystemTitle = computed(() => {
    if (this.auth.isAdmin()) {
      const creator = this.ecosystem.creatorName();
      return creator ? `${creator} Ecosystem Funnels` : 'Connected Ecosystem Funnels';
    }
    return 'Quick Funnel Destinations';
  });

  readonly videoDescriptionSnippet = computed(() => {
    const cfg = this.siteConfig();
    const header = cfg?.youtubeSnippetHeader || 'Explore Connected Apps & Resources:';
    const footer = cfg?.youtubeSnippetFooter || 'Subscribe for regular updates & new releases!';
    const channelHashtags = this.auth.isAdmin()
      ? (this.ecosystem.primaryYouTubeChannel()?.hashtags?.map(h => `#${h.replace(/^#+/, '')}`).join(' ') || '')
      : '';
    const tags = cfg?.hashtags || channelHashtags;
    const lines = this.promoSites().map(site => {
      const camp = this.findCampaignByDestination(site.url);
      const targetUrl = camp ? this.trackingUrl(camp.trackingSlug) : site.url;
      return `${site.icon || '🔗'} ${site.name}: ${targetUrl}`;
    });
    return `${header}\n${lines.join('\n')}\n\n${footer}${tags ? '\n' + tags : ''}`;
  });

  ngOnInit(): void {
    this.loadCampaigns();
    this.analytics.getSiteConfig().subscribe(cfg => {
      this.siteConfig.set(cfg);
      if (cfg?.defaultDestinationBaseUrl) {
        this.campaignDestination.set(cfg.defaultDestinationBaseUrl);
      } else if (this.promoSites().length > 0) {
        this.campaignDestination.set(this.promoSites()[0].url);
      }
    });
  }

  loadCampaigns(): void {
    this.loadingCampaigns.set(true);
    this.campaignsError.set('');
    this.analytics.getCampaigns()
      .pipe(finalize(() => this.loadingCampaigns.set(false)))
      .subscribe({
        next: c => this.campaigns.set(c),
        error: () => this.campaignsError.set('The campaign list could not be loaded. Check your connection and try again.')
      });
  }

  findCampaignByDestination(url: string): FunnelCampaign | undefined {
    const clean = url.replace(/\/+$/, '').toLowerCase();
    return this.campaigns().find(c => c.destinationUrl.replace(/\/+$/, '').toLowerCase() === clean);
  }

  trackingUrl(slug: string): string {
    const origin = typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://social.keshavsingh.in';
    return `${origin}/t/${slug}`;
  }

  submitCampaign(): void {
    const title = this.campaignTitle().trim();
    const destinationUrl = this.campaignDestination().trim();
    const sourcePlatform = this.campaignSource().trim() || 'YouTube Description';
    if (!title || !destinationUrl || this.creating()) return;
    this.creating.set(true);

    const payload: FunnelCampaign = {
      title,
      sourcePlatform,
      destinationUrl,
      trackingSlug: 'c-' + Math.random().toString(36).substring(2, 7),
      totalClicks: 0,
      conversions: 0,
      conversionRatePercentage: 0,
      isActive: true
    };

    this.analytics.createCampaign(payload)
      .pipe(finalize(() => this.creating.set(false)))
      .subscribe({
      next: (camp) => {
        this.campaigns.update(list => [camp, ...list]);
        this.campaignTitle.set('');
        this.campaignSource.set('YouTube Description');
        this.campaignDestination.set(this.siteConfig()?.defaultDestinationBaseUrl || this.promoSites()[0]?.url || '');
        this.showStatus(`Created funnel campaign "${camp.title}"`);
      },
      error: (err) => {
        this.showStatus(err?.status === 403 || err?.status === 401
          ? 'Admin sign-in is required to create funnels.'
          : 'Failed to create campaign on server.');
      }
    });
  }

  createEcosystemCampaign(title: string, destination: string, slug: string): void {
    const existing = this.campaigns().find(c => c.trackingSlug === slug);
    if (!existing) {
      if (this.creatingPresetSlug()) return;
      this.creatingPresetSlug.set(slug);
      this.analytics.createCampaign({
        title,
        sourcePlatform: 'YouTube / Instagram',
        destinationUrl: destination,
        trackingSlug: slug,
        totalClicks: 0,
        conversions: 0,
        conversionRatePercentage: 0,
        isActive: true
      }).pipe(finalize(() => this.creatingPresetSlug.set(null))).subscribe({
        next: (c) => {
          this.campaigns.update(list => [c, ...list]);
          this.copyLink(c.trackingSlug);
        },
        error: () => this.showStatus('Admin role required to register new funnel links.')
      });
    } else {
      this.copyLink(existing.trackingSlug);
    }
  }

  copyLink(slug: string): void {
    const url = this.trackingUrl(slug);
    navigator.clipboard?.writeText(url);
    this.showStatus(`Copied tracked link: ${url}`);
  }

  recordUserConversion(camp: FunnelCampaign): void {
    if (!camp.id || this.busyCampaignId()) return;
    this.busyCampaignId.set(camp.id);
    this.analytics.recordUserConversion(camp.id)
      .pipe(finalize(() => this.busyCampaignId.set(null)))
      .subscribe({
        next: (updated) => {
          this.campaigns.update(list => list.map(c => c.id === updated.id ? updated : c));
          this.showStatus(`Recorded conversion for "${camp.title}"`);
        }
      });
  }

  deleteUserCampaign(camp: FunnelCampaign): void {
    if (!camp.id || this.busyCampaignId()) return;
    this.busyCampaignId.set(camp.id);
    this.analytics.deleteUserCampaign(camp.id)
      .pipe(finalize(() => this.busyCampaignId.set(null)))
      .subscribe({
        next: () => {
          this.campaigns.update(list => list.filter(c => c.id !== camp.id));
          this.showStatus(`Removed funnel "${camp.title}"`);
        }
      });
  }

  copySnippet(): void {
    const clipboard = typeof navigator !== 'undefined' ? navigator.clipboard : undefined;
    const settle = (state: 'copied' | 'failed') => {
      this.snippetCopyState.set(state);
      setTimeout(() => {
        if (this.snippetCopyState() === state) this.snippetCopyState.set('idle');
      }, 3000);
    };
    if (!clipboard?.writeText) {
      settle('failed');
      return;
    }
    clipboard.writeText(this.videoDescriptionSnippet()).then(() => settle('copied'), () => settle('failed'));
  }

  private showStatus(msg: string): void {
    this.statusMessage.set(msg);
    setTimeout(() => {
      if (this.statusMessage() === msg) {
        this.statusMessage.set(null);
      }
    }, 4000);
  }
}
