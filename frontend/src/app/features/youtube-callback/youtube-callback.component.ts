import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AnalyticsService } from '../../core/services/analytics.service';
import { AuthService } from '../../core/services/auth.service';
import { LocaleService } from '../../core/services/locale.service';

@Component({
  selector: 'app-youtube-callback',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <div class="callback-wrap">
      <div class="callback-card" role="status" aria-live="polite" [attr.aria-busy]="status() === 'working'">
        @if (status() === 'working') {
          <div class="spinner" aria-hidden="true"></div>
          <h2>{{ locale.t('social.callback.working.title') }}</h2>
          <p>{{ locale.t('social.callback.working.body') }}</p>
        } @else if (status() === 'auth-required') {
          <div class="icon" aria-hidden="true">🔐</div>
          <h2>{{ locale.t('social.callback.auth.title') }}</h2>
          <p>{{ locale.t('social.callback.auth.body') }}</p>
          <div class="actions">
            <button type="button" class="btn-primary" (click)="auth.loginRedirect()">{{ locale.t('social.header.signIn') }}</button>
            <a routerLink="/dashboard" class="btn-secondary">{{ locale.t('social.callback.backToDashboard') }}</a>
          </div>
        } @else if (status() === 'error') {
          <div class="icon" aria-hidden="true">⚠️</div>
          <h2>{{ locale.t('social.callback.failed.title') }}</h2>
          <p class="err-msg" role="alert">{{ locale.t(message(), messageParams()) }}</p>
          <div class="actions">
            <a routerLink="/dashboard" class="btn-primary">{{ locale.t('social.callback.returnToDashboard') }}</a>
          </div>
        } @else {
          <div class="icon" aria-hidden="true">✅</div>
          <h2>{{ locale.t('social.callback.connected', { channel: channelTitle() }) }}</h2>
          <p>{{ locale.t(message()) }}</p>
          <div class="actions">
            <a [routerLink]="returnPath()" class="btn-primary">{{ locale.t('social.callback.openDashboard') }}</a>
          </div>
        }
      </div>
    </div>
  `,
  styles: [`
    .callback-wrap {
      max-width: 540px;
      margin: 4rem auto;
      padding: 0 1.25rem;
    }
    .callback-card {
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 18px;
      padding: 2.25rem 2rem;
      text-align: center;
      box-shadow: 0 10px 30px rgba(15, 23, 42, 0.06);
    }
    .spinner {
      width: 40px;
      height: 40px;
      margin: 0 auto 1rem;
      border: 3px solid #e2e8f0;
      border-top-color: #2563eb;
      border-radius: 50%;
      animation: spin 0.8s linear infinite;
    }
    @keyframes spin { to { transform: rotate(360deg); } }
    .icon { font-size: 2.2rem; margin-bottom: 0.75rem; }
    h2 { margin: 0 0 0.5rem; color: #0f172a; font-size: 1.35rem; }
    p { margin: 0 0 1.4rem; color: #475569; font-size: 0.92rem; line-height: 1.5; }
    .err-msg { color: #b91c1c; font-weight: 500; }
    .actions { display: flex; gap: 0.75rem; justify-content: center; flex-wrap: wrap; }
    .btn-primary, .btn-secondary {
      padding: 0.65rem 1.25rem;
      border-radius: 10px;
      font-weight: 700;
      font-size: 0.88rem;
      text-decoration: none;
      border: none;
      cursor: pointer;
    }
    .btn-primary { background: #2563eb; color: #ffffff; }
    .btn-secondary { background: #f1f5f9; color: #334155; }
  `]
})
export class YouTubeCallbackComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly analytics = inject(AnalyticsService);
  readonly auth = inject(AuthService);
  readonly locale = inject(LocaleService);

  readonly status = signal<'working' | 'success' | 'error' | 'auth-required'>('working');
  /** Translation key, or an API message shown as-is. */
  readonly message = signal('');
  readonly messageParams = signal<Record<string, string>>({});
  readonly channelTitle = signal('');
  readonly returnPath = signal('/dashboard');

  ngOnInit(): void {
    const params = this.route.snapshot.queryParamMap;
    const error = params.get('error');
    const code = params.get('code');
    const state = params.get('state');

    if (error) {
      this.status.set('error');
      this.message.set('social.callback.googleError');
      this.messageParams.set({ error });
      return;
    }

    if (!code || !state) {
      this.status.set('error');
      this.message.set('social.callback.missingCode');
      return;
    }

    if (!this.auth.isAuthenticated()) {
      this.status.set('auth-required');
      return;
    }

    this.analytics.completeYouTubeOAuth(code, state).subscribe({
      next: (res) => {
        this.status.set('success');
        this.channelTitle.set(res.connection.channelTitle);
        this.message.set('social.callback.synced');
        const target = res.returnPath && res.returnPath.startsWith('/') ? res.returnPath : '/dashboard';
        this.returnPath.set(target);
        setTimeout(() => void this.router.navigateByUrl(target), 1200);
      },
      error: (err) => {
        this.status.set('error');
        this.message.set(err?.error?.message || 'social.callback.exchangeFailed');
      }
    });
  }
}
