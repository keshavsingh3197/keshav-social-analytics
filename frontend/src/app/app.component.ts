import { Component, OnInit, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { EcosystemBarComponent } from './features/shared/ecosystem-bar/ecosystem-bar.component';
import { HeaderComponent } from './features/shared/header/header.component';
import { AdSlotComponent } from './features/shared/ad-slot/ad-slot.component';
import { GlobalLoaderComponent } from './features/shared/loading/global-loader.component';
import { AnalyticsService } from './core/services/analytics.service';
import { AuthService } from './core/services/auth.service';
import { LocaleService } from './core/services/locale.service';
import { EcosystemConfigService } from './core/services/ecosystem-config.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, EcosystemBarComponent, HeaderComponent, AdSlotComponent, GlobalLoaderComponent],
  template: `
    <a class="skip-link" href="#main-content" (click)="skipToMain($event)">{{ locale.t('social.app.skipToMain') }}</a>
    <app-global-loader />
    <app-ecosystem-bar />
    <app-header />
    <main id="main-content" class="main-content" tabindex="-1">
      <router-outlet />
    </main>
    <div class="footer-ad-strip">
      <app-ad-slot placement="footer" />
    </div>
    <footer class="app-footer">
      <div class="footer-container">
        <div class="footer-col">
          <strong>{{ siteBrand() }}</strong>
          <p>{{ locale.t('social.app.footerTagline') }}</p>
        </div>
        <nav class="footer-links" [attr.aria-label]="locale.t('social.app.ecosystemSites')">
          @for (site of footerSites(); track site.key) {
            <a [href]="site.url" target="_blank" rel="noopener noreferrer"><span aria-hidden="true">{{ site.icon || '🌐' }}</span> {{ site.name }}<span class="sr-only"> {{ locale.t('social.common.opensNewTab') }}</span></a>
          }
        </nav>
      </div>
      <div class="footer-bottom">
        {{ copyrightNotice() }}
      </div>
    </footer>
  `,
  styles: [`
    :host {
      display: flex;
      flex-direction: column;
      min-height: 100vh;
    }
    .main-content {
      flex: 1;
    }
    .main-content:focus {
      outline: none;
    }
    .app-footer {
      background: #0f172a;
      color: #94a3b8;
      border-top: 1px solid #1e293b;
      padding: 2.5rem 1rem 1.5rem;
      margin-top: auto;
    }
    .footer-container {
      max-width: 1300px;
      margin: 0 auto;
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 1.5rem;
      padding-bottom: 1.5rem;
      border-bottom: 1px solid #1e293b;
    }
    .footer-col strong {
      color: #f8fafc;
      font-size: 1rem;
      display: block;
      margin-bottom: 0.25rem;
    }
    .footer-col p {
      margin: 0;
      font-size: 0.85rem;
    }
    .footer-links {
      display: flex;
      gap: 1.25rem;
      flex-wrap: wrap;
    }
    .footer-links a {
      color: #cbd5e1;
      text-decoration: none;
      font-size: 0.85rem;
      transition: color 0.15s;
    }
    .footer-links a {
      display: inline-flex;
      align-items: center;
      gap: 0.3rem;
      min-height: 32px;
    }
    .footer-links a:hover,
    .footer-links a:focus-visible {
      color: #38bdf8;
    }
    .footer-links a:focus-visible {
      outline-color: #38bdf8;
    }
    @media (max-width: 640px) {
      .footer-container {
        flex-direction: column;
        align-items: flex-start;
      }
      .footer-links {
        gap: 0.5rem 1rem;
      }
    }
    .footer-bottom {
      max-width: 1300px;
      margin: 1.25rem auto 0;
      font-size: 0.8rem;
      color: #94a3b8;
      text-align: center;
    }
  `]
})
export class AppComponent implements OnInit {
  private auth = inject(AuthService);
  private analytics = inject(AnalyticsService);
  private ecosystem = inject(EcosystemConfigService);
  readonly locale = inject(LocaleService);

  readonly footerSites = this.ecosystem.footerSites;
  readonly copyrightNotice = this.ecosystem.copyrightNotice;
  readonly siteBrand = () => this.analytics.siteConfig()?.brandName || 'SocialPulse Analytics';

  /** Move focus into <main> so keyboard and screen-reader users land on the page content. */
  skipToMain(event: Event): void {
    event.preventDefault();
    const main = document.getElementById('main-content');
    main?.focus();
    main?.scrollIntoView();
  }

  ngOnInit(): void {
    this.ecosystem.load();
    this.auth.ensureInitialized().subscribe();
    this.analytics.getSiteConfig().subscribe();
  }
}
