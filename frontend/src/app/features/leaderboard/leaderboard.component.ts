import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { I18nService } from '../../core/services/i18n.service';
import { LeaderboardEntryDto, LeaderboardResponseDto } from '../../core/models/gymrpg.models';
import { BadgeIconComponent } from '../../shared/components/badge-icon.component';

@Component({
  selector: 'app-leaderboard',
  standalone: true,
  imports: [CommonModule, RouterLink, BadgeIconComponent],
  template: `
    <div class="space-y-6 pb-6 animate-[rise_0.4s_ease_both]">
      <section class="card overflow-hidden">
        <div class="h-1 w-full bg-gradient-to-r from-gold via-ember to-volt"></div>
        <div class="p-5 grid-texture">
          <div class="flex items-start justify-between gap-3">
            <div>
              <span class="chip chip-gold">{{ i18n.t('lb.tag') }}</span>
              <h1 class="display text-3xl text-white mt-2">{{ i18n.t('lb.title') }}</h1>
              <p class="text-xs text-iron-400 mt-1">{{ i18n.t('lb.subtitle') }}</p>
            </div>
            <div class="w-12 h-12 hex bg-gold/15 border border-gold/40 flex items-center justify-center text-xl shrink-0">
              🏆
            </div>
          </div>

          <div class="segment grid-cols-2 mt-4">
            <button type="button" (click)="switchSort('xp')" [class.on]="sortBy() === 'xp'">
              {{ i18n.t('lb.tabXp') }}
            </button>
            <button type="button" (click)="switchSort('symmetry')" [class.on]="sortBy() === 'symmetry'">
              {{ i18n.t('lb.tabSym') }}
            </button>
          </div>
        </div>
      </section>

      @if (actionError()) {
        <div class="p-3.5 rounded-2xl bg-blood/15 border border-blood/50 text-rose-200 text-xs">
          {{ actionError() }}
        </div>
      }

      @if (loading()) {
        <div class="space-y-3">
          <div class="h-36 skeleton"></div>
          <div class="h-56 skeleton"></div>
        </div>
      } @else if (data(); as lb) {
        @if (!lb.currentUserIsPublic && auth.userRole() === 'Athlete') {
          <section class="card p-4 !border-volt/40 space-y-3">
            <div class="flex items-start gap-3">
              <div class="text-xl">🔒</div>
              <div>
                <div class="display text-lg text-white">{{ i18n.t('lb.privateTitle') }}</div>
                <p class="text-xs text-iron-400 mt-0.5">{{ i18n.t('lb.privateDesc') }}</p>
              </div>
            </div>
            <button
              type="button"
              (click)="switchToPublic()"
              [disabled]="switchingVisibility()"
              class="btn btn-gold btn-shine w-full py-3 text-xs">
              {{ switchingVisibility() ? i18n.t('lb.switching') : i18n.t('lb.switchBtn') }}
            </button>
          </section>
        } @else if (lb.currentUserRank) {
          <section
            class="card p-4 transition"
            [class]="(lb.currentUserRankDelta ?? 0) > 0
              ? '!border-volt/70 shadow-[0_0_24px_rgba(200,255,61,0.16)]'
              : '!border-gold/50'">
            <div class="flex items-center justify-between gap-3">
              <div>
                <div class="flex items-center gap-2">
                  <span class="eyebrow">{{ i18n.t('lb.yourRank') }}</span>
                  @if ((lb.currentUserRankDelta ?? 0) > 0) {
                    <span class="chip chip-volt">
                      ▲ +{{ lb.currentUserRankDelta }} {{ lb.currentUserRankDelta === 1 ? i18n.t('sum.spot') : i18n.t('sum.spots') }}
                    </span>
                  }
                </div>
                <div class="flex items-baseline gap-2.5 mt-1">
                  <span class="num text-4xl text-white">#{{ lb.currentUserRank }}</span>
                  @if (lb.currentUserRank <= 3) {
                    <span class="chip chip-gold">{{ i18n.t('lb.onPodium') }}</span>
                  } @else if (lb.pointsToNextRank && lb.nextRivalName) {
                    <span class="text-xs text-iron-300">
                      {{ i18n.t('lb.xpToNext', { xp: lb.pointsToNextRank, rank: lb.currentUserRank - 1, rival: lb.nextRivalName.split(' ')[0] }) }}
                    </span>
                  }
                </div>
              </div>
              <a routerLink="/workout" class="btn btn-gold px-3.5 py-2.5 text-xs shrink-0">
                {{ i18n.t('lb.trainNow') }}
              </a>
            </div>
          </section>
        }

        @if (podium().length >= 3) {
          <section class="grid grid-cols-3 gap-2 items-end pt-2">
            @if (podium()[1]; as second) {
              <div
                class="card p-3 text-center flex flex-col items-center"
                [class]="second.isCurrentUser ? '!border-volt ring-1 ring-volt/40' : '!border-iron-600'">
                <span class="font-display font-extrabold text-xs text-iron-300 mb-2">🥈 #2</span>
                <div class="relative w-12 h-12 flex items-center justify-center">
                  <div class="absolute inset-0 hex" [class]="avatarOuterClass(second.avatarTier)"></div>
                  <div class="absolute inset-[2px] hex bg-iron-950 flex items-center justify-center">
                    <span class="display text-xl text-white">{{ second.fullName.charAt(0) }}</span>
                  </div>
                </div>
                <div class="text-xs font-bold text-white mt-2 truncate w-full">{{ second.fullName.split(' ')[0] }}</div>
                <div class="num text-lg text-ice mt-0.5">
                  {{ sortBy() === 'xp' ? (second.weeklyXp | number) : second.symmetryScore + '%' }}
                </div>
                <div class="eyebrow text-[8px]">{{ sortBy() === 'xp' ? i18n.t('sum.weeklyXp') : 'Sym' }}</div>
                @if (second.rankDelta > 0) {
                  <span class="chip chip-volt mt-1.5 text-[9px]">▲ +{{ second.rankDelta }}</span>
                }
                @if (second.equippedBadge) {
                  <div class="mt-2">
                    <app-badge-icon [badge]="second.equippedBadge" size="sm"></app-badge-icon>
                  </div>
                }
              </div>
            }

            @if (podium()[0]; as first) {
              <div
                class="card p-3.5 pb-5 text-center flex flex-col items-center !border-gold/70 shadow-[0_0_28px_rgba(255,200,61,0.18)]"
                [class]="first.isCurrentUser ? '!border-volt ring-1 ring-volt/50' : ''">
                <span class="font-display font-black text-sm text-gold mb-2">👑 #1</span>
                <div class="relative w-15 h-15 flex items-center justify-center">
                  <div class="absolute inset-0 hex" [class]="avatarOuterClass(first.avatarTier)"></div>
                  <div class="absolute inset-[2.5px] hex bg-iron-950 flex items-center justify-center">
                    <span class="display text-2xl text-white">{{ first.fullName.charAt(0) }}</span>
                  </div>
                </div>
                <div class="text-xs font-extrabold text-white mt-2 truncate w-full">{{ first.fullName.split(' ')[0] }}</div>
                <div class="num text-2xl text-gold mt-0.5">
                  {{ sortBy() === 'xp' ? (first.weeklyXp | number) : first.symmetryScore + '%' }}
                </div>
                <div class="eyebrow text-[8px]">{{ sortBy() === 'xp' ? i18n.t('sum.weeklyXp') : 'Sym' }}</div>
                @if (first.rankDelta > 0) {
                  <span class="chip chip-volt mt-1.5 text-[9px]">▲ +{{ first.rankDelta }}</span>
                }
                @if (first.equippedBadge) {
                  <div class="mt-2">
                    <app-badge-icon [badge]="first.equippedBadge" size="sm"></app-badge-icon>
                  </div>
                }
              </div>
            }

            @if (podium()[2]; as third) {
              <div
                class="card p-3 text-center flex flex-col items-center"
                [class]="third.isCurrentUser ? '!border-volt ring-1 ring-volt/50' : '!border-ember/50'">
                <span class="font-display font-extrabold text-xs text-ember-300 mb-2">🥉 #3</span>
                <div class="relative w-12 h-12 flex items-center justify-center">
                  <div class="absolute inset-0 hex" [class]="avatarOuterClass(third.avatarTier)"></div>
                  <div class="absolute inset-[2px] hex bg-iron-950 flex items-center justify-center">
                    <span class="display text-xl text-white">{{ third.fullName.charAt(0) }}</span>
                  </div>
                </div>
                <div class="text-xs font-bold text-white mt-2 truncate w-full">{{ third.fullName.split(' ')[0] }}</div>
                <div class="num text-lg text-ember-300 mt-0.5">
                  {{ sortBy() === 'xp' ? (third.weeklyXp | number) : third.symmetryScore + '%' }}
                </div>
                <div class="eyebrow text-[8px]">{{ sortBy() === 'xp' ? i18n.t('sum.weeklyXp') : 'Sym' }}</div>
                @if (third.rankDelta > 0) {
                  <span class="chip chip-volt mt-1.5 text-[9px]">▲ +{{ third.rankDelta }}</span>
                }
                @if (third.equippedBadge) {
                  <div class="mt-2">
                    <app-badge-icon [badge]="third.equippedBadge" size="sm"></app-badge-icon>
                  </div>
                }
              </div>
            }
          </section>
        }

        <section class="space-y-2">
          <div class="flex items-center justify-between px-1">
            <span class="eyebrow text-iron-300">{{ i18n.t('lb.publicAthletes', { count: lb.entries.length }) }}</span>
            <span class="eyebrow">{{ sortBy() === 'xp' ? i18n.t('lb.last7d') : i18n.t('lb.symMetric') }}</span>
          </div>

          @for (entry of lb.entries; track entry.userId) {
            <div
              class="card p-3 flex items-center gap-3 transition"
              [class]="entry.isCurrentUser ? '!border-volt/80 shadow-[0_0_18px_rgba(200,255,61,0.16)]' : ''">
              <div class="w-10 text-center shrink-0">
                <div class="num text-xl"
                  [class]="entry.rank === 1 ? 'text-gold' : entry.rank === 2 ? 'text-iron-200' : entry.rank === 3 ? 'text-ember' : 'text-iron-400'">
                  #{{ entry.rank }}
                </div>
                @if (entry.rankDelta > 0) {
                  <div class="text-[10px] font-black text-volt">▲ +{{ entry.rankDelta }}</div>
                } @else if (entry.rankDelta < 0) {
                  <div class="text-[10px] font-bold text-blood">▼ {{ entry.rankDelta }}</div>
                }
              </div>

              <div class="relative w-10 h-10 shrink-0 flex items-center justify-center">
                <div class="absolute inset-0 hex" [class]="avatarOuterClass(entry.avatarTier)"></div>
                <div class="absolute inset-[2px] hex bg-iron-950 flex items-center justify-center">
                  <span class="display text-lg text-white">{{ entry.fullName.charAt(0).toUpperCase() }}</span>
                </div>
              </div>

              <div class="min-w-0 flex-1">
                <div class="flex items-center gap-1.5">
                  <span class="text-sm font-bold text-white truncate">{{ entry.fullName }}</span>
                  @if (entry.isCurrentUser) {
                    <span class="chip chip-volt !py-0 text-[9px]">{{ i18n.t('lb.you') }}</span>
                  }
                </div>
                <div class="flex items-center gap-2 text-[11px] text-iron-400 mt-0.5">
                  <span>@{{ entry.username }}</span>
                  <span>·</span>
                  <span>🔥 {{ entry.currentStreak }}</span>
                  <span>·</span>
                  <span>Sym {{ entry.symmetryScore }}%</span>
                </div>
              </div>

              @if (entry.equippedBadge) {
                <div class="shrink-0" [title]="entry.equippedBadge.name">
                  <app-badge-icon [badge]="entry.equippedBadge" size="sm"></app-badge-icon>
                </div>
              }

              <div class="text-right shrink-0 min-w-[64px]">
                @if (sortBy() === 'xp') {
                  <div class="num text-xl text-gold">{{ entry.weeklyXp | number }}</div>
                  <div class="eyebrow text-[8px]">{{ i18n.t('sum.weeklyXp') }}</div>
                } @else {
                  <div class="num text-xl text-volt">{{ entry.symmetryScore }}%</div>
                  <div class="text-[10px] text-iron-400">{{ entry.weeklyXp | number }} XP</div>
                }
              </div>
            </div>
          }
        </section>
      } @else {
        <section class="card p-6 text-center space-y-3">
          <div class="text-2xl">📡</div>
          <p class="text-xs text-iron-300">{{ loadError() || i18n.t('common.loadError') }}</p>
          <button type="button" (click)="load()" class="btn btn-volt px-4 py-2 text-xs">
            {{ i18n.t('common.retry') }}
          </button>
        </section>
      }
    </div>
  `,
})
export class LeaderboardComponent implements OnInit {
  private readonly api = inject(ApiService);
  readonly auth = inject(AuthService);
  readonly i18n = inject(I18nService);

