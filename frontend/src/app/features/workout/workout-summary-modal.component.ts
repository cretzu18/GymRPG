import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { WorkoutSummaryDto } from '../../core/models/gymrpg.models';
import { BadgeIconComponent } from '../../shared/components/badge-icon.component';

@Component({
  selector: 'app-workout-summary-modal',
  standalone: true,
  imports: [CommonModule, BadgeIconComponent],
  template: `
    <div class="backdrop">
      <div class="sheet !p-0 overflow-hidden !border-volt/50">
        <div class="h-1.5 w-full hazard"></div>

        <div class="p-5 space-y-4">
          <!-- Header XP Scoreboard -->
          <div class="text-center animate-[pop_0.45s_ease_both]">
            <span class="chip chip-volt">✓ Sesiune Finalizată</span>
            <h2 class="display text-2xl text-white mt-2">{{ summary.sessionName }}</h2>

            <div class="mt-3 inline-flex flex-col items-center px-6 py-3 rounded-2xl bg-iron-950 border border-volt/40 shadow-[0_0_28px_rgba(200,255,61,0.18)]">
              <div class="flex items-baseline gap-1.5">
                <span class="num text-5xl text-volt">+{{ summary.totalXpEarned }}</span>
                <span class="display text-xl text-volt-300">XP</span>
              </div>
              @if (summary.questBonusXp > 0) {
                <span class="chip chip-gold mt-1.5">+{{ summary.questBonusXp }} XP Bonus Misiune</span>
              }
            </div>
          </div>

          <!-- Competitive Leaderboard Shift Banner (S3) -->
          @if (summary.leaderboardShift; as shift) {
            <div class="p-4 rounded-2xl bg-gradient-to-br from-gold/15 via-ember/10 to-iron-950 border border-gold/50 text-center space-y-1.5">
              <div class="eyebrow text-gold">🏆 Evoluție în Arena Competitivă</div>
              @if (shift.bannerMessage) {
                <div class="display text-xl text-white">{{ shift.bannerMessage }}</div>
              }
              <div class="flex items-center justify-center gap-2 pt-0.5">
                <span class="chip chip-iron">XP 7z: {{ shift.weeklyXp | number }}</span>
                @if (shift.rankDelta > 0) {
                  <span class="chip chip-volt">
                    ▲ +{{ shift.rankDelta }} {{ shift.rankDelta === 1 ? 'loc' : 'locuri' }}
                  </span>
                }
              </div>
            </div>
          }

          <!-- Quick Telemetry -->
          <div class="grid grid-cols-3 gap-2">
            <div class="card-inset p-2.5 text-center">
              <div class="num text-2xl text-ember">{{ summary.overloadPrCount }}</div>
              <div class="eyebrow text-[9px] mt-0.5">PR +15%</div>
            </div>
            <div class="card-inset p-2.5 text-center">
              <div class="num text-2xl text-ice">{{ summary.timerCompliancePercent }}%</div>
              <div class="eyebrow text-[9px] mt-0.5">Cronometru</div>
            </div>
            <div class="card-inset p-2.5 text-center">
              <div class="num text-2xl text-gold">{{ summary.symmetryScore }}%</div>
              <div class="eyebrow text-[9px] mt-0.5">Simetrie</div>
            </div>
          </div>

          <!-- XP & Level Up pe Grupe Musculare -->
          <div>
            <h3 class="eyebrow mb-2">XP pe Grupe Musculare</h3>
            <div class="space-y-1.5">
              @for (m of activeDeltas; track m.muscleGroupId) {
                <div
                  class="px-3 py-2.5 rounded-xl bg-iron-950 border flex items-center justify-between gap-2"
                  [class]="m.leveledUp ? 'border-gold/60 bg-gold/10' : 'border-iron-800'">
                  <div class="flex items-center gap-2 min-w-0">
                    <span class="text-sm font-bold text-white">{{ m.name }}</span>
                    @if (m.leveledUp) {
                      <span class="chip chip-gold">LEVEL UP! L{{ m.previousLevel }}→L{{ m.newLevel }}</span>
                    } @else {
                      <span class="text-xs text-iron-400">Nivel {{ m.newLevel }}</span>
                    }
                  </div>
                  <span class="num text-lg text-volt shrink-0">+{{ m.deltaXp }} XP</span>
                </div>
              }
            </div>
          </div>

          <!-- Misiuni Îndeplinite -->
          @if (summary.completedQuests.length > 0) {
            <div>
              <h3 class="eyebrow text-volt mb-1.5">Misiuni Îndeplinite</h3>
              <div class="space-y-1.5">
                @for (q of summary.completedQuests; track q.questId) {
                  <div class="px-3 py-2 rounded-xl bg-volt/10 border border-volt/40 flex items-center justify-between text-xs">
                    <span class="text-white font-semibold">✓ {{ q.title }}</span>
                    <span class="num text-base text-volt">+{{ q.xpReward }} XP</span>
                  </div>
                }
              </div>
            </div>
          }

          <!-- Recompense Simbolice Noi -->
          @if (summary.newlyUnlockedBadges.length > 0 || summary.avatarTierUpgraded) {
            <div>
              <h3 class="eyebrow text-gold mb-2">Recompense Deblocate</h3>
              @if (summary.avatarTierUpgraded) {
                <div class="mb-2 px-3 py-2 rounded-xl bg-gold/15 border border-gold/50 text-xs text-gold font-bold">
                  ✨ Ramă de avatar promovată la: {{ summary.avatarTier }}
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

          <!-- Acțiuni -->
          <div class="pt-1 grid grid-cols-2 gap-2">
            @if (summary.leaderboardShift) {
              <button
                type="button"
                (click)="navigate.emit('/leaderboard')"
                class="btn btn-gold py-3 text-xs">
                🏆 Vezi Arena
              </button>
            } @else {
              <button
                type="button"
                (click)="navigate.emit('/profile')"
                class="btn btn-volt py-3 text-xs">
                Vezi Radar →
              </button>
            }
            <button
              type="button"
              (click)="navigate.emit('/dashboard')"
              class="btn btn-ghost py-3 text-xs">
              Acasă
            </button>
          </div>
        </div>
      </div>
    </div>
  `,
})
export class WorkoutSummaryModalComponent {
  @Input({ required: true }) summary!: WorkoutSummaryDto;
  @Output() navigate = new EventEmitter<string>();

  get activeDeltas() {
    return this.summary.muscleDeltas.filter((m) => m.deltaXp > 0);
  }
}
