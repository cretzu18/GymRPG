import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { I18nService } from '../../core/services/i18n.service';
import { ProfileDetailDto, ProfileVisibility } from '../../core/models/gymrpg.models';
import { RadarChartComponent } from '../../shared/components/radar-chart.component';
import { BadgeIconComponent } from '../../shared/components/badge-icon.component';

@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [CommonModule, RadarChartComponent, BadgeIconComponent],
  template: `
    <div class="space-y-6 pb-6 animate-[rise_0.4s_ease_both]">
      @if (loading()) {
        <div class="space-y-4">
          <div class="h-28 skeleton"></div>
          <div class="h-12 skeleton"></div>
          <div class="h-72 skeleton"></div>
        </div>
      } @else if (profile(); as p) {
        <!-- Compact Airy Avatar Header -->
        <section class="card p-5 grid-texture flex items-center gap-4">
          <div class="relative w-16 h-16 shrink-0 flex items-center justify-center">
            <div class="absolute inset-0 hex" [class]="avatarOuterClass(p.user.avatarTier)"></div>
            <div class="absolute inset-[2.5px] hex bg-iron-950 flex items-center justify-center">
              <span class="display text-3xl text-white">{{ p.user.fullName.charAt(0).toUpperCase() }}</span>
            </div>
          </div>

          <div class="min-w-0 flex-1">
            <div class="flex items-center gap-2 flex-wrap">
              <h1 class="display text-2xl text-white truncate">{{ p.user.fullName }}</h1>
              <span class="chip"
                [class]="p.user.avatarTier === 'GoldSpartanAura'
                  ? 'chip-gold'
                  : p.user.avatarTier === 'SilverAthlete'
                    ? 'chip-ice'
                    : 'chip-iron'">
                {{ i18n.avatarTierLabel(p.user.avatarTier) }}
              </span>
            </div>
            <p class="text-xs text-iron-400 mt-1">
              @{{ p.user.username }} · <strong class="text-volt">{{ p.user.totalXp | number }} XP</strong>
            </p>
            <div class="flex items-center gap-3 mt-1.5 text-xs">
              <span class="text-ember-300 font-bold">🔥 {{ i18n.t('dash.streak') }} {{ p.user.currentStreak }}</span>
              <span class="text-iron-400">{{ i18n.t('prof.bestStreak') }}: {{ p.user.bestStreak }}</span>
            </div>
          </div>
        </section>

        <!-- 3 Sub-tabs: Radar | Insigne | Acces -->
        <div class="segment grid-cols-3">
          <button type="button" (click)="activeTab.set('radar')" [class.on]="activeTab() === 'radar'">
            {{ i18n.t('prof.tabRadar') }}
          </button>
          <button type="button" (click)="activeTab.set('badges')" [class.on]="activeTab() === 'badges'">
            {{ i18n.t('prof.tabBadges') }} ({{ p.unlockedBadges.length }})
          </button>
          <button type="button" (click)="activeTab.set('privacy')" [class.on]="activeTab() === 'privacy'">
            {{ i18n.t('prof.tabPrivacy') }}
          </button>
        </div>

        @if (actionError()) {
          <div class="p-3.5 rounded-2xl bg-blood/15 border border-blood/50 text-rose-200 text-xs">
            {{ actionError() }}
          </div>
        }

        <!-- SUB-TAB 1: RADAR & SIMETRIE -->
        @if (activeTab() === 'radar') {
          <section class="card p-5 space-y-4 animate-[rise_0.25s_ease_both]">
            <div class="flex items-start justify-between gap-3">
              <div>
                <h2 class="eyebrow text-iron-300">{{ i18n.t('prof.radarTitle') }}</h2>
                <p class="text-xs text-iron-400 mt-1">{{ i18n.t('prof.radarSubtitle') }}</p>
              </div>
              <div class="text-right shrink-0">
                <div class="num text-4xl"
                  [class]="p.symmetryScore >= 90 ? 'text-gold' : p.symmetryScore >= 80 ? 'text-volt' : 'text-ember'">
                  {{ p.symmetryScore }}%
                </div>
                <div class="eyebrow text-[9px] mt-0.5">{{ i18n.t('prof.symIndex') }}</div>
              </div>
            </div>

            <div class="py-1">
              <app-radar-chart [axes]="p.radarAxes" [symmetryScore]="p.symmetryScore"></app-radar-chart>
            </div>

            <div class="card-inset p-3.5 flex items-center justify-between text-xs">
              <span class="text-iron-400">{{ i18n.t('prof.priorityMuscle') }}</span>
              <span class="chip chip-ember">{{ i18n.muscleName(p.weakestMuscleGroup) }}</span>
            </div>

            <div class="grid grid-cols-2 gap-2.5">
              @for (ax of p.radarAxes; track ax.muscleGroupId) {
                <div class="card-inset p-3 flex items-center justify-between gap-2"
                  [class]="ax.name === p.weakestMuscleGroup ? '!border-ember/50' : ''">
                  <div class="min-w-0">
                    <div class="text-xs font-bold text-white truncate">{{ i18n.muscleName(ax.name) }}</div>
                    <div class="text-[11px] text-iron-400 mt-0.5">{{ ax.totalXp | number }} XP</div>
                  </div>
                  <span class="num text-2xl" [class]="ax.name === p.weakestMuscleGroup ? 'text-ember' : 'text-volt'">
                    L{{ ax.level }}
                  </span>
                </div>
              }
            </div>
          </section>
        }

        <!-- SUB-TAB 2: INSIGNE SIMBOLICE -->
        @if (activeTab() === 'badges') {
          <section class="card p-5 space-y-4 animate-[rise_0.25s_ease_both]">
            <div class="flex items-center justify-between">
              <h2 class="eyebrow text-iron-300">{{ i18n.t('prof.badgesTitle') }}</h2>
              <span class="chip chip-volt">
                {{ p.unlockedBadges.length }} / {{ p.unlockedBadges.length + p.lockedBadges.length }}
              </span>
            </div>

            @if (p.unlockedBadges.length > 0) {
              <div class="space-y-2.5">
                @for (b of p.unlockedBadges; track b.badgeId) {
                  <div class="card-inset p-3.5 flex items-center gap-3.5"
                    [class]="b.isEquipped ? '!border-gold/60 bg-gold/5' : ''">
                    <app-badge-icon [badge]="b" size="md"></app-badge-icon>
                    <div class="min-w-0 flex-1">
                      <div class="text-sm font-bold text-white">{{ b.name }}</div>
                      <div class="text-xs text-iron-400 mt-0.5">{{ b.description }}</div>
                    </div>
                    @if (b.isEquipped) {
                      <span class="chip chip-gold shrink-0">{{ i18n.t('prof.equipped') }}</span>
                    } @else {
                      <button type="button" [disabled]="mutating()" (click)="equipBadge(b.badgeId)" class="btn btn-ghost px-3 py-1.5 text-xs shrink-0">
                        {{ i18n.t('prof.equip') }}
                      </button>
                    }
                  </div>
                }
              </div>
            }

            @if (p.lockedBadges.length > 0) {
              <div class="pt-3 border-t border-iron-800 space-y-2.5">
                <div class="eyebrow">{{ i18n.t('prof.toUnlock') }}</div>
                @for (b of p.lockedBadges; track b.badgeId) {
                  <div class="card-inset p-3 flex items-center gap-3 opacity-75">
                    <app-badge-icon [badge]="b" [locked]="true" size="sm"></app-badge-icon>
                    <div class="min-w-0">
                      <div class="text-xs font-semibold text-iron-300">{{ b.name }}</div>
                      <div class="text-[11px] text-iron-500 mt-0.5">{{ b.description }}</div>
                    </div>
                  </div>
                }
              </div>
            }
          </section>
        }

        <!-- SUB-TAB 3: CONFIDENȚIALITATE & WHITELIST ANTRENORI -->
        @if (activeTab() === 'privacy') {
          <section class="card p-5 space-y-4 animate-[rise_0.25s_ease_both]">
            <div class="flex items-center justify-between gap-2">
              <h2 class="eyebrow text-iron-300">{{ i18n.t('prof.privacyTitle') }}</h2>
              <span class="chip" [class]="p.activeStrategy === 'CompetitiveGamification' ? 'chip-gold' : 'chip-volt'">
                {{ p.activeStrategy === 'CompetitiveGamification' ? i18n.t('strategy.competitive') : i18n.t('strategy.self') }}
              </span>
            </div>

            <div class="space-y-2.5" role="radiogroup" [attr.aria-label]="i18n.t('prof.privacyTitle')">
              @for (opt of visibilityOptions; track opt.value) {
                <label
                  class="radio-card"
                  [class.is-selected]="p.user.visibilityMode === opt.value"
                  [class.opacity-60]="mutating()">
                  <input
                    type="radio"
                    name="profilePrivacyMode"
                    class="sr-only"
                    [value]="opt.value"
                    [checked]="p.user.visibilityMode === opt.value"
                    [disabled]="mutating()"
                    (change)="setVisibility(opt.value)" />
                  <span class="radio-dot" aria-hidden="true"></span>
                  <div class="min-w-0 flex-1">
                    <div class="text-sm font-bold text-white">{{ i18n.t(opt.labelKey) }}</div>
                    <p class="text-xs text-iron-400 mt-1 leading-relaxed">{{ i18n.t(opt.descKey) }}</p>
                  </div>
                </label>
              }
            </div>

            @if (p.availableTrainers.length > 0 && p.user.visibilityMode !== 'Public') {
              <div class="pt-4 border-t border-iron-800 space-y-3">
                <div class="eyebrow text-ice">{{ i18n.t('prof.whitelistTitle') }}</div>
                @for (tr of p.availableTrainers; track tr.id) {
                  <div class="card-inset p-3.5 flex items-center justify-between gap-3">
                    <div class="min-w-0">
                      <div class="text-sm font-bold text-white truncate">{{ tr.fullName }}</div>
                      <div class="text-xs text-iron-400 truncate mt-0.5">{{ tr.email }}</div>
                    </div>
                    @if (tr.isAuthorized) {
                      <button type="button" [disabled]="mutating()" (click)="revokeTrainer(tr.id)" class="btn btn-danger px-3.5 py-2 text-xs shrink-0">
                        {{ i18n.t('prof.revoke') }}
                      </button>
                    } @else {
                      <button type="button" [disabled]="mutating()" (click)="grantTrainer(tr.id)" class="btn btn-volt px-3.5 py-2 text-xs shrink-0">
                        {{ i18n.t('prof.grant') }}
                      </button>
                    }
                  </div>
                }
              </div>
            }
          </section>
        }
      } @else {
        <section class="card p-6 text-center space-y-3">
          <div class="text-2xl">📡</div>
          <p class="text-xs text-iron-300">{{ loadError() || i18n.t('common.loadError') }}</p>
          <button type="button" (click)="loadProfile()" class="btn btn-volt px-4 py-2 text-xs">
            {{ i18n.t('common.retry') }}
          </button>
        </section>
      }
    </div>
  `,
})
export class ProfileComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);
  readonly i18n = inject(I18nService);

  readonly activeTab = signal<'radar' | 'badges' | 'privacy'>('radar');
  readonly loading = signal(true);
  readonly mutating = signal(false);
  readonly loadError = signal('');
  readonly actionError = signal('');
  readonly profile = signal<ProfileDetailDto | null>(null);

  readonly visibilityOptions: { value: ProfileVisibility; labelKey: string; descKey: string }[] = [
    { value: 'Private', labelKey: 'vis.Private', descKey: 'prof.descPrivate' },
    { value: 'TrainersOnly', labelKey: 'vis.TrainersOnly', descKey: 'prof.descTrainers' },
    { value: 'Public', labelKey: 'vis.Public', descKey: 'prof.descPublic' },
  ];

  ngOnInit(): void {
    this.loadProfile();
  }

  loadProfile(silent = false): void {
    if (!silent) this.loading.set(true);
    this.loadError.set('');
    this.api.getProfileDetail().subscribe({
      next: (res) => {
        this.profile.set(res);
        this.auth.updateLocalUser(res.user);
        this.loading.set(false);
      },
      error: (err) => {
        this.loading.set(false);
        this.loadError.set(err?.error?.detail ?? this.i18n.t('common.loadError'));
      },
    });
  }

  setVisibility(mode: ProfileVisibility): void {
    if (this.mutating() || this.profile()?.user.visibilityMode === mode) return;
    this.mutating.set(true);
    this.actionError.set('');
    this.api.updateVisibility(mode).subscribe({
      next: (updatedUser) => {
        this.mutating.set(false);
        this.auth.updateLocalUser(updatedUser);
        this.loadProfile(true);
      },
      error: (err) => {
        this.mutating.set(false);
        this.actionError.set(err?.error?.detail ?? this.i18n.t('common.saveError'));
      },
    });
  }

  grantTrainer(trainerId: string): void {
    if (this.mutating()) return;
    this.mutating.set(true);
    this.actionError.set('');
    this.api.grantTrainerAccess(trainerId).subscribe({
      next: () => {
        this.mutating.set(false);
        this.loadProfile(true);
      },
      error: (err) => {
        this.mutating.set(false);
        this.actionError.set(err?.error?.detail ?? this.i18n.t('common.saveError'));
      },
    });
  }

  revokeTrainer(trainerId: string): void {
    if (this.mutating()) return;
    this.mutating.set(true);
    this.actionError.set('');
    this.api.revokeTrainerAccess(trainerId).subscribe({
      next: () => {
        this.mutating.set(false);
        this.loadProfile(true);
      },
      error: (err) => {
        this.mutating.set(false);
        this.actionError.set(err?.error?.detail ?? this.i18n.t('common.saveError'));
      },
    });
  }

  equipBadge(badgeId: string): void {
    if (this.mutating()) return;
    this.mutating.set(true);
    this.actionError.set('');
    this.api.equipBadge(badgeId).subscribe({
      next: () => {
        this.mutating.set(false);
        this.loadProfile(true);
      },
      error: (err) => {
        this.mutating.set(false);
        this.actionError.set(err?.error?.detail ?? this.i18n.t('common.saveError'));
      },
    });
  }

  avatarOuterClass(tier: string): string {
    switch (tier) {
      case 'GoldSpartanAura':
        return 'bg-gradient-to-br from-gold to-ember shadow-[0_0_20px_rgba(255,200,61,0.5)]';
      case 'SilverAthlete':
        return 'bg-gradient-to-br from-ice to-volt shadow-[0_0_16px_rgba(63,216,255,0.4)]';
      default:
        return 'bg-iron-600';
    }
  }
}
