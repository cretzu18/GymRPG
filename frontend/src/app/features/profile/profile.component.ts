import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { ProfileDetailDto, ProfileVisibility } from '../../core/models/gymrpg.models';
import { RadarChartComponent } from '../../shared/components/radar-chart.component';
import { BadgeIconComponent } from '../../shared/components/badge-icon.component';

@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [CommonModule, RadarChartComponent, BadgeIconComponent],
  template: `
    <div class="space-y-5 pb-6">
      @if (loading()) {
        <div class="animate-pulse space-y-4">
          <div class="h-28 rounded-2xl bg-slate-900 border border-slate-800"></div>
          <div class="h-72 rounded-2xl bg-slate-900 border border-slate-800"></div>
        </div>
      } @else if (profile(); as p) {
        <!-- Card Avatar + Ramă Cromatică -->
        <section class="p-4 rounded-2xl bg-slate-900 border border-slate-800 flex items-center gap-4">
          <div
            class="w-16 h-16 rounded-2xl flex items-center justify-center text-2xl font-black text-white shrink-0"
            [class]="avatarRingClass(p.user.avatarTier)">
            {{ p.user.fullName.charAt(0).toUpperCase() }}
          </div>
          <div class="min-w-0 flex-1">
            <div class="flex items-center gap-2 flex-wrap">
              <h1 class="text-lg font-extrabold text-white truncate">{{ p.user.fullName }}</h1>
              <span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-800 text-cyan-300">
                {{ avatarTierLabel(p.user.avatarTier) }}
              </span>
            </div>
            <p class="text-xs text-slate-400">@{{ p.user.username }} · {{ p.user.totalXp | number }} XP</p>
            <div class="flex items-center gap-3 mt-1.5 text-[11px]">
              <span class="text-orange-400 font-semibold">🔥 Streak: {{ p.user.currentStreak }}</span>
              <span class="text-slate-400">Record: {{ p.user.bestStreak }}</span>
            </div>
          </div>
        </section>

        <!-- Selector Confidențialitate în 3 Moduri (Secțiunea 3.2) -->
        <section class="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-3">
          <div class="flex items-center justify-between">
            <h2 class="text-xs font-bold uppercase tracking-wider text-slate-300">Confidențialitate & Strategie</h2>
            <span class="text-[11px] font-semibold text-cyan-300">
              {{ p.activeStrategy === 'CompetitiveGamification' ? 'Mod Competitiv' : 'Self-Gamification' }}
            </span>
          </div>

          <div class="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-slate-950 border border-slate-800">
            <button
              type="button"
              (click)="setVisibility('Private')"
              class="py-2 px-1 rounded-lg text-[11px] font-bold transition"
              [class]="p.user.visibilityMode === 'Private'
                ? 'bg-cyan-500 text-slate-950'
                : 'text-slate-400 hover:text-white'">
              🔒 Privat
            </button>
            <button
              type="button"
              (click)="setVisibility('TrainersOnly')"
              class="py-2 px-1 rounded-lg text-[11px] font-bold transition"
              [class]="p.user.visibilityMode === 'TrainersOnly'
                ? 'bg-emerald-500 text-slate-950'
                : 'text-slate-400 hover:text-white'">
              🎯 Antrenori
            </button>
            <button
              type="button"
              (click)="setVisibility('Public')"
              class="py-2 px-1 rounded-lg text-[11px] font-bold transition"
              [class]="p.user.visibilityMode === 'Public'
                ? 'bg-amber-400 text-slate-950'
                : 'text-slate-400 hover:text-white'">
              🏆 Public
            </button>
          </div>

          <p class="text-[11px] text-slate-400 leading-relaxed">
            @switch (p.user.visibilityMode) {
              @case ('Private') {
                Profilul și Diagrama Radar sunt vizibile exclusiv pentru tine. Ești exclus din clasamentele publice.
              }
              @case ('TrainersOnly') {
                Profilul rămâne ascuns față de comunitate, dar antrenorii selectați mai jos pot analiza Diagrama Radar și cronometrul.
              }
              @case ('Public') {
                Profilul participă în Clasamentul Săptămânal de XP și Simetrie Musculară din Arena Competitivă.
              }
            }
          </p>

          <!-- Lista Albă Antrenori Selectați (Scenariul 2) -->
          @if (p.availableTrainers.length > 0 && p.user.visibilityMode !== 'Public') {
            <div class="pt-2 border-t border-slate-800 space-y-2">
              <div class="text-[11px] font-semibold text-slate-300">
                Acces explicit antrenori (Whitelist):
              </div>
              @for (tr of p.availableTrainers; track tr.id) {
                <div class="p-2.5 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between gap-2">
                  <div class="min-w-0">
                    <div class="text-xs font-bold text-white truncate">{{ tr.fullName }}</div>
                    <div class="text-[10px] text-slate-400 truncate">{{ tr.email }}</div>
                  </div>
                  @if (tr.isAuthorized) {
                    <button
                      type="button"
                      (click)="revokeTrainer(tr.id)"
                      class="px-2.5 py-1.5 rounded-lg bg-red-500/15 border border-red-500/40 text-red-300 text-[11px] font-semibold shrink-0">
                      Revocă
                    </button>
                  } @else {
                    <button
                      type="button"
                      (click)="grantTrainer(tr.id)"
                      class="px-2.5 py-1.5 rounded-lg bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-[11px] font-semibold shrink-0">
                      Acordă acces
                    </button>
                  }
                </div>
              }
            </div>
          }
        </section>

        <!-- Diagrama Radar cu 6 Axe (CF7: Nivel Curent vs. Acum 30 de Zile) -->
        <section class="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-3">
          <div class="flex items-center justify-between">
            <div>
              <h2 class="text-xs font-bold uppercase tracking-wider text-slate-300">Diagrama Radar (6 Grupe)</h2>
              <p class="text-[11px] text-slate-400">Auto-competiție: Nivel curent vs. acum 30 de zile</p>
            </div>
            <div class="text-right">
              <div class="text-base font-black" [class]="p.symmetryScore >= 90 ? 'text-amber-300' : p.symmetryScore >= 80 ? 'text-emerald-400' : 'text-cyan-300'">
                {{ p.symmetryScore }}%
              </div>
              <div class="text-[10px] text-slate-400">Simetrie Sym(U)</div>
            </div>
          </div>

          <app-radar-chart [axes]="p.radarAxes" [symmetryScore]="p.symmetryScore"></app-radar-chart>

          <div class="p-2.5 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between text-xs">
            <span class="text-slate-400">Grupă prioritară de recuperat:</span>
            <span class="font-bold text-amber-300">{{ p.weakestMuscleGroup }}</span>
          </div>

          <div class="grid grid-cols-2 gap-2">
            @for (ax of p.radarAxes; track ax.muscleGroupId) {
              <div class="p-2.5 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between text-xs">
                <div>
                  <div class="font-bold text-white">{{ ax.name }}</div>
                  <div class="text-[10px] text-slate-400">{{ ax.totalXp | number }} XP</div>
                </div>
                <span class="px-2 py-0.5 rounded-lg bg-cyan-500/15 text-cyan-300 font-extrabold text-xs">
                  L{{ ax.level }}
                </span>
              </div>
            }
          </div>
        </section>

        <!-- Vitrina de Recompense Simbolice Vizuale (Secțiunea 3.5) -->
        <section class="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-3">
          <div class="flex items-center justify-between">
            <h2 class="text-xs font-bold uppercase tracking-wider text-slate-300">Vitrina de Insigne Simbolice</h2>
            <span class="text-[11px] text-slate-400">
              {{ p.unlockedBadges.length }} / {{ p.unlockedBadges.length + p.lockedBadges.length }} deblocate
            </span>
          </div>

          @if (p.unlockedBadges.length > 0) {
            <div class="space-y-2">
              @for (b of p.unlockedBadges; track b.badgeId) {
                <div class="p-3 rounded-xl bg-slate-950 border flex items-center gap-3"
                  [class]="b.isEquipped ? 'border-amber-400/60 bg-amber-500/5' : 'border-slate-800'">
                  <app-badge-icon [badge]="b" size="md"></app-badge-icon>
                  <div class="min-w-0 flex-1">
                    <div class="text-xs font-bold text-white">{{ b.name }}</div>
                    <div class="text-[11px] text-slate-400">{{ b.description }}</div>
                  </div>
                  @if (b.isEquipped) {
                    <span class="px-2 py-1 rounded-lg bg-amber-400/20 text-amber-300 text-[10px] font-bold shrink-0">
                      Echipată
                    </span>
                  } @else {
                    <button
                      type="button"
                      (click)="equipBadge(b.badgeId)"
                      class="px-2.5 py-1 rounded-lg bg-slate-800 text-slate-200 text-[10px] font-semibold hover:bg-slate-700 shrink-0">
                      Echipează
                    </button>
                  }
                </div>
              }
            </div>
          }

          @if (p.lockedBadges.length > 0) {
            <div class="pt-2 border-t border-slate-800">
              <div class="text-[11px] text-slate-500 mb-2">De deblocat:</div>
              <div class="grid grid-cols-1 gap-2">
                @for (b of p.lockedBadges; track b.badgeId) {
                  <div class="p-2.5 rounded-xl bg-slate-950/60 border border-slate-800/70 flex items-center gap-3">
                    <app-badge-icon [badge]="b" [locked]="true" size="sm"></app-badge-icon>
                    <div class="min-w-0">
                      <div class="text-xs font-semibold text-slate-400">{{ b.name }}</div>
                      <div class="text-[10px] text-slate-500">{{ b.description }}</div>
                    </div>
                  </div>
                }
              </div>
            </div>
          }
        </section>
      }
    </div>
  `,
})
export class ProfileComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);

  readonly loading = signal(true);
  readonly profile = signal<ProfileDetailDto | null>(null);

  ngOnInit(): void {
    this.loadProfile();
  }

  loadProfile(): void {
    this.loading.set(true);
    this.api.getProfileDetail().subscribe({
      next: (res) => {
        this.profile.set(res);
        this.auth.updateLocalUser(res.user);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  setVisibility(mode: ProfileVisibility): void {
    this.api.updateVisibility(mode).subscribe((updatedUser) => {
      this.auth.updateLocalUser(updatedUser);
      this.loadProfile();
    });
  }

  grantTrainer(trainerId: string): void {
    this.api.grantTrainerAccess(trainerId).subscribe(() => this.loadProfile());
  }

  revokeTrainer(trainerId: string): void {
    this.api.revokeTrainerAccess(trainerId).subscribe(() => this.loadProfile());
  }

  equipBadge(badgeId: string): void {
    this.api.equipBadge(badgeId).subscribe(() => this.loadProfile());
  }

  avatarRingClass(tier: string): string {
    switch (tier) {
      case 'GoldSpartanAura':
        return 'bg-gradient-to-br from-amber-500 to-orange-600 ring-2 ring-amber-400 shadow-[0_0_20px_rgba(251,191,36,0.55)]';
      case 'SilverAthlete':
        return 'bg-gradient-to-br from-slate-500 to-cyan-700 ring-2 ring-cyan-300 shadow-[0_0_14px_rgba(34,211,238,0.4)]';
      default:
        return 'bg-gradient-to-br from-slate-700 to-slate-800 ring-1 ring-slate-600';
    }
  }

  avatarTierLabel(tier: string): string {
    switch (tier) {
      case 'GoldSpartanAura':
        return 'Gold Spartan Aura';
      case 'SilverAthlete':
        return 'Silver Athlete';
      default:
        return 'Novice Border';
    }
  }
}
