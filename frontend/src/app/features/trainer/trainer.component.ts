import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import {
  TrainerAthleteDetailDto,
  TrainerAthleteListItemDto,
} from '../../core/models/gymrpg.models';
import { RadarChartComponent } from '../../shared/components/radar-chart.component';

@Component({
  selector: 'app-trainer',
  standalone: true,
  imports: [CommonModule, FormsModule, RadarChartComponent],
  template: `
    <div class="space-y-4 pb-6 animate-[rise_0.4s_ease_both]">
      @if (!selectedDetail()) {
        <!-- Header Portal Antrenor -->
        <section class="card overflow-hidden">
          <div class="h-1 w-full bg-gradient-to-r from-ice via-volt to-ice"></div>
          <div class="p-4 grid-texture space-y-3.5">
            <div class="flex items-start justify-between gap-2">
              <div>
                <span class="chip chip-ice">🎯 Portal Antrenor · Read-Only</span>
                <h1 class="display text-3xl text-white mt-2">Monitorizare Sportivi</h1>
                <p class="text-xs text-iron-400 mt-0.5">
                  Analizează obiectiv frecvența, respectarea cronometrului și echilibrul pe Diagrama Radar.
                </p>
              </div>
            </div>

            <div class="flex gap-2">
              <input
                [(ngModel)]="searchTerm"
                (keyup.enter)="loadAthletes()"
                placeholder="Caută sportiv după nume sau username..."
                class="field !py-2.5 text-xs flex-1" />
              <button type="button" (click)="loadAthletes()" class="btn btn-volt px-4 text-xs shrink-0">
                Caută
              </button>
            </div>

            <div class="segment grid-cols-3">
              <button type="button" (click)="accessFilter.set('all')" [class.on]="accessFilter() === 'all'">
                Toți ({{ athletes().length }})
              </button>
              <button type="button" (click)="accessFilter.set('whitelist')" [class.on]="accessFilter() === 'whitelist'">
                Whitelist ({{ whitelistCount() }})
              </button>
              <button type="button" (click)="accessFilter.set('public')" [class.on]="accessFilter() === 'public'">
                Publici ({{ publicCount() }})
              </button>
            </div>
          </div>
        </section>

        @if (errorMsg()) {
          <div class="p-3.5 rounded-2xl bg-blood/15 border border-blood/50 text-rose-200 text-xs font-medium">
            🚫 {{ errorMsg() }}
          </div>
        }

        @if (loadingList()) {
          <div class="space-y-3">
            <div class="h-28 skeleton"></div>
            <div class="h-28 skeleton"></div>
          </div>
        } @else if (filteredAthletes().length === 0) {
          <div class="card p-6 text-center space-y-2">
            <div class="text-3xl">🔒</div>
            <div class="display text-xl text-white">Niciun sportiv găsit</div>
            <p class="text-xs text-iron-400">
              Sportivii cu profil Privat devin vizibili aici doar după ce îți acordă explicit acces (Whitelist) din Profilul lor.
            </p>
          </div>
        } @else {
          <div class="space-y-2.5">
            @for (ath of filteredAthletes(); track ath.athleteId) {
              <button
                type="button"
                (click)="openDiagnostic(ath.athleteId)"
                class="card w-full text-left p-4 hover:border-volt/60 transition group"
                [class]="ath.accessSource.startsWith('Acces explicit') ? '!border-ice/50' : ''">
                <div class="flex items-start justify-between gap-2">
                  <div class="min-w-0">
                    <div class="flex items-center gap-2 flex-wrap">
                      <span class="display text-xl text-white group-hover:text-volt transition">{{ ath.fullName }}</span>
                      <span class="chip" [class]="ath.accessSource.startsWith('Acces explicit') ? 'chip-ice' : 'chip-gold'">
                        {{ ath.accessSource }}
                      </span>
                    </div>
                    <div class="text-xs text-iron-400 mt-1">
                      @{{ ath.username }} · {{ ath.sessionsLast30Days }} sesiuni / 30z · 🔥 {{ ath.currentStreak }}
                    </div>
                  </div>
                  <span class="text-iron-400 group-hover:text-volt text-base font-bold">→</span>
                </div>

                <div class="grid grid-cols-3 gap-2 mt-3">
                  <div class="card-inset p-2 text-center">
                    <div class="num text-xl" [class]="ath.symmetryScore < 80 ? 'text-gold' : 'text-volt'">
                      {{ ath.symmetryScore }}%
                    </div>
                    <div class="eyebrow text-[8px] mt-0.5">Simetrie</div>
                  </div>
                  <div class="card-inset p-2 text-center">
                    <div class="num text-xl" [class]="ath.averageTimerCompliance < 80 ? 'text-blood' : 'text-ice'">
                      {{ ath.averageTimerCompliance }}%
                    </div>
                    <div class="eyebrow text-[8px] mt-0.5">Cronometru</div>
                  </div>
                  <div class="card-inset p-2 text-center">
                    <div class="font-display font-extrabold uppercase text-sm text-ember-300 truncate leading-tight pt-0.5">
                      {{ ath.weakestMuscleGroup }}
                    </div>
                    <div class="eyebrow text-[8px] mt-0.5">Neglijat</div>
                  </div>
                </div>
              </button>
            }
          </div>
        }
      } @else if (selectedDetail(); as det) {
        <!-- Vedere Detaliată Diagnostic Sportiv (Ecran 6 - Scenariul 2) -->
        <div class="flex items-center justify-between gap-2">
          <button type="button" (click)="selectedDetail.set(null)" class="btn btn-ghost px-3 py-1.5 text-xs">
            ← Înapoi la listă
          </button>
          <button type="button" (click)="openDiagnostic(det.athleteId)" class="btn btn-ghost !text-volt px-3 py-1.5 text-xs">
            ↻ Reîmprospătează
          </button>
        </div>

        <!-- Header Sportiv & Diagnostic Obiectiv -->
        <section class="card p-4 !border-ice/40 space-y-3.5">
          <div>
            <span class="chip chip-ice">{{ det.accessSource }}</span>
            <h1 class="display text-3xl text-white mt-2">{{ det.fullName }}</h1>
            <p class="text-xs text-iron-400 mt-0.5">
              @{{ det.username }} · <strong class="text-volt">{{ det.totalXp | number }} XP</strong> · 🔥 Streak {{ det.currentStreak }}
            </p>
          </div>

          <div class="p-3.5 rounded-2xl bg-ember/10 border border-ember/45">
            <div class="eyebrow text-ember-300 mb-1">📋 Diagnostic Obiectiv (Date reale din sală)</div>
            <p class="text-xs text-iron-200 leading-relaxed">{{ det.diagnosticNote }}</p>
          </div>

          <div class="grid grid-cols-3 gap-2">
            <div class="card-inset p-2.5 text-center">
              <div class="num text-2xl text-white">{{ det.sessionsLast30Days }}</div>
              <div class="eyebrow text-[9px] mt-0.5">Sesiuni / 30z</div>
            </div>
            <div class="card-inset p-2.5 text-center">
              <div class="num text-2xl" [class]="det.averageTimerCompliance < 80 ? 'text-blood' : 'text-ice'">
                {{ det.averageTimerCompliance }}%
              </div>
              <div class="eyebrow text-[9px] mt-0.5">Cronometru</div>
            </div>
            <div class="card-inset p-2.5 text-center">
              <div class="num text-2xl" [class]="det.symmetryScore < 80 ? 'text-gold' : 'text-volt'">
                {{ det.symmetryScore }}%
              </div>
              <div class="eyebrow text-[9px] mt-0.5">Simetrie</div>
            </div>
          </div>
        </section>

        <!-- Diagrama Radar Curent vs. 30 zile -->
        <section class="card p-4 space-y-3">
          <div class="flex items-start justify-between gap-2">
            <div>
              <h2 class="eyebrow text-iron-300">Diagrama Radar (Curent vs. 30 zile)</h2>
              <p class="text-xs text-iron-400 mt-0.5">Identificarea grupelor musculare neglijate</p>
            </div>
            <span class="chip chip-blood shrink-0">Focus: {{ det.weakestMuscleGroup }}</span>
          </div>

          <app-radar-chart [axes]="det.radarAxes" [symmetryScore]="det.symmetryScore"></app-radar-chart>

          <div class="grid grid-cols-2 gap-2">
            @for (ax of det.radarAxes; track ax.muscleGroupId) {
              <div class="card-inset p-2.5 flex items-center justify-between"
                [class]="ax.name === det.weakestMuscleGroup ? '!border-blood/60 bg-blood/5' : ''">
                <div>
                  <div class="text-xs font-bold text-white">{{ ax.name }}</div>
                  <div class="text-[10px] text-iron-400">{{ ax.totalXp | number }} XP</div>
                </div>
                <span class="num text-xl" [class]="ax.name === det.weakestMuscleGroup ? 'text-blood' : 'text-volt'">
                  L{{ ax.level }}
                </span>
              </div>
            }
          </div>
        </section>

        <!-- Misiunile Personale ale Sportivului -->
        @if (det.activeQuests.length > 0) {
          <section class="card p-4 space-y-2.5">
            <h2 class="eyebrow text-iron-300">Misiuni Setate de Sportiv</h2>
            @for (q of det.activeQuests; track q.id) {
              <div class="card-inset p-3">
                <div class="flex items-center justify-between gap-2 text-xs">
                  <span class="font-bold text-white">{{ q.title }}</span>
                  <span class="chip" [class]="q.isCompleted ? 'chip-volt' : 'chip-ice'">
                    {{ q.isCompleted ? '✓ Complet' : q.progressPercent + '%' }}
                  </span>
                </div>
                <div class="bar mt-2">
                  <span [style.width.%]="q.progressPercent"></span>
                </div>
              </div>
            }
          </section>
        }

        <!-- Istoric Real Sesiuni -->
        <section class="card p-4 space-y-2">
          <h2 class="eyebrow text-iron-300">Istoric Real Sesiuni (Ultimele 30 zile)</h2>
          @if (det.recentSessions.length === 0) {
            <p class="text-xs text-iron-500">Nicio sesiune înregistrată în ultimele 30 de zile.</p>
          } @else {
            @for (s of det.recentSessions; track s.id) {
              <div class="card-inset p-3 flex items-center justify-between gap-2 text-xs">
                <div class="min-w-0">
                  <div class="font-bold text-white truncate">{{ s.name }}</div>
                  <div class="text-[11px] text-iron-400 mt-0.5">
                    {{ s.completedAtUtc | date: 'dd MMM yyyy, HH:mm' }} · {{ s.setsCount }} serii · Sym {{ s.symmetrySnapshot }}%
                  </div>
                </div>
                <div class="text-right shrink-0">
                  <div class="font-bold" [class]="s.timerCompliance < 80 ? 'text-blood' : 'text-volt'">
                    ⏱ {{ s.timerCompliance }}%
                  </div>
                  <div class="num text-sm text-ice">+{{ s.xpEarned }} XP</div>
                </div>
              </div>
            }
          }
        </section>
      }
    </div>
  `,
})
export class TrainerComponent implements OnInit {
  private readonly api = inject(ApiService);
  readonly auth = inject(AuthService);

