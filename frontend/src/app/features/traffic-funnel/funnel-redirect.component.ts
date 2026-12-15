import { Component, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AnalyticsService } from '../../core/services/analytics.service';
import { LocaleService } from '../../core/services/locale.service';

@Component({
  selector: 'app-funnel-redirect',
  standalone: true,
  imports: [RouterLink],
  template: `
    <div class="redirect-wrap">
      <div class="redirect-card">
        @if (!error()) {
          <div class="icon" aria-hidden="true">🚀</div>
          <h1>{{ locale.t('social.redirect.title') }}</h1>
          <p role="status">{{ locale.t('social.redirect.recording') }} <code>/t/{{ slug() }}</code></p>
          <div class="progress" aria-hidden="true"><span></span></div>
        } @else {
          <div class="icon" aria-hidden="true">⚠️</div>
          <h1>{{ locale.t('social.redirect.notFound') }}</h1>
          <p role="alert">{{ locale.t(error()) }}</p>
          <a routerLink="/funnel" class="back-btn">{{ locale.t('social.redirect.back') }}</a>
        }
      </div>
    </div>
  `,
  styles: [`
    .redirect-wrap { min-height: 60vh; display: flex; align-items: center; justify-content: center; padding: 2rem; }
    .redirect-card { background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius-lg); padding: 2rem; max-width: 440px; width: 100%; text-align: center; box-shadow: 0 4px 12px rgba(0,0,0,0.04); }
    .icon { font-size: 2.25rem; margin-bottom: 0.75rem; }
    h1 { font-size: 1.15rem; color: #0f172a; margin: 0 0 0.4rem; }
    p { font-size: 0.9rem; color: #64748b; margin: 0; overflow-wrap: anywhere; }
    .progress { margin: 1.1rem auto 0; height: 4px; width: 160px; border-radius: 999px; background: #e2e8f0; overflow: hidden; }
    .progress span { display: block; height: 100%; width: 40%; border-radius: inherit; background: var(--primary); animation: redirect-slide 1.1s ease-in-out infinite; }
    @keyframes redirect-slide { 0% { transform: translateX(-100%); } 100% { transform: translateX(250%); } }
    .back-btn { display: inline-block; margin-top: 1.25rem; padding: 0.55rem 1.1rem; background: var(--primary); color: #fff; text-decoration: none; border-radius: 8px; font-weight: 600; font-size: 0.9rem; min-height: 40px; }
    .back-btn:hover { background: var(--primary-hover); }
  `]
})
export class FunnelRedirectComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private analytics = inject(AnalyticsService);
  readonly locale = inject(LocaleService);

  slug = signal('');
  error = signal('');

  ngOnInit(): void {
    const slug = this.route.snapshot.paramMap.get('slug') || '';
    this.slug.set(slug);
    if (!slug) {
      this.error.set('social.redirect.noSlug');
      return;
    }

    this.analytics.trackClick(slug).subscribe({
      next: (res) => {
        if (res?.destination) {
          window.location.href = res.destination;
        } else {
          this.error.set('social.redirect.noDestination');
        }
      },
      error: () => {
        this.error.set('social.redirect.inactive');
      }
    });
  }
}
