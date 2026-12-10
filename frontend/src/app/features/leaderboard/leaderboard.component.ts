import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { LeaderboardEntryDto, LeaderboardResponseDto } from '../../core/models/gymrpg.models';
import { BadgeIconComponent } from '../../shared/components/badge-icon.component';

@Component({
  selector: 'app-leaderboard',
  standalone: true,
  imports: [CommonModule, RouterLink, BadgeIconComponent],
  template: `
    <div class="space-y-5 pb-6">
      <!-- Header Arena Competitivă -->
      <section class="p-4 rounded-2xl bg-gradient-to-br from-slate-900 via-slate-900 to-amber-950/35 border border-amber-500/30 shadow-lg">
        <div class="flex items-start justify-between gap-3">
          <div>
            <span class="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-amber-500/15 text-amber-300 border border-amber-500/40">
              Arena Competitivă
            </span>
            <h1 class="text-xl font-extrabold text-white mt-1.5">Clasament Public Săptămânal</h1>
            <p class="text-xs text-slate-400 mt-0.5">
              Compară-ți evoluția de XP și simetria musculară cu sportivii publici.
            </p>
          </div>
          <div class="text-2xl">🏆</div>
        </div>

        <!-- Tabs: XP Săptămânal vs. Simetrie Musculară -->
        <div class="grid grid-cols-2 gap-1.5 p-1 mt-4 rounded-xl bg-slate-950 border border-slate-800">
          <button
            type="button"
            (click)="switchSort('xp')"
            class="py-2 rounded-lg text-xs font-bold transition"
            [class]="sortBy() === 'xp'
              ? 'bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950'
              : 'text-slate-400 hover:text-white'">
            ⚡ XP Săptămânal
          </button>
          <button
            type="button"
            (click)="switchSort('symmetry')"
            class="py-2 rounded-lg text-xs font-bold transition"
            [class]="sortBy() === 'symmetry'
              ? 'bg-gradient-to-r from-emerald-400 to-cyan-400 text-slate-950'
              : 'text-slate-400 hover:text-white'">
            ⚖️ Simetrie Radar
          </button>
        </div>
      </section>

      @if (loading()) {
        <div class="animate-pulse space-y-3">
          <div class="h-36 rounded-2xl bg-slate-900 border border-slate-800"></div>
          <div class="h-56 rounded-2xl bg-slate-900 border border-slate-800"></div>
        </div>
      } @else if (data(); as lb) {
        <!-- Status Card Utilizator Curent -->
        @if (!lb.currentUserIsPublic && auth.userRole() === 'Athlete') {
          <section class="p-4 rounded-2xl bg-slate-900 border border-cyan-500/40 space-y-3">
            <div class="flex items-start gap-3">
              <div class="text-xl">🔒</div>
              <div>
                <div class="text-sm font-bold text-white">Profilul tău este în modul Self-Gamification</div>
                <p class="text-xs text-slate-400 mt-0.5">
                  Momentan ești exclus din clasamentele publice. Poți comuta oricând pe profil Public pentru a intra în Arena Competitivă.
                </p>
              </div>
            </div>
            <button
              type="button"
              (click)="switchToPublic()"
              [disabled]="switchingVisibility()"
              class="w-full py-2.5 rounded-xl bg-amber-400 text-slate-950 font-extrabold text-xs hover:brightness-110 transition disabled:opacity-50">
              {{ switchingVisibility() ? 'Se activează modul Public...' : '🏆 Comută pe Profil Public și intră în Arena' }}
            </button>
          </section>
        } @else if (lb.currentUserRank) {
          <section class="p-4 rounded-2xl border transition"
            [class]="(lb.currentUserRankDelta ?? 0) > 0
              ? 'bg-emerald-950/35 border-emerald-500/50 shadow-[0_0_24px_rgba(16,185,129,0.12)]'
              : 'bg-slate-900 border-amber-500/40'">
            <div class="flex items-center justify-between gap-3">
              <div>
                <div class="flex items-center gap-2">
                  <span class="text-xs font-bold uppercase tracking-wider text-slate-400">Poziția ta actuală</span>
                  @if ((lb.currentUserRankDelta ?? 0) > 0) {
                    <span class="px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/50 text-emerald-300 text-[10px] font-black">
                      ▲ +{{ lb.currentUserRankDelta }} {{ lb.currentUserRankDelta === 1 ? 'loc' : 'locuri' }}
                    </span>
                  }
                </div>
                <div class="flex items-baseline gap-2 mt-1">
                  <span class="text-2xl font-black text-white">#{{ lb.currentUserRank }}</span>
                  @if (lb.currentUserRank <= 3) {
                    <span class="text-xs font-bold text-amber-300">Pe podium!</span>
                  } @else if (lb.pointsToNextRank && lb.nextRivalName) {
                    <span class="text-xs text-slate-300">
                      Încă <strong class="text-amber-300">{{ lb.pointsToNextRank }} XP</strong> până la
                      <strong class="text-white">#{{ lb.currentUserRank - 1 }}</strong> ({{ lb.nextRivalName.split(' ')[0] }})
                    </span>
                  }
                </div>
              </div>
              <a
                routerLink="/workout"
                class="px-3.5 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 font-extrabold text-xs shrink-0">
                ▶ Antrenează-te
              </a>
            </div>
          </section>
        }

        <!-- Podium Top 3 -->
        @if (podium().length >= 3) {
          <section class="grid grid-cols-3 gap-2 items-end pt-2">
            <!-- Locul #2 (Stânga) -->
            @if (podium()[1]; as second) {
              <div
                class="p-3 rounded-2xl bg-slate-900 border text-center flex flex-col items-center"
                [class]="second.isCurrentUser ? 'border-cyan-400 ring-1 ring-cyan-400/40' : 'border-slate-700'">
                <span class="text-xs font-black text-slate-300 mb-1.5">🥈 #2</span>
                <div class="w-11 h-11 rounded-xl flex items-center justify-center font-black text-base text-white"
                  [class]="avatarRingClass(second.avatarTier)">
                  {{ second.fullName.charAt(0) }}
                </div>
                <div class="text-xs font-bold text-white mt-2 truncate w-full">{{ second.fullName.split(' ')[0] }}</div>
                <div class="text-[11px] font-extrabold text-cyan-300 mt-0.5">
                  {{ sortBy() === 'xp' ? (second.weeklyXp | number) + ' XP' : second.symmetryScore + '%' }}
                </div>
                @if (second.rankDelta > 0) {
                  <span class="mt-1 px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[9px] font-bold">
                    ▲ +{{ second.rankDelta }}
                  </span>
                }
              </div>
            }

            <!-- Locul #1 (Centru - Cel mai înalt) -->
            @if (podium()[0]; as first) {
              <div
                class="p-3.5 pb-5 rounded-2xl bg-gradient-to-b from-amber-500/15 to-slate-900 border text-center flex flex-col items-center shadow-[0_0_24px_rgba(251,191,36,0.16)]"
                [class]="first.isCurrentUser ? 'border-cyan-400 ring-1 ring-cyan-400/50' : 'border-amber-400/60'">
                <span class="text-sm font-black text-amber-300 mb-1.5">👑 #1</span>
                <div class="w-14 h-14 rounded-2xl flex items-center justify-center font-black text-xl text-white"
                  [class]="avatarRingClass(first.avatarTier)">
                  {{ first.fullName.charAt(0) }}
                </div>
                <div class="text-xs font-extrabold text-white mt-2 truncate w-full">{{ first.fullName.split(' ')[0] }}</div>
                <div class="text-xs font-black text-amber-300 mt-0.5">
                  {{ sortBy() === 'xp' ? (first.weeklyXp | number) + ' XP' : first.symmetryScore + '%' }}
                </div>
                @if (first.equippedBadge) {
                  <div class="mt-1.5">
                    <app-badge-icon [badge]="first.equippedBadge" size="sm"></app-badge-icon>
                  </div>
                }
              </div>
            }

            <!-- Locul #3 (Dreapta) -->
            @if (podium()[2]; as third) {
              <div
                class="p-3 rounded-2xl bg-slate-900 border text-center flex flex-col items-center"
                [class]="third.isCurrentUser ? 'border-emerald-400 ring-1 ring-emerald-400/50 bg-emerald-950/25' : 'border-orange-500/40'">
                <span class="text-xs font-black text-orange-300 mb-1.5">🥉 #3</span>
                <div class="w-11 h-11 rounded-xl flex items-center justify-center font-black text-base text-white"
                  [class]="avatarRingClass(third.avatarTier)">
                  {{ third.fullName.charAt(0) }}
                </div>
                <div class="text-xs font-bold text-white mt-2 truncate w-full">{{ third.fullName.split(' ')[0] }}</div>
                <div class="text-[11px] font-extrabold text-orange-300 mt-0.5">
                  {{ sortBy() === 'xp' ? (third.weeklyXp | number) + ' XP' : third.symmetryScore + '%' }}
                </div>
                @if (third.rankDelta > 0) {
                  <span class="mt-1 px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[9px] font-bold">
                    ▲ +{{ third.rankDelta }}
                  </span>
                }
              </div>
            }
          </section>
        }

        <!-- Clasament Complet -->
        <section class="space-y-2">
          <div class="flex items-center justify-between text-xs text-slate-400 px-1">
            <span class="font-bold uppercase tracking-wider">Toți sportivii publici ({{ lb.entries.length }})</span>
            <span>{{ sortBy() === 'xp' ? 'Ultimele 7 zile' : 'Indice Sym(U)' }}</span>
          </div>

          @for (entry of lb.entries; track entry.userId) {
            <div
              class="p-3 rounded-2xl border flex items-center gap-3 transition"
              [class]="entry.isCurrentUser
                ? 'bg-cyan-950/35 border-cyan-400/70 shadow-[0_0_16px_rgba(34,211,238,0.14)]'
                : 'bg-slate-900 border-slate-800'">
              <!-- Rank + Delta -->
              <div class="w-10 text-center shrink-0">
                <div class="text-sm font-black"
                  [class]="entry.rank === 1 ? 'text-amber-300' : entry.rank === 2 ? 'text-slate-200' : entry.rank === 3 ? 'text-orange-300' : 'text-slate-400'">
                  #{{ entry.rank }}
                </div>
                @if (entry.rankDelta > 0) {
                  <div class="text-[10px] font-extrabold text-emerald-400">▲ +{{ entry.rankDelta }}</div>
                } @else if (entry.rankDelta < 0) {
                  <div class="text-[10px] font-bold text-red-400">▼ {{ entry.rankDelta }}</div>
                }
              </div>

              <!-- Avatar cu ramă cromatică -->
              <div
                class="w-10 h-10 rounded-xl flex items-center justify-center font-extrabold text-sm text-white shrink-0"
                [class]="avatarRingClass(entry.avatarTier)">
                {{ entry.fullName.charAt(0).toUpperCase() }}
              </div>

              <!-- Detalii sportiv -->
              <div class="min-w-0 flex-1">
                <div class="flex items-center gap-1.5">
                  <span class="text-xs font-bold text-white truncate">{{ entry.fullName }}</span>
                  @if (entry.isCurrentUser) {
                    <span class="px-1.5 py-0.5 rounded bg-cyan-500 text-slate-950 text-[9px] font-black uppercase">Tu</span>
                  }
                </div>
                <div class="flex items-center gap-2 text-[10px] text-slate-400 mt-0.5">
                  <span>@{{ entry.username }}</span>
                  <span>·</span>
                  <span>🔥 {{ entry.currentStreak }}</span>
                  <span>·</span>
                  <span>Sym {{ entry.symmetryScore }}%</span>
                </div>
              </div>

              <!-- Insigna echipată -->
              @if (entry.equippedBadge) {
                <div class="shrink-0" [title]="entry.equippedBadge.name">
                  <app-badge-icon [badge]="entry.equippedBadge" size="sm"></app-badge-icon>
                </div>
              }

              <!-- Scor principal -->
              <div class="text-right shrink-0 min-w-[68px]">
                @if (sortBy() === 'xp') {
                  <div class="text-sm font-black text-amber-300">{{ entry.weeklyXp | number }}</div>
                  <div class="text-[10px] text-slate-400">XP / 7z</div>
                } @else {
                  <div class="text-sm font-black text-emerald-400">{{ entry.symmetryScore }}%</div>
                  <div class="text-[10px] text-slate-400">{{ entry.weeklyXp | number }} XP</div>
                }
              </div>
            </div>
          }
        </section>
      }
    </div>
  `,
})
export class LeaderboardComponent implements OnInit {
  private readonly api = inject(ApiService);
  readonly auth = inject(AuthService);

  readonly loading = signal(true);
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
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.api.getLeaderboard(this.sortBy()).subscribe({
      next: (res) => {
        this.data.set(res);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  switchToPublic(): void {
    this.switchingVisibility.set(true);
    this.api.updateVisibility('Public').subscribe({
      next: (user) => {
        this.auth.updateLocalUser(user);
        this.switchingVisibility.set(false);
        this.load();
      },
      error: () => this.switchingVisibility.set(false),
    });
  }

  avatarRingClass(tier: string): string {
    switch (tier) {
      case 'GoldSpartanAura':
        return 'bg-gradient-to-br from-amber-500 to-orange-600 ring-2 ring-amber-400 shadow-[0_0_14px_rgba(251,191,36,0.5)]';
      case 'SilverAthlete':
        return 'bg-gradient-to-br from-slate-500 to-cyan-700 ring-2 ring-cyan-300 shadow-[0_0_10px_rgba(34,211,238,0.35)]';
      default:
        return 'bg-gradient-to-br from-slate-700 to-slate-800 ring-1 ring-slate-600';
    }
  }
}
