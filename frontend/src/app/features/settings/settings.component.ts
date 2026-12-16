import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { I18nService } from '../../core/services/i18n.service';
import { TimerService } from '../../core/services/timer.service';
import {
  AppAccent,
  AppTheme,
  FontScale,
  PageSizeOption,
  UserSettingsService,
  WeightStep,
} from '../../core/services/user-settings.service';
import { ProfileDetailDto, ProfileVisibility } from '../../core/models/gymrpg.models';

@Component({
  selector: 'app-settings',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="space-y-6 pb-6 animate-[rise_0.4s_ease_both]">
      <!-- Header -->
      <section class="card p-5 grid-texture">
        <span class="chip chip-volt">⚙ {{ i18n.t('set.tag') }}</span>
        <h1 class="display text-3xl text-white mt-2">{{ i18n.t('set.title') }}</h1>
        <p class="text-xs text-iron-400 mt-1 leading-relaxed">{{ i18n.t('set.subtitle') }}</p>
      </section>

      @if (toastMsg()) {
        <div class="p-3.5 rounded-2xl bg-volt/15 border border-volt/50 text-volt-300 text-xs flex items-center justify-between gap-2 font-medium">
          <span>✓ {{ toastMsg() }}</span>
          <button type="button" (click)="toastMsg.set('')" class="text-volt font-bold text-base">&times;</button>
        </div>
      }

      @if (errorMsg()) {
        <div class="p-3.5 rounded-2xl bg-blood/15 border border-blood/50 text-rose-200 text-xs flex items-center justify-between gap-2 font-medium">
          <span>🚫 {{ errorMsg() }}</span>
          <button type="button" (click)="errorMsg.set('')" class="text-rose-200 font-bold text-base">&times;</button>
        </div>
      }

      <!-- Sub-tabs (Athletes get Display | Gym | Privacy) -->
      @if (auth.userRole() === 'Athlete') {
        <div class="segment grid-cols-3">
          <button type="button" (click)="activeTab.set('appearance')" [class.on]="activeTab() === 'appearance'">
            🎨 {{ i18n.t('set.tabAppearance') }}
          </button>
          <button type="button" (click)="activeTab.set('gym')" [class.on]="activeTab() === 'gym'">
            🏋️ {{ i18n.t('set.tabGym') }}
          </button>
          <button type="button" (click)="openPrivacyTab()" [class.on]="activeTab() === 'privacy'">
            🔒 {{ i18n.t('set.tabPrivacy') }}
          </button>
        </div>
      }

      <!-- Sub-tab 1: Appearance & Accessibility -->
      @if (activeTab() === 'appearance') {
        <div class="space-y-4 animate-[rise_0.25s_ease_both]">
          <!-- Theme -->
          <section class="card p-5 space-y-3.5">
            <h2 class="eyebrow text-iron-300">{{ i18n.t('set.themeTitle') }}</h2>
            <div class="grid grid-cols-1 gap-2.5">
              @for (opt of themeOptions; track opt.id) {
                <button
                  type="button"
                  (click)="settings.setTheme(opt.id)"
                  class="w-full p-3.5 rounded-2xl border text-left flex items-center justify-between gap-3 transition"
                  [class]="settings.theme() === opt.id
                    ? 'bg-volt/12 border-volt'
                    : 'bg-iron-950/70 border-iron-800 hover:border-iron-600'">
                  <div class="flex items-center gap-3 min-w-0">
                    <span
                      class="w-9 h-9 rounded-xl border shrink-0 flex items-center justify-center text-sm"
                      [style.background]="opt.bg"
                      [style.borderColor]="opt.border"
                      [style.color]="opt.fg">
                      {{ opt.icon }}
                    </span>
                    <div class="min-w-0">
                      <div class="text-sm font-bold text-white">{{ i18n.t(opt.labelKey) }}</div>
                      <div class="text-xs text-iron-400 mt-0.5">{{ i18n.t(opt.descKey) }}</div>
                    </div>
                  </div>
                  @if (settings.theme() === opt.id) {
                    <span class="chip chip-volt shrink-0">✓</span>
                  }
                </button>
              }
            </div>
          </section>

          <!-- Accent Color -->
          <section class="card p-5 space-y-3.5">
            <h2 class="eyebrow text-iron-300">{{ i18n.t('set.accentTitle') }}</h2>
            <div class="grid grid-cols-3 gap-2.5">
              @for (acc of accentOptions; track acc.id) {
                <button
                  type="button"
                  (click)="settings.setAccent(acc.id)"
                  class="p-3 rounded-2xl border flex flex-col items-center gap-2 transition"
                  [class]="settings.accent() === acc.id
                    ? 'bg-volt/12 border-volt text-white'
                    : 'bg-iron-950/70 border-iron-800 text-iron-300 hover:border-iron-600'">
                  <span
                    class="w-6 h-6 rounded-full shadow-sm"
                    [style.background]="acc.swatch"></span>
                  <span class="font-display font-bold uppercase text-xs tracking-wider">
                    {{ i18n.t(acc.labelKey) }}
                  </span>
                </button>
              }
            </div>
          </section>

          <!-- Accessibility: Font Size & Reduced Motion -->
          <section class="card p-5 space-y-4">
            <h2 class="eyebrow text-iron-300">{{ i18n.t('set.fontTitle') }}</h2>
            <div class="segment grid-cols-3">
              @for (fs of fontScaleOptions; track fs.id) {
                <button
                  type="button"
                  (click)="settings.setFontScale(fs.id)"
                  [class.on]="settings.fontScale() === fs.id">
                  {{ i18n.t(fs.labelKey) }}
                </button>
              }
            </div>
            <div class="card-inset p-3.5 text-sm text-iron-200 leading-relaxed">
              {{ i18n.t('set.fontPreview') }}
            </div>

            <div class="pt-2 border-t border-iron-800/80 flex items-center justify-between gap-3">
              <div class="min-w-0">
                <div class="text-sm font-bold text-white">{{ i18n.t('set.reducedMotion') }}</div>
                <div class="text-xs text-iron-400 mt-0.5">{{ i18n.t('set.reducedMotionDesc') }}</div>
              </div>
              <button
                type="button"
                (click)="settings.setReducedMotion(!settings.reducedMotion())"
                class="btn px-3.5 py-2 text-xs shrink-0"
                [class]="settings.reducedMotion() ? 'btn-volt' : 'btn-ghost'">
                {{ settings.reducedMotion() ? i18n.t('set.on') : i18n.t('set.off') }}
              </button>
            </div>
          </section>

          <!-- Language & Pagination Page Size -->
          <section class="card p-5 space-y-4">
            <div class="space-y-2.5">
              <h2 class="eyebrow text-iron-300">{{ i18n.t('set.langTitle') }}</h2>
              <div class="segment grid-cols-2">
                <button type="button" (click)="i18n.setLang('ro')" [class.on]="i18n.lang() === 'ro'">
                  🇷🇴 Română
                </button>
                <button type="button" (click)="i18n.setLang('en')" [class.on]="i18n.lang() === 'en'">
                  🇬🇧 English
                </button>
              </div>
            </div>

            <div class="pt-3 border-t border-iron-800/80 space-y-2.5">
              <div>
                <h2 class="eyebrow text-iron-300">{{ i18n.t('set.pageSizeTitle') }}</h2>
                <p class="text-xs text-iron-400 mt-1">{{ i18n.t('set.pageSizeDesc') }}</p>
              </div>
              <div class="segment grid-cols-3">
                @for (sz of pageSizeOptions; track sz) {
                  <button type="button" (click)="settings.setPageSize(sz)" [class.on]="settings.pageSize() === sz">
                    {{ sz }}
                  </button>
                }
              </div>
            </div>
          </section>

          <button type="button" (click)="resetDefaults()" class="btn btn-ghost w-full py-3 text-xs">
            {{ i18n.t('set.resetDefaults') }}
          </button>
        </div>
      }

      <!-- Sub-tab 2: Gym Preferences -->
      @if (activeTab() === 'gym' && auth.userRole() === 'Athlete') {
        <div class="space-y-4 animate-[rise_0.25s_ease_both]">
          <section class="card p-5 space-y-4">
            <!-- Timer Sound & Vibration -->
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0">
                <div class="text-sm font-bold text-white">{{ i18n.t('set.timerSound') }}</div>
                <div class="text-xs text-iron-400 mt-0.5 leading-relaxed">{{ i18n.t('set.timerSoundDesc') }}</div>
              </div>
              <div class="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  (click)="timer.playCue('test', true)"
                  class="btn btn-ghost px-2.5 py-2 text-[11px]">
                  {{ i18n.t('set.testSound') }}
                </button>
                <button
                  type="button"
                  (click)="settings.setTimerSoundEnabled(!settings.timerSoundEnabled())"
                  class="btn px-3.5 py-2 text-xs"
                  [class]="settings.timerSoundEnabled() ? 'btn-volt' : 'btn-ghost'">
                  {{ settings.timerSoundEnabled() ? i18n.t('set.on') : i18n.t('set.off') }}
                </button>
              </div>
            </div>

            <!-- Auto-Check Set -->
            <div class="pt-4 border-t border-iron-800/80 flex items-start justify-between gap-3">
              <div class="min-w-0">
                <div class="text-sm font-bold text-white">{{ i18n.t('set.autoCheck') }}</div>
                <div class="text-xs text-iron-400 mt-0.5 leading-relaxed">{{ i18n.t('set.autoCheckDesc') }}</div>
              </div>
              <button
                type="button"
                (click)="settings.setAutoCheckOnExecEnd(!settings.autoCheckOnExecEnd())"
                class="btn px-3.5 py-2 text-xs shrink-0"
                [class]="settings.autoCheckOnExecEnd() ? 'btn-volt' : 'btn-ghost'">
                {{ settings.autoCheckOnExecEnd() ? i18n.t('set.on') : i18n.t('set.off') }}
              </button>
            </div>

            <!-- Weight Step -->
            <div class="pt-4 border-t border-iron-800/80 space-y-2.5">
              <div>
                <div class="text-sm font-bold text-white">{{ i18n.t('set.weightStep') }}</div>
                <div class="text-xs text-iron-400 mt-0.5">{{ i18n.t('set.weightStepDesc') }}</div>
              </div>
              <div class="segment grid-cols-3">
                @for (step of weightStepOptions; track step) {
                  <button
                    type="button"
                    (click)="settings.setWeightStepKg(step)"
                    [class.on]="settings.weightStepKg() === step">
                    {{ step }} kg
                  </button>
                }
              </div>
            </div>
          </section>
        </div>
      }

      <!-- Sub-tab 3: Privacy & Trainer Access (Whitelist) -->
      @if (activeTab() === 'privacy' && auth.userRole() === 'Athlete') {
        <div class="space-y-5 animate-[rise_0.25s_ease_both]">
          @if (loadingProfile()) {
            <div class="space-y-3">
              <div class="h-36 skeleton"></div>
              <div class="h-40 skeleton"></div>
            </div>
          } @else if (profile(); as p) {
            <section class="card p-5 space-y-4">
              <div>
                <h2 class="eyebrow text-iron-300">{{ i18n.t('prof.privacyTitle') }}</h2>
                <p class="text-xs text-iron-400 mt-1">{{ i18n.t('set.privacyDesc') }}</p>
              </div>

              <div class="space-y-2.5" role="radiogroup" [attr.aria-label]="i18n.t('prof.privacyTitle')">
                @for (opt of visibilityOptions; track opt.value) {
                  <label
                    class="radio-card"
                    [class.is-selected]="p.user.visibilityMode === opt.value"
                    [class.opacity-60]="mutating()">
                    <input
                      type="radio"
                      name="settingsPrivacyMode"
                      class="sr-only"
                      [value]="opt.value"
                      [checked]="p.user.visibilityMode === opt.value"
                      [disabled]="mutating()"
                      (change)="setVisibility(opt.value)" />
                    <span class="radio-dot" aria-hidden="true"></span>
                    <div class="min-w-0 flex-1">
                      <div class="text-sm font-bold text-white flex items-center gap-2 flex-wrap">
                        <span>{{ i18n.t(opt.labelKey) }}</span>
                      </div>
                      <p class="text-xs text-iron-400 mt-1 leading-relaxed">{{ i18n.t(opt.descKey) }}</p>
                    </div>
                  </label>
                }
              </div>
            </section>

            <section class="card p-5 space-y-3.5">
              <div>
                <h2 class="eyebrow text-iron-300">{{ i18n.t('prof.whitelistTitle') }}</h2>
                <p class="text-xs text-iron-400 mt-1">{{ i18n.t('set.whitelistDesc') }}</p>
              </div>

              @if (p.user.visibilityMode === 'Public') {
                <div class="card-inset p-3.5 text-xs text-iron-300 leading-relaxed">
                  🌐 {{ i18n.t('set.publicWhitelistNote') }}
                </div>
              } @else {
                <div class="space-y-2.5">
                  @for (tr of p.availableTrainers; track tr.id) {
                    <div class="card-inset p-3.5 flex items-center justify-between gap-3">
                      <div class="min-w-0">
                        <div class="text-sm font-bold text-white truncate">{{ tr.fullName }}</div>
                        <div class="text-xs text-iron-400 truncate">{{ tr.email }}</div>
                      </div>
                      @if (tr.isAuthorized) {
                        <button type="button" [disabled]="mutating()" (click)="revokeTrainer(tr.id)" class="btn btn-danger px-3 py-1.5 text-[11px] shrink-0">
                          {{ i18n.t('prof.revoke') }}
                        </button>
                      } @else {
                        <button type="button" [disabled]="mutating()" (click)="grantTrainer(tr.id)" class="btn btn-volt px-3 py-1.5 text-[11px] shrink-0">
                          {{ i18n.t('prof.grant') }}
                        </button>
                      }
                    </div>
                  }
                </div>
              }
            </section>
          } @else {
            <section class="card p-6 text-center space-y-3">
              <p class="text-xs text-iron-300">{{ errorMsg() || i18n.t('common.loadError') }}</p>
              <button type="button" (click)="loadProfile(false)" class="btn btn-volt px-4 py-2 text-xs">
                {{ i18n.t('common.retry') }}
              </button>
            </section>
          }
        </div>
      }
    </div>
  `,
})
export class SettingsComponent implements OnInit {
  private readonly api = inject(ApiService);
  readonly auth = inject(AuthService);
  readonly i18n = inject(I18nService);
  readonly settings = inject(UserSettingsService);
  readonly timer = inject(TimerService);

  readonly activeTab = signal<'appearance' | 'gym' | 'privacy'>('appearance');
  readonly loadingProfile = signal(false);
  readonly mutating = signal(false);
  readonly profile = signal<ProfileDetailDto | null>(null);
  readonly toastMsg = signal('');
  readonly errorMsg = signal('');

  readonly themeOptions: {
    id: AppTheme;
    labelKey: string;
    descKey: string;
    icon: string;
    bg: string;
    border: string;
    fg: string;
  }[] = [
    {
      id: 'dark',
      labelKey: 'set.themeDark',
      descKey: 'set.themeDarkDesc',
      icon: '🌙',
      bg: '#0f1114',
      border: '#262b32',
      fg: '#c8ff3d',
    },
    {
      id: 'high-contrast',
      labelKey: 'set.themeContrast',
      descKey: 'set.themeContrastDesc',
      icon: '◐',
      bg: '#000000',
      border: '#ffffff',
      fg: '#ffffff',
    },
    {
      id: 'light',
      labelKey: 'set.themeLight',
      descKey: 'set.themeLightDesc',
      icon: '☀',
      bg: '#ffffff',
      border: '#cbd5e1',
      fg: '#0f172a',
    },
  ];

  readonly accentOptions: { id: AppAccent; labelKey: string; swatch: string }[] = [
    { id: 'volt', labelKey: 'set.accentVolt', swatch: '#c8ff3d' },
    { id: 'ice', labelKey: 'set.accentIce', swatch: '#3fd8ff' },
    { id: 'ember', labelKey: 'set.accentEmber', swatch: '#ff7a3d' },
  ];

  readonly fontScaleOptions: { id: FontScale; labelKey: string }[] = [
    { id: 'normal', labelKey: 'set.fontNormal' },
    { id: 'large', labelKey: 'set.fontLarge' },
    { id: 'xlarge', labelKey: 'set.fontXLarge' },
  ];

  readonly weightStepOptions: WeightStep[] = [1.25, 2.5, 5];
  readonly pageSizeOptions: PageSizeOption[] = [4, 6, 10];
  readonly visibilityOptions: { value: ProfileVisibility; labelKey: string; descKey: string }[] = [
    { value: 'Private', labelKey: 'vis.Private', descKey: 'prof.descPrivate' },
    { value: 'TrainersOnly', labelKey: 'vis.TrainersOnly', descKey: 'prof.descTrainers' },
    { value: 'Public', labelKey: 'vis.Public', descKey: 'prof.descPublic' },
  ];

  ngOnInit(): void {
    if (this.auth.userRole() === 'Athlete') {
      this.loadProfile(false);
    }
  }

  openPrivacyTab(): void {
    this.activeTab.set('privacy');
    if (!this.profile()) {
      this.loadProfile(false);
    }
  }

  loadProfile(silent = false): void {
    if (!silent) this.loadingProfile.set(true);
    this.errorMsg.set('');
    this.api.getProfileDetail().subscribe({
      next: (res) => {
        this.profile.set(res);
        this.auth.updateLocalUser(res.user);
        this.loadingProfile.set(false);
      },
      error: (err) => {
        this.loadingProfile.set(false);
        this.errorMsg.set(err?.error?.detail ?? this.i18n.t('common.loadError'));
      },
    });
  }

  setVisibility(mode: ProfileVisibility): void {
    if (this.mutating()) return;
    this.mutating.set(true);
    this.errorMsg.set('');
    this.api.updateVisibility(mode).subscribe({
      next: (user) => {
        this.mutating.set(false);
        this.auth.updateLocalUser(user);
        this.toastMsg.set(this.i18n.t('set.toastVisibility', { mode: this.i18n.visibilityLabel(mode) }));
        this.loadProfile(true);
      },
      error: (err) => {
        this.mutating.set(false);
        this.errorMsg.set(err?.error?.detail ?? this.i18n.t('common.saveError'));
      },
    });
  }

  grantTrainer(trainerId: string): void {
    if (this.mutating()) return;
    this.mutating.set(true);
    this.errorMsg.set('');
    this.api.grantTrainerAccess(trainerId).subscribe({
      next: () => {
        this.mutating.set(false);
        this.toastMsg.set(this.i18n.t('set.toastGranted'));
        this.loadProfile(true);
      },
      error: (err) => {
        this.mutating.set(false);
        this.errorMsg.set(err?.error?.detail ?? this.i18n.t('common.saveError'));
      },
    });
  }

  revokeTrainer(trainerId: string): void {
    if (this.mutating()) return;
    this.mutating.set(true);
    this.errorMsg.set('');
    this.api.revokeTrainerAccess(trainerId).subscribe({
      next: () => {
        this.mutating.set(false);
        this.toastMsg.set(this.i18n.t('set.toastRevoked'));
        this.loadProfile(true);
      },
      error: (err) => {
        this.mutating.set(false);
        this.errorMsg.set(err?.error?.detail ?? this.i18n.t('common.saveError'));
      },
    });
  }

  resetDefaults(): void {
    this.settings.resetDefaults();
    this.toastMsg.set(this.i18n.t('set.resetToast'));
  }
}