  readonly loading = signal(true);
  readonly loadError = signal('');
  readonly actionError = signal('');
  readonly switchingVisibility = signal(false);
  readonly sortBy = signal<'xp' | 'symmetry'>('xp');
  readonly data = signal<LeaderboardResponseDto | null>(null);

  readonly podium = computed<LeaderboardEntryDto[]>(() => (this.data()?.entries ?? []).slice(0, 3));

  ngOnInit(): void {
    this.load();
  }

  switchSort(mode: 'xp' | 'symmetry'): void {
    if (this.sortBy() === mode) return;
    this.sortBy.set(mode);
    this.load(true);
  }

  load(silent = false): void {
    if (!silent) this.loading.set(true);
    this.loadError.set('');
    this.api.getLeaderboard(this.sortBy()).subscribe({
      next: (res) => {
        this.data.set(res);
        this.loading.set(false);
      },
      error: (err) => {
        this.loading.set(false);
        this.loadError.set(err?.error?.detail ?? this.i18n.t('common.loadError'));
      },
    });
  }

  switchToPublic(): void {
    this.switchingVisibility.set(true);
    this.actionError.set('');
    this.api.updateVisibility('Public').subscribe({
      next: (user) => {
        this.auth.updateLocalUser(user);
        this.switchingVisibility.set(false);
        this.load(true);
      },
      error: (err) => {
        this.switchingVisibility.set(false);
        this.actionError.set(err?.error?.detail ?? this.i18n.t('common.saveError'));
      },
    });
  }

  avatarOuterClass(tier: string): string {
    switch (tier) {
      case 'GoldSpartanAura':
        return 'bg-gradient-to-br from-gold to-ember shadow-[0_0_16px_rgba(255,200,61,0.5)]';
      case 'SilverAthlete':
        return 'bg-gradient-to-br from-ice to-volt shadow-[0_0_12px_rgba(63,216,255,0.4)]';
      default:
        return 'bg-iron-600';
    }
  }
}
