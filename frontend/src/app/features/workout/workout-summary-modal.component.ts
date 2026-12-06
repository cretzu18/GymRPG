import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { WorkoutSummaryDto } from '../../core/models/gymrpg.models';
import { BadgeIconComponent } from '../../shared/components/badge-icon.component';

@Component({
  selector: 'app-workout-summary-modal',
  standalone: true,
  imports: [CommonModule, BadgeIconComponent],
  template: `
    <div class="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-end sm:items-center justify-center p-3 overflow-y-auto">
      <div class="w-full max-w-md max-h-[92dvh] overflow-y-auto bg-slate-900 border border-cyan-500/40 rounded-2xl p-5 shadow-2xl space-y-4">
        <!-- Header XP -->
        <div class="text-center">
          <span class="inline-block px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider bg-emerald-500/15 text-emerald-300 border border-emerald-500/40">
            Antrenament Finalizat!
          </span>
          <h2 class="text-xl font-extrabold text-white mt-2">{{ summary.sessionName }}</h2>
          <div class="mt-2 inline-flex items-baseline gap-1.5 px-4 py-2 rounded-2xl bg-gradient-to-r from-cyan-500/20 to-emerald-500/20 border border-cyan-500/30">
            <span class="text-3xl font-black text-cyan-300">+{{ summary.totalXpEarned }}</span>
            <span class="text-xs font-bold text-cyan-200">XP</span>
            @if (summary.questBonusXp > 0) {
              <span class="ml-1 text-xs font-bold text-amber-300">(+{{ summary.questBonusXp }} XP Quest)</span>
            }
          </div>
        </div>

        <!-- Competitive Leaderboard Shift Banner (S3) -->
        @if (summary.leaderboardShift; as shift) {
          <div class="p-3.5 rounded-xl bg-gradient-to-r from-amber-500/20 to-orange-500/15 border border-amber-400/50 text-center">
            <div class="text-xs font-bold uppercase tracking-wider text-amber-300">
              🏆 Evoluție în Arena Competitivă
            </div>
            @if (shift.bannerMessage) {
              <div class="text-sm font-extrabold text-white mt-1">{{ shift.bannerMessage }}</div>
            }
            <div class="flex items-center justify-center gap-3 mt-1.5 text-[11px] text-amber-200">
              <span>XP săptămânal: {{ shift.weeklyXp }}</span>
              @if (shift.rankDelta > 0) {
                <span class="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-bold">
                  ▲ +{{ shift.rankDelta }} {{ shift.rankDelta === 1 ? 'loc' : 'locuri' }}
                </span>
              }
            </div>
          </div>
        }

        <!-- Quick Stats -->
        <div class="grid grid-cols-3 gap-2">
          <div class="p-2.5 rounded-xl bg-slate-950 border border-slate-800 text-center">
            <div class="text-sm font-bold text-emerald-400">{{ summary.overloadPrCount }}</div>
            <div class="text-[10px] text-slate-400">PR Overload (+15%)</div>
          </div>
          <div class="p-2.5 rounded-xl bg-slate-950 border border-slate-800 text-center">
            <div class="text-sm font-bold text-cyan-300">{{ summary.timerCompliancePercent }}%</div>
            <div class="text-[10px] text-slate-400">Cronometru (+10%)</div>
          </div>
          <div class="p-2.5 rounded-xl bg-slate-950 border border-slate-800 text-center">
            <div class="text-sm font-bold text-amber-300">{{ summary.symmetryScore }}%</div>
            <div class="text-[10px] text-slate-400">Simetrie Radar</div>
          </div>
        </div>

        <!-- Distribuție XP & Level Up pe Grupe Musculare -->
        <div>
          <h3 class="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">XP pe Grupe Musculare</h3>
          <div class="space-y-1.5">
            @for (m of activeDeltas; track m.muscleGroupId) {
              <div class="px-3 py-2 rounded-xl bg-slate-950 border flex items-center justify-between"
                [class]="m.leveledUp ? 'border-amber-400/60 bg-amber-500/10' : 'border-slate-800'">
                <div class="flex items-center gap-2">
                  <span class="text-xs font-semibold text-white">{{ m.name }}</span>
                  @if (m.leveledUp) {
                    <span class="px-1.5 py-0.5 rounded bg-amber-400 text-slate-950 text-[10px] font-black">
                      LEVEL UP! L{{ m.previousLevel }} → L{{ m.newLevel }}
                    </span>
                  } @else {
                    <span class="text-[11px] text-slate-400">Nivel {{ m.newLevel }}</span>
                  }
                </div>
                <span class="text-xs font-bold text-cyan-300">+{{ m.deltaXp }} XP</span>
              </div>
            }
          </div>
        </div>

        <!-- Misiuni Îndeplinite -->
        @if (summary.completedQuests.length > 0) {
          <div>
            <h3 class="text-xs font-bold uppercase tracking-wider text-emerald-400 mb-1.5">Misiuni Îndeplinite</h3>
            <div class="space-y-1.5">
              @for (q of summary.completedQuests; track q.questId) {
                <div class="px-3 py-2 rounded-xl bg-emerald-500/10 border border-emerald-500/40 flex items-center justify-between text-xs">
                  <span class="text-emerald-200 font-medium">✓ {{ q.title }}</span>
                  <span class="font-bold text-emerald-300">+{{ q.xpReward }} XP</span>
                </div>
              }
            </div>
          </div>
        }

        <!-- Recompense Simbolice Noi -->
        @if (summary.newlyUnlockedBadges.length > 0 || summary.avatarTierUpgraded) {
          <div>
            <h3 class="text-xs font-bold uppercase tracking-wider text-amber-300 mb-2">Recompense Simbolice Deblocate</h3>
            @if (summary.avatarTierUpgraded) {
              <div class="mb-2 px-3 py-2 rounded-xl bg-purple-500/15 border border-purple-400/50 text-xs text-purple-200 font-semibold">
                ✨ Ramă de avatar promovată la: {{ summary.avatarTier }}
              </div>
            }
            <div class="space-y-2">
              @for (b of summary.newlyUnlockedBadges; track b.badgeId) {
                <div class="p-2.5 rounded-xl bg-slate-950 border border-slate-700 flex items-center gap-3">
                  <app-badge-icon [badge]="b" size="md"></app-badge-icon>
                  <div class="min-w-0">
                    <div class="text-xs font-bold text-white">{{ b.name }}</div>
                    <div class="text-[11px] text-slate-400">{{ b.description }}</div>
                  </div>
                </div>
              }
            </div>
          </div>
        }

        <!-- Acțiuni -->
        <div class="pt-2 grid gap-2" [class]="summary.leaderboardShift ? 'grid-cols-2' : 'grid-cols-2'">
          @if (summary.leaderboardShift) {
            <button
              type="button"
              (click)="navigate.emit('/leaderboard')"
              class="py-3 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 font-extrabold text-xs">
              🏆 Vezi Clasamentul
            </button>
          } @else {
            <button
              type="button"
              (click)="navigate.emit('/profile')"
              class="py-3 rounded-xl bg-gradient-to-r from-cyan-500 to-emerald-500 text-slate-950 font-extrabold text-xs">
              Vezi Diagrama Radar
            </button>
          }
          <button
            type="button"
            (click)="navigate.emit('/dashboard')"
            class="py-3 rounded-xl bg-slate-800 text-white font-semibold text-xs hover:bg-slate-700">
            Înapoi la Acasă
          </button>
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
