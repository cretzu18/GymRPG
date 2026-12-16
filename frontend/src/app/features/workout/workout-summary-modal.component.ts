import { Component, EventEmitter, Input, Output, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { WorkoutSummaryDto } from '../../core/models/gymrpg.models';
import { I18nService } from '../../core/services/i18n.service';
import { BadgeIconComponent } from '../../shared/components/badge-icon.component';

@Component({
  selector: 'app-workout-summary-modal',
  standalone: true,
  imports: [CommonModule, BadgeIconComponent],
  template: `
    <div class="backdrop">
      <div class="sheet !p-0 flex flex-col !max-h-[90dvh] !overflow-hidden !border-volt/50">
        <div class="h-1.5 w-full hazard shrink-0"></div>

        <div class="p-5 space-y-4 overflow-y-auto flex-1">
          <div class="text-center animate-[pop_0.45s_ease_both]">
            <span class="chip chip-volt">{{ i18n.t('sum.finished') }}</span>
            <h2 class="display text-2xl text-white mt-2">{{ summary.sessionName }}</h2>

            <div class="mt-3 inline-flex flex-col items-center px-6 py-3 rounded-2xl bg-iron-950 border border-volt/40 shadow-[0_0_28px_rgba(200,255,61,0.18)]">
              <div class="flex items-baseline gap-1.5">
                <span class="num text-5xl text-volt">+{{ summary.totalXpEarned }}</span>
                <span class="display text-xl text-volt-300">XP</span>
              </div>
              <div class="flex flex-wrap items-center justify-center gap-1.5 mt-1.5">
                @if ((summary.overloadBonusXp ?? 0) > 0) {
                  <span class="chip chip-ember">⚡ +{{ summary.overloadBonusXp }} XP Overload</span>
                }
                @if ((summary.timerBonusXp ?? 0) > 0) {
                  <span class="chip chip-ice">⏱ +{{ summary.timerBonusXp }} XP {{ i18n.t('dash.timer') }}</span>
                }
                @if (summary.questBonusXp > 0) {
                  <span class="chip chip-gold">{{ i18n.t('sum.questBonus', { xp: summary.questBonusXp }) }}</span>
                }
              </div>
            </div>
          </div>

          @if (summary.leaderboardShift; as shift) {
            <div class="p-4 rounded-2xl bg-gradient-to-br from-gold/15 via-ember/10 to-iron-950 border border-gold/50 text-center space-y-1.5">
              <div class="eyebrow text-gold">{{ i18n.t('sum.arenaTitle') }}</div>
              @if (shift.bannerMessage) {
                <div class="display text-xl text-white">{{ shift.bannerMessage }}</div>
              }
              <div class="flex items-center justify-center gap-2 pt-0.5">
                <span class="chip chip-iron">{{ i18n.t('sum.weeklyXp') }}: {{ shift.weeklyXp | number }}</span>
                @if (shift.rankDelta > 0) {
                  <span class="chip chip-volt">
                    ▲ +{{ shift.rankDelta }} {{ shift.rankDelta === 1 ? i18n.t('sum.spot') : i18n.t('sum.spots') }}
                  </span>
                }
              </div>
            </div>
          }

          <div class="grid grid-cols-3 gap-2">
            <div class="card-inset p-2.5 text-center">
              <div class="num text-2xl text-ember">{{ summary.overloadPrCount }}</div>
              <div class="eyebrow text-[9px] mt-0.5">PR +15%</div>
            </div>
            <div class="card-inset p-2.5 text-center">
              <div class="num text-2xl text-ice">{{ summary.timerCompliancePercent }}%</div>
              <div class="eyebrow text-[9px] mt-0.5">{{ i18n.t('dash.timer') }}</div>
            </div>
            <div class="card-inset p-2.5 text-center">
              <div class="num text-2xl text-gold">{{ summary.symmetryScore }}%</div>
              <div class="eyebrow text-[9px] mt-0.5">{{ i18n.t('dash.symmetry') }}</div>
            </div>
          </div>

          <div>
            <h3 class="eyebrow mb-2">{{ i18n.t('sum.muscleXpTitle') }}</h3>
            <div class="space-y-1.5">
              @for (m of activeDeltas; track m.muscleGroupId) {
                <div
                  class="px-3 py-2.5 rounded-xl bg-iron-950 border flex items-center justify-between gap-2"
                  [class]="m.leveledUp ? 'border-gold/60 bg-gold/10' : 'border-iron-800'">
                  <div class="flex items-center gap-2 min-w-0">
                    <span class="text-sm font-bold text-white">{{ i18n.muscleName(m.name) }}</span>
                    @if (m.leveledUp) {
                      <span class="chip chip-gold">LEVEL UP! L{{ m.previousLevel }}→L{{ m.newLevel }}</span>
                    } @else {
                      <span class="text-xs text-iron-400">{{ i18n.t('sum.level') }} {{ m.newLevel }}</span>
                    }
                  </div>
                  <span class="num text-lg text-volt shrink-0">+{{ m.deltaXp }} XP</span>
                </div>
              }
            </div>
          </div>

          @if (summary.completedQuests.length > 0) {
            <div>
              <h3 class="eyebrow text-gold mb-1.5">{{ i18n.t('sum.completedQuests') }}</h3>
              <div class="space-y-1.5">
                @for (q of summary.completedQuests; track q.questId) {
                  <div class="px-3 py-2 rounded-xl bg-gold/10 border border-gold/45 flex items-center justify-between text-xs">
                    <span class="text-white font-semibold">🏆 {{ q.title }}</span>
                    <span class="num text-base text-gold">+{{ q.xpReward }} XP</span>
                  </div>
                }
              </div>
              <p class="text-[11px] text-gold/90 mt-1.5">{{ i18n.t('sum.claimInHomeHint') }}</p>
            </div>
          }

          @if (summary.newlyUnlockedBadges.length > 0 || summary.avatarTierUpgraded) {
            <div>
              <h3 class="eyebrow text-gold mb-2">{{ i18n.t('sum.rewardsTitle') }}</h3>
              @if (summary.avatarTierUpgraded) {
                <div class="mb-2 px-3 py-2 rounded-xl bg-gold/15 border border-gold/50 text-xs text-gold font-bold">
                  {{ i18n.t('sum.avatarUpgraded', { tier: i18n.avatarTierLabel(summary.avatarTier) }) }}
                </div>
              }
              <div class="space-y-2">
                @for (b of summary.newlyUnlockedBadges; track b.badgeId) {
                  <div class="p-2.5 rounded-xl bg-iron-950 border border-iron-700 flex items-center gap-3">
                    <app-badge-icon [badge]="b" size="md"></app-badge-icon>
                    <div class="min-w-0">
                      <div class="text-xs font-bold text-white">{{ b.name }}</div>
                      <div class="text-[11px] text-iron-400">{{ b.description }}</div>
                    </div>
                  </div>
                }
              </div>
            </div>
          }

          <div class="pt-1 grid grid-cols-2 gap-2">
            @if (summary.leaderboardShift) {
              <button type="button" (click)="navigate.emit('/leaderboard')" class="btn btn-gold py-3 text-xs">
                {{ i18n.t('sum.viewArena') }}
              </button>
            } @else {
              <button type="button" (click)="navigate.emit('/profile')" class="btn btn-volt py-3 text-xs">
                {{ i18n.t('sum.viewRadar') }}
              </button>
            }
            <button type="button" (click)="navigate.emit('/dashboard')" class="btn btn-ghost py-3 text-xs">
              {{ i18n.t('sum.home') }}
            </button>
          </div>
        </div>
      </div>
    </div>
  `,
})
export class WorkoutSummaryModalComponent {
  readonly i18n = inject(I18nService);
  @Input({ required: true }) summary!: WorkoutSummaryDto;
  @Output() navigate = new EventEmitter<string>();

  get activeDeltas() {
    return this.summary.muscleDeltas.filter((m) => m.deltaXp > 0);
  }
}