  readonly loadingList = signal(true);
  readonly loadingDetail = signal(false);
  readonly athletes = signal<TrainerAthleteListItemDto[]>([]);
  readonly selectedDetail = signal<TrainerAthleteDetailDto | null>(null);
  readonly accessFilter = signal<'all' | 'whitelist' | 'public'>('all');
  readonly errorMsg = signal('');

  searchTerm = '';

  readonly whitelistCount = computed(
    () => this.athletes().filter((a) => a.accessSource.startsWith('Acces explicit')).length
  );

  readonly publicCount = computed(
    () => this.athletes().filter((a) => !a.accessSource.startsWith('Acces explicit')).length
  );

  readonly filteredAthletes = computed(() => {
    const mode = this.accessFilter();
    const list = this.athletes();
    if (mode === 'whitelist') return list.filter((a) => a.accessSource.startsWith('Acces explicit'));
    if (mode === 'public') return list.filter((a) => !a.accessSource.startsWith('Acces explicit'));
    return list;
  });

  ngOnInit(): void {
    this.loadAthletes();
  }

  loadAthletes(): void {
    this.loadingList.set(true);
    this.errorMsg.set('');
    this.api.getTrainerAthletes(this.searchTerm).subscribe({
      next: (list) => {
        this.athletes.set(list);
        this.loadingList.set(false);
      },
      error: (err) => {
        this.loadingList.set(false);
        this.errorMsg.set(err?.error?.detail ?? 'Nu s-a putut încărca lista sportivilor.');
      },
    });
  }

  openDiagnostic(athleteId: string): void {
    this.loadingDetail.set(true);
    this.errorMsg.set('');
    this.api.getTrainerAthleteDiagnostic(athleteId).subscribe({
      next: (det) => {
        this.selectedDetail.set(det);
        this.loadingDetail.set(false);
      },
      error: (err) => {
        this.loadingDetail.set(false);
        this.errorMsg.set(
          err?.status === 403
            ? err?.error?.detail ?? 'HTTP 403 Forbidden: Profil privat fără autorizare în Whitelist.'
            : err?.error?.detail ?? 'Nu s-a putut încărca diagnosticul sportivului.'
        );
      },
    });
  }
}
