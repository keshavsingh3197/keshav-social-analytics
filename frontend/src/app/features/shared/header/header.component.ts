import { Component, computed, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { EcosystemConfigService } from '../../../core/services/ecosystem-config.service';
import { LocaleService } from '../../../core/services/locale.service';

@Component({
  selector: 'app-header',
  standalone: true,
  imports: [CommonModule, RouterLink, RouterLinkActive],
  template: `
    <header class="main-header">
      <div class="header-container">
        <a routerLink="/" class="brand-link" [attr.aria-label]="locale.t('social.brand.homeAria')">
          <div class="brand-badge"><span aria-hidden="true">⚡</span> SocialPulse</div>
          <span class="brand-sub">{{ brandSubtitle() }}</span>
        </a>

        <nav class="nav-links" [attr.aria-label]="locale.t('social.nav.primary')">
          <a routerLink="/dashboard" routerLinkActive="active-nav" ariaCurrentWhenActive="page"><span aria-hidden="true">📊</span> {{ locale.t('social.nav.dashboard') }}</a>
          <a routerLink="/earnings" routerLinkActive="active-nav" ariaCurrentWhenActive="page"><span aria-hidden="true">💰</span> {{ locale.t('social.nav.earnings') }}</a>
          <a routerLink="/advisor" routerLinkActive="active-nav" ariaCurrentWhenActive="page"><span aria-hidden="true">🚀</span> {{ locale.t('social.nav.advisor') }}</a>
          <a routerLink="/funnel" routerLinkActive="active-nav" ariaCurrentWhenActive="page"><span aria-hidden="true">🎯</span> {{ locale.t('social.nav.funnel') }}</a>
          @if (auth.isAdmin()) {
            <a routerLink="/admin" routerLinkActive="active-nav" ariaCurrentWhenActive="page" class="admin-nav"><span aria-hidden="true">🛡️</span> {{ locale.t('social.nav.admin') }}</a>
          }
        </nav>

        <div class="header-actions">
          @if (locale.showPicker()) {
            <div class="lang-toggle" role="group" [attr.aria-label]="locale.t('ecosystem.language.label')">
              @for (lang of locale.availableLanguages(); track lang.code) {
                <button
                  type="button"
                  class="lang-btn"
                  [class.active]="locale.language() === lang.code"
                  [attr.aria-pressed]="locale.language() === lang.code"
                  [attr.aria-label]="lang.label"
                  [disabled]="!locale.canSwitch()"
                  (click)="locale.set(lang.code)"
                  [title]="lang.label">
                  {{ lang.shortLabel }}
                </button>
              }
            </div>
          }
          @if (auth.isAuthenticated()) {
            <div class="user-chip">
              <span class="user-avatar" aria-hidden="true">{{ auth.user()?.displayName?.charAt(0) || 'U' }}</span>
              <span class="user-name" [title]="auth.user()?.displayName || ''">{{ auth.user()?.displayName }}</span>
              <span class="user-role">{{ auth.user()?.roles?.[0] || locale.t('social.header.userRole') }}</span>
              <button type="button" (click)="logout()" class="btn-logout" [title]="locale.t('social.header.signOutTitle')">{{ locale.t('social.header.signOut') }}</button>
            </div>
          } @else {
            <button type="button" (click)="login()" class="btn-sso-login">
              <span>{{ locale.t('social.header.signIn') }}</span>
            </button>
          }
        </div>
      </div>
    </header>
  `,
  styles: [`
    .main-header {
      background: #ffffff;
      border-bottom: 1px solid #e2e8f0;
      position: sticky;
      top: 0;
      z-index: 50;
      box-shadow: 0 1px 3px rgba(0,0,0,0.04);
    }
    .header-container {
      max-width: 1300px;
      margin: 0 auto;
      padding: 0.85rem 1rem;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 1.5rem;
    }
    .brand-link {
      text-decoration: none;
      display: flex;
      flex-direction: column;
      gap: 0.1rem;
    }
    .brand-badge {
      font-size: 1.3rem;
      font-weight: 800;
      color: #0f172a;
      letter-spacing: -0.02em;
    }
    .brand-sub {
      font-size: 0.75rem;
      color: #64748b;
      font-weight: 500;
    }
    .lang-toggle {
      display: inline-flex;
      background: #f1f5f9;
      border: 1px solid #cbd5e1;
      border-radius: 999px;
      padding: 2px;
      gap: 2px;
    }
    .lang-btn {
      border: none;
      background: transparent;
      color: #334155;
      font-size: 0.78rem;
      font-weight: 700;
      padding: 0.25rem 0.55rem;
      min-height: 28px;
      min-width: 32px;
      border-radius: 999px;
      cursor: pointer;
    }
    .lang-btn:hover:not(.active):not(:disabled) {
      background: #e2e8f0;
    }
    .lang-btn.active {
      background: #2563eb;
      color: #ffffff;
    }
    .nav-links {
      display: flex;
      align-items: center;
      gap: 1.25rem;
    }
    .nav-links a {
      text-decoration: none;
      color: #475569;
      font-weight: 600;
      font-size: 0.95rem;
      padding: 0.45rem 0.7rem;
      min-height: 40px;
      display: inline-flex;
      align-items: center;
      gap: 0.35rem;
      white-space: nowrap;
      border-radius: 8px;
      transition: color 0.2s ease, background-color 0.2s ease, border-color 0.2s ease;
    }
    .nav-links a:hover {
      color: #2563eb;
      background: #eff6ff;
    }
    .nav-links a.active-nav {
      color: #2563eb;
      background: #dbeafe;
    }
    .nav-links a.admin-nav {
      border: 1px solid #cbd5e1;
      background: #f8fafc;
      color: #0f172a;
    }
    .nav-links a.admin-nav.active-nav {
      background: #0f172a;
      color: #ffffff;
      border-color: #0f172a;
    }
    .header-actions {
      display: flex;
      align-items: center;
      gap: 1rem;
    }
    .user-chip {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      background: #f1f5f9;
      padding: 0.35rem 0.75rem;
      border-radius: 9999px;
      border: 1px solid #e2e8f0;
    }
    .user-avatar {
      width: 26px;
      height: 26px;
      border-radius: 50%;
      background: #2563eb;
      color: #ffffff;
      font-size: 0.8rem;
      font-weight: 700;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .user-name {
      font-size: 0.85rem;
      font-weight: 600;
      color: #1e293b;
      max-width: 14ch;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .user-role {
      font-size: 0.7rem;
      background: #e2e8f0;
      color: #475569;
      padding: 0.15rem 0.4rem;
      border-radius: 4px;
      font-weight: 600;
    }
    .btn-logout {
      background: transparent;
      border: none;
      color: #dc2626;
      font-size: 0.78rem;
      font-weight: 600;
      cursor: pointer;
      padding: 0.3rem 0.5rem;
      min-height: 32px;
      border-radius: 6px;
    }
    .btn-logout:hover {
      background: #fee2e2;
    }
    .btn-sso-login {
      background: #2563eb;
      color: white;
      border: none;
      padding: 0.55rem 1.1rem;
      border-radius: 8px;
      font-weight: 600;
      font-size: 0.9rem;
      cursor: pointer;
      transition: background 0.2s;
    }
    .btn-sso-login:hover {
      background: #1d4ed8;
    }
    @media (max-width: 860px) {
      .header-container { flex-wrap: wrap; gap: 0.75rem; }
      .nav-links {
        order: 3;
        width: 100%;
        gap: 0.35rem;
        overflow-x: auto;
        padding-bottom: 0.25rem;
        scrollbar-width: thin;
        -webkit-overflow-scrolling: touch;
      }
    }
    @media (max-width: 520px) {
      .header-container { padding: 0.65rem 0.75rem; }
      .brand-badge { font-size: 1.15rem; }
      .brand-sub { display: none; }
      .user-name, .user-role { display: none; }
      .user-chip { padding: 0.25rem 0.4rem 0.25rem 0.3rem; }
    }
  `]
})
export class HeaderComponent {
  readonly auth = inject(AuthService);
  private ecosystem = inject(EcosystemConfigService);
  readonly locale = inject(LocaleService);

  readonly brandSubtitle = computed(() => {
    const creator = this.ecosystem.creatorName();
    return creator ? this.locale.t('social.brand.creatorAnalytics', { creator }) : this.locale.t('social.brand.sub');
  });

  login(): void {
    this.auth.loginRedirect();
  }

  logout(): void {
    this.auth.logout().subscribe({ next: () => location.reload() });
  }
}
