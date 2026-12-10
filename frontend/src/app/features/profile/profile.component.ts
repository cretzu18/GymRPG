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
    <div class="space-y-5 pb-6 animate-[rise_0.4s_ease_both]">
      @if (loading()) {
        <div class="space-y-4">
          <div class="h-28 skeleton"></div>
          <div class="h-72 skeleton"></div>
        </div>
      } @else if (profile(); as p) {
        <!-- Card Avatar Hexagonal + Ramă Cromatică -->
        <section class="card p-4 grid-texture flex items-center gap-4">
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
                {{ avatarTierLabel(p.user.avatarTier) }}
              </span>
            </div>
            <p class="text-xs text-iron-400 mt-0.5">
              @{{ p.user.username }} · <strong class="text-volt">{{ p.user.totalXp | number }} XP</strong>
            </p>
            <div class="flex items-center gap-3 mt-1.5 text-xs">
              <span class="text-ember-300 font-bold">🔥 Streak {{ p.user.currentStreak }}</span>
              <span class="text-iron-400">Record: {{ p.user.bestStreak }}</span>
            </div>
          </div>
        </section>

        <!-- Selector Confidențialitate în 3 Moduri (Secțiunea 3.2) -->
        <section class="card p-4 space-y-3">
          <div class="flex items-center justify-between gap-2">
            <h2 class="eyebrow text-iron-300">Confidențialitate & Strategie</h2>
            <span class="chip" [class]="p.activeStrategy === 'CompetitiveGamification' ? 'chip-gold' : 'chip-volt'">
              {{ p.activeStrategy === 'CompetitiveGamification' ? 'Mod Competitiv' : 'Self-Gamification' }}
            </span>
          </div>

          <div class="segment grid-cols-3">
            <button
              type="button"
              (click)="setVisibility('Private')"
              [class.on]="p.user.visibilityMode === 'Private'">
              🔒 Privat
            </button>
            <button
              type="button"
              (click)="setVisibility('TrainersOnly')"
              [class.on]="p.user.visibilityMode === 'TrainersOnly'">
              🎯 Antrenori
            </button>
            <button
              type="button"
              (click)="setVisibility('Public')"
              [class.on]="p.user.visibilityMode === 'Public'">
              🏆 Public
            </button>
          </div>

          <p class="text-xs text-iron-400 leading-relaxed">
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

          <!-- Whitelist Antrenori Selectați (Scenariul 2) -->
          @if (p.availableTrainers.length > 0 && p.user.visibilityMode !== 'Public') {
            <div class="pt-3 border-t border-iron-800 space-y-2">
              <div class="eyebrow text-ice">Acces explicit antrenori (Whitelist)</div>
              @for (tr of p.availableTrainers; track tr.id) {
                <div class="card-inset p-3 flex items-center justify-between gap-2">
                  <div class="min-w-0">
                    <div class="text-sm font-bold text-white truncate">{{ tr.fullName }}</div>
                    <div class="text-[11px] text-iron-400 truncate">{{ tr.email }}</div>
                  </div>
                  @if (tr.isAuthorized) {
                    <button
                      type="button"
                      (click)="revokeTrainer(tr.id)"
                      class="btn btn-danger px-3 py-1.5 text-xs shrink-0">
                      Revocă
                    </button>
                  } @else {
                    <button
                      type="button"
                      (click)="grantTrainer(tr.id)"
                      class="btn btn-volt px-3 py-1.5 text-xs shrink-0">
                      Acordă acces
                    </button>
                  }
                </div>
              }
            </div>
          }
        </section>

        <!-- Diagrama Radar 6 Axe (CF7: Nivel Curent vs. Acum 30 de Zile) -->
        <section class="card p-4 space-y-3.5">
          <div class="flex items-start justify-between gap-2">
            <div>
              <h2 class="eyebrow text-iron-300">Diagrama Radar (6 Grupe)</h2>
              <p class="text-xs text-iron-400 mt-0.5">Auto-competiție: Nivel curent vs. acum 30 de zile</p>
            </div>
            <div class="text-right shrink-0">
              <div class="num text-3xl"
                [class]="p.symmetryScore >= 90 ? 'text-gold' : p.symmetryScore >= 80 ? 'text-volt' : 'text-ember'">
                {{ p.symmetryScore }}%
              </div>
              <div class="eyebrow text-[9px]">Simetrie Sym(U)</div>
            </div>
          </div>

          <app-radar-chart [axes]="p.radarAxes" [symmetryScore]="p.symmetryScore"></app-radar-chart>

          <div class="card-inset p-3 flex items-center justify-between text-xs">
            <span class="text-iron-400">Grupă prioritară de recuperat:</span>
            <span class="chip chip-ember">{{ p.weakestMuscleGroup }}</span>
          </div>

          <div class="grid grid-cols-2 gap-2">
            @for (ax of p.radarAxes; track ax.muscleGroupId) {
              <div class="card-inset p-2.5 flex items-center justify-between gap-2"
                [class]="ax.name === p.weakestMuscleGroup ? '!border-ember/50' : ''">
                <div class="min-w-0">
                  <div class="text-xs font-bold text-white truncate">{{ ax.name }}</div>
                  <div class="text-[10px] text-iron-400">{{ ax.totalXp | number }} XP</div>
                </div>
                <span class="num text-xl" [class]="ax.name === p.weakestMuscleGroup ? 'text-ember' : 'text-volt'">
                  L{{ ax.level }}
                </span>
              </div>
            }
          </div>
        </section>

        <!-- Vitrina de Insigne Simbolice -->
        <section class="card p-4 space-y-3">
          <div class="flex items-center justify-between">
            <h2 class="eyebrow text-iron-300">Vitrina de Insigne</h2>
            <span class="chip chip-volt">
              {{ p.unlockedBadges.length }} / {{ p.unlockedBadges.length + p.lockedBadges.length }}
            </span>
          </div>

          @if (p.unlockedBadges.length > 0) {
            <div class="space-y-2">
              @for (b of p.unlockedBadges; track b.badgeId) {
                <div class="card-inset p-3 flex items-center gap-3"
                  [class]="b.isEquipped ? '!border-gold/60 bg-gold/5' : ''">
                  <app-badge-icon [badge]="b" size="md"></app-badge-icon>
                  <div class="min-w-0 flex-1">
                    <div class="text-xs font-bold text-white">{{ b.name }}</div>
                    <div class="text-[11px] text-iron-400">{{ b.description }}</div>
                  </div>
                  @if (b.isEquipped) {
                    <span class="chip chip-gold shrink-0">Echipată</span>
                  } @else {
                    <button
                      type="button"
                      (click)="equipBadge(b.badgeId)"
                      class="btn btn-ghost px-2.5 py-1.5 text-[11px] shrink-0">
                      Echipează
                    </button>
                  }
                </div>
              }
            </div>
          }

          @if (p.lockedBadges.length > 0) {
            <div class="pt-2.5 border-t border-iron-800 space-y-2">
              <div class="eyebrow">De deblocat</div>
              @for (b of p.lockedBadges; track b.badgeId) {
                <div class="card-inset p-2.5 flex items-center gap-3 opacity-75">
                  <app-badge-icon [badge]="b" [locked]="true" size="sm"></app-badge-icon>
                  <div class="min-w-0">
                    <div class="text-xs font-semibold text-iron-300">{{ b.name }}</div>
                    <div class="text-[10px] text-iron-500">{{ b.description }}</div>
                  </div>
                </div>
              }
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

  avatarTierLabel(tier: string): string {
    switch (tier) {
      case 'GoldSpartanAura':
        return 'Gold Spartan';
      case 'SilverAthlete':
        return 'Silver Athlete';
      default:
        return 'Novice';
    }
  }
}
