import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { I18nService } from '../../core/services/i18n.service';
import { UserRole } from '../../core/models/gymrpg.models';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="min-h-dvh flex items-center justify-center px-4 py-8 grid-texture relative overflow-hidden">
      <div class="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-[28rem] h-[28rem] rounded-full bg-volt/10 blur-[110px]"></div>
      <div class="pointer-events-none absolute -bottom-24 right-0 w-[20rem] h-[20rem] rounded-full bg-ember/10 blur-[90px]"></div>

      <div class="w-full max-w-md card overflow-hidden shadow-2xl animate-[rise_0.45s_ease_both]">
        <div class="h-1.5 w-full hazard"></div>

        <div class="p-6 relative">
          <!-- Language Switcher Top-Right -->
          <div class="absolute top-4 right-4 inline-flex p-0.5 rounded-lg bg-iron-950 border border-iron-700">
            <button
              type="button"
              (click)="i18n.setLang('ro')"
              class="px-2 py-1 rounded-md font-display font-bold text-[11px] uppercase tracking-wider transition"
              [class]="i18n.lang() === 'ro' ? 'bg-volt text-iron-950' : 'text-iron-400 hover:text-white'">
              RO
            </button>
            <button
              type="button"
              (click)="i18n.setLang('en')"
              class="px-2 py-1 rounded-md font-display font-bold text-[11px] uppercase tracking-wider transition"
              [class]="i18n.lang() === 'en' ? 'bg-volt text-iron-950' : 'text-iron-400 hover:text-white'">
              EN
            </button>
          </div>

          <!-- Brand Header -->
          <div class="text-center mb-6 pt-2">
            <div class="inline-flex items-center justify-center w-16 h-16 hex bg-volt text-iron-950 mb-3 shadow-[0_0_28px_rgba(200,255,61,0.4)]">
              <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round">
                <path d="M6.5 6.5h11M6.5 17.5h11M3.5 9.5v5M20.5 9.5v5M7 7v10M17 7v10" />
              </svg>
            </div>
            <h1 class="display text-4xl text-white">GYM<span class="text-volt">RPG</span></h1>
            <p class="eyebrow mt-1.5">{{ i18n.t('login.subtitle') }}</p>
          </div>

          <!-- Mode Toggle -->
          <div class="segment grid-cols-2 mb-5">
            <button type="button" (click)="isRegister.set(false); errorMsg.set('')" [class.on]="!isRegister()">
              {{ i18n.t('login.tabLogin') }}
            </button>
            <button type="button" (click)="isRegister.set(true); errorMsg.set('')" [class.on]="isRegister()">
              {{ i18n.t('login.tabRegister') }}
            </button>
          </div>

          @if (errorMsg()) {
            <div class="mb-4 p-3 rounded-xl bg-blood/15 border border-blood/40 text-xs text-rose-200 font-medium">
              {{ errorMsg() }}
            </div>
          }

          <form (ngSubmit)="submit()" class="space-y-3.5">
            @if (isRegister()) {
              <div>
                <label class="field-label">{{ i18n.t('login.fullName') }}</label>
                <input [(ngModel)]="fullName" name="fullName" required [placeholder]="i18n.t('login.fullNamePlaceholder')" class="field" />
              </div>
              <div>
                <label class="field-label">{{ i18n.t('login.username') }}</label>
                <input [(ngModel)]="username" name="username" required [placeholder]="i18n.t('login.usernamePlaceholder')" class="field" />
              </div>
              <div>
                <label class="field-label">{{ i18n.t('login.email') }}</label>
                <input [(ngModel)]="email" name="email" type="email" required placeholder="email@gymrpg.ro" class="field" />
              </div>
              <div>
                <label class="field-label">{{ i18n.t('login.role') }}</label>
                <select [(ngModel)]="role" name="role" class="field">
                  <option value="Athlete">{{ i18n.t('login.roleAthlete') }}</option>
                  <option value="Trainer">{{ i18n.t('login.roleTrainer') }}</option>
                </select>
              </div>
            } @else {
              <div>
                <label class="field-label">{{ i18n.t('login.emailOrUser') }}</label>
                <input [(ngModel)]="emailOrUsername" name="emailOrUsername" required placeholder="darius.privat@gymrpg.ro" class="field" />
              </div>
            }

            <div>
              <label class="field-label">{{ i18n.t('login.password') }}</label>
              <input [(ngModel)]="password" name="password" type="password" required placeholder="••••••••" class="field" />
            </div>

            <button
              type="submit"
              [disabled]="loading()"
              class="btn btn-volt btn-shine w-full py-3.5 text-base tracking-wider mt-1">
              {{ loading() ? i18n.t('login.submitting') : isRegister() ? i18n.t('login.ctaRegister') : i18n.t('login.ctaLogin') }}
            </button>
          </form>

          @if (!isRegister()) {
            <div class="mt-6 pt-5 border-t border-iron-800">
              <div class="flex items-center justify-between mb-2.5">
                <span class="eyebrow">{{ i18n.t('login.quickDemo') }}</span>
                <span class="chip chip-iron">{{ i18n.t('login.demoPass') }}</span>
              </div>

              <div class="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  [disabled]="loading()"
                  (click)="quickLogin('darius.privat@gymrpg.ro')"
                  class="card-inset p-2.5 text-left hover:border-volt/60 transition group disabled:opacity-50">
                  <div class="flex items-center justify-between">
                    <span class="font-display font-bold uppercase text-xs text-volt">{{ i18n.t('login.demoS1') }}</span>
                    <span class="text-iron-500 group-hover:text-volt text-xs">→</span>
                  </div>
                  <div class="text-[11px] text-iron-400 truncate mt-0.5">darius.munteanu</div>
                </button>

                <button
                  type="button"
                  [disabled]="loading()"
                  (click)="quickLogin('bogdan.antrenor@gymrpg.ro')"
                  class="card-inset p-2.5 text-left hover:border-ice/60 transition group disabled:opacity-50">
                  <div class="flex items-center justify-between">
                    <span class="font-display font-bold uppercase text-xs text-ice">{{ i18n.t('login.demoS2') }}</span>
                    <span class="text-iron-500 group-hover:text-ice text-xs">→</span>
                  </div>
                  <div class="text-[11px] text-iron-400 truncate mt-0.5">coach.bogdan</div>
                </button>

                <button
                  type="button"
                  [disabled]="loading()"
                  (click)="quickLogin('mara.public@gymrpg.ro')"
                  class="card-inset p-2.5 text-left hover:border-gold/60 transition group disabled:opacity-50">
                  <div class="flex items-center justify-between">
                    <span class="font-display font-bold uppercase text-xs text-gold">{{ i18n.t('login.demoS3') }}</span>
                    <span class="text-iron-500 group-hover:text-gold text-xs">→</span>
                  </div>
                  <div class="text-[11px] text-iron-400 truncate mt-0.5">mara.arena</div>
                </button>

                <button
                  type="button"
                  [disabled]="loading()"
                  (click)="quickLogin('admin.sorin@gymrpg.ro')"
                  class="card-inset p-2.5 text-left hover:border-ember/60 transition group disabled:opacity-50">
                  <div class="flex items-center justify-between">
                    <span class="font-display font-bold uppercase text-xs text-ember">{{ i18n.t('login.demoS4') }}</span>
                    <span class="text-iron-500 group-hover:text-ember text-xs">→</span>
                  </div>
                  <div class="text-[11px] text-iron-400 truncate mt-0.5">admin.sorin</div>
                </button>
              </div>

              <button
                type="button"
                [disabled]="loading()"
                (click)="quickLogin('ioana.antrenor@gymrpg.ro')"
                class="mt-2 w-full py-2 px-3 rounded-xl bg-iron-950 border border-iron-800 hover:border-blood/50 text-[11px] text-iron-400 hover:text-iron-200 transition disabled:opacity-50">
                {{ i18n.t('login.demo403') }}
              </button>
            </div>
          }
        </div>
      </div>
    </div>
  `,
})
export class LoginComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  readonly i18n = inject(I18nService);

  readonly isRegister = signal(false);
  readonly loading = signal(false);
  readonly errorMsg = signal('');

  emailOrUsername = 'darius.privat@gymrpg.ro';
  password = 'Demo123!';
  fullName = '';
  username = '';
  email = '';
  role: UserRole = 'Athlete';

  quickLogin(accountEmail: string): void {
    if (this.loading()) return;
    this.emailOrUsername = accountEmail;
    this.password = 'Demo123!';
    this.submit();
  }

  submit(): void {
    if (this.loading()) return;
    this.errorMsg.set('');

    if (this.isRegister()) {
      if (!this.fullName.trim() || !this.username.trim() || !this.email.trim() || !this.password) {
        this.errorMsg.set(this.i18n.t('login.missingFields'));
        return;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(this.email.trim())) {
        this.errorMsg.set(this.i18n.t('login.invalidEmail'));
        return;
      }
      if (this.password.length < 6) {
        this.errorMsg.set(this.i18n.t('login.shortPassword'));
        return;
      }
    } else if (!this.emailOrUsername.trim() || !this.password) {
      this.errorMsg.set(this.i18n.t('login.missingFields'));
      return;
    }

    this.loading.set(true);

    const obs = this.isRegister()
      ? this.auth.register({
          username: this.username.trim(),
          email: this.email.trim(),
          fullName: this.fullName.trim(),
          password: this.password,
          role: this.role,
        })
      : this.auth.login(this.emailOrUsername.trim(), this.password);

    obs.subscribe({
      next: (res) => {
        this.loading.set(false);
        this.router.navigate([this.auth.getDefaultRouteForRole(res.user.role)]);
      },
      error: (err) => {
        this.loading.set(false);
        this.errorMsg.set(err?.error?.detail ?? this.i18n.t('login.errorFallback'));
      },
    });
  }
}
