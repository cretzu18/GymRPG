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
    <div class="space-y-4 pb-6">
      <!-- Dacă nu este selectat un sportiv: Lista Clienților & Căutare -->
      @if (!selectedDetail()) {
        <section class="p-4 rounded-2xl bg-gradient-to-br from-slate-900 via-slate-900 to-emerald-950/35 border border-emerald-500/30">
          <div class="flex items-start justify-between gap-2">
            <div>
              <span class="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-500/15 text-emerald-300 border border-emerald-500/40">
                Portal Antrenor (Read-Only)
              </span>
              <h1 class="text-lg font-extrabold text-white mt-1.5">Monitorizare Sportivi</h1>
              <p class="text-xs text-slate-400 mt-0.5">
                Analizează obiectiv frecvența, respectarea cronometrului și echilibrul pe Diagrama Radar.
              </p>
            </div>
            <span class="text-2xl">🎯</span>
          </div>

          <!-- Căutare + Filtru Acces -->
          <div class="mt-3.5 space-y-2.5">
            <div class="flex gap-2">
              <input
                [(ngModel)]="searchTerm"
                (keyup.enter)="loadAthletes()"
                placeholder="Caută sportiv după nume sau username..."
                class="flex-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:border-emerald-500 focus:outline-none" />
              <button
                type="button"
                (click)="loadAthletes()"
                class="px-3.5 py-2 rounded-xl bg-emerald-500 text-slate-950 font-bold text-xs">
                Caută
              </button>
            </div>

            <div class="grid grid-cols-3 gap-1 p-1 rounded-xl bg-slate-950 border border-slate-800">
              <button
                type="button"
                (click)="accessFilter.set('all')"
                class="py-1.5 rounded-lg text-[11px] font-bold transition"
                [class]="accessFilter() === 'all' ? 'bg-slate-800 text-white' : 'text-slate-400'">
                Toți ({{ athletes().length }})
              </button>
              <button
                type="button"
                (click)="accessFilter.set('whitelist')"
                class="py-1.5 rounded-lg text-[11px] font-bold transition"
                [class]="accessFilter() === 'whitelist' ? 'bg-emerald-500 text-slate-950' : 'text-slate-400'">
                Whitelist ({{ whitelistCount() }})
              </button>
              <button
                type="button"
                (click)="accessFilter.set('public')"
                class="py-1.5 rounded-lg text-[11px] font-bold transition"
                [class]="accessFilter() === 'public' ? 'bg-amber-400 text-slate-950' : 'text-slate-400'">
                Publici ({{ publicCount() }})
              </button>
            </div>
          </div>
        </section>

        @if (errorMsg()) {
          <div class="p-3.5 rounded-xl bg-red-500/15 border border-red-500/40 text-red-200 text-xs">
            🚫 {{ errorMsg() }}
          </div>
        }

        @if (loadingList()) {
          <div class="animate-pulse space-y-3">
            <div class="h-24 rounded-2xl bg-slate-900 border border-slate-800"></div>
            <div class="h-24 rounded-2xl bg-slate-900 border border-slate-800"></div>
          </div>
        } @else if (filteredAthletes().length === 0) {
          <div class="p-6 rounded-2xl bg-slate-900 border border-slate-800 text-center space-y-2">
            <div class="text-2xl">🔒</div>
            <div class="text-sm font-bold text-white">Niciun sportiv găsit pentru acest filtru</div>
            <p class="text-xs text-slate-400">
              Sportivii cu profil Privat devin vizibili aici doar după ce îți acordă explicit acces (Whitelist) din Profilul lor.
            </p>
          </div>
        } @else {
          <div class="space-y-2.5">
            @for (ath of filteredAthletes(); track ath.athleteId) {
              <button
                type="button"
                (click)="openDiagnostic(ath.athleteId)"
                class="w-full text-left p-4 rounded-2xl bg-slate-900 border transition hover:border-emerald-500/50"
                [class]="ath.accessSource.startsWith('Acces explicit')
                  ? 'border-emerald-500/40 bg-emerald-950/15'
                  : 'border-slate-800'">
                <div class="flex items-start justify-between gap-2">
                  <div class="min-w-0">
                    <div class="flex items-center gap-2 flex-wrap">
                      <span class="text-sm font-extrabold text-white">{{ ath.fullName }}</span>
                      <span class="px-2 py-0.5 rounded-full text-[10px] font-bold"
                        [class]="ath.accessSource.startsWith('Acces explicit')
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                          : 'bg-amber-500/15 text-amber-300 border border-amber-500/30'">
                        {{ ath.accessSource }}
                      </span>
                    </div>
                    <div class="text-[11px] text-slate-400 mt-0.5">
                      @{{ ath.username }} · {{ ath.sessionsLast30Days }} sesiuni / 30z · 🔥 {{ ath.currentStreak }}
                    </div>
                  </div>
                  <span class="text-slate-400 text-sm">→</span>
                </div>

                <div class="grid grid-cols-3 gap-2 mt-3">
                  <div class="p-2 rounded-xl bg-slate-950/80 border border-slate-800/80 text-center">
                    <div class="text-xs font-extrabold" [class]="ath.symmetryScore < 80 ? 'text-amber-300' : 'text-emerald-400'">
                      {{ ath.symmetryScore }}%
                    </div>
                    <div class="text-[9px] text-slate-400">Simetrie</div>
                  </div>
                  <div class="p-2 rounded-xl bg-slate-950/80 border border-slate-800/80 text-center">
                    <div class="text-xs font-extrabold" [class]="ath.averageTimerCompliance < 80 ? 'text-red-300' : 'text-cyan-300'">
                      {{ ath.averageTimerCompliance }}%
                    </div>
                    <div class="text-[9px] text-slate-400">Cronometru</div>
                  </div>
                  <div class="p-2 rounded-xl bg-slate-950/80 border border-slate-800/80 text-center">
                    <div class="text-xs font-extrabold text-rose-300 truncate">{{ ath.weakestMuscleGroup }}</div>
                    <div class="text-[9px] text-slate-400">Neglijat</div>
                  </div>
                </div>
              </button>
            }
          </div>
        }
      } @else if (selectedDetail(); as det) {
        <!-- Vedere Detaliată Diagnostic Sportiv (Ecran 6 - Scenariul 2) -->
        <div class="flex items-center justify-between gap-2">
          <button
            type="button"
            (click)="selectedDetail.set(null)"
            class="px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-800 text-xs font-semibold text-slate-300 hover:text-white">
            ← Înapoi la listă
          </button>
          <button
            type="button"
            (click)="openDiagnostic(det.athleteId)"
            class="px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-800 text-xs font-semibold text-emerald-300">
            ↻ Reîmprospătează
          </button>
        </div>

        <!-- Header Sportiv -->
        <section class="p-4 rounded-2xl bg-slate-900 border border-emerald-500/35">
          <div class="flex items-center justify-between gap-3">
            <div>
              <span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                {{ det.accessSource }}
              </span>
              <h1 class="text-lg font-extrabold text-white mt-1.5">{{ det.fullName }}</h1>
              <p class="text-xs text-slate-400">@{{ det.username }} · {{ det.totalXp | number }} XP · 🔥 Streak {{ det.currentStreak }}</p>
            </div>
          </div>

          <!-- Notă Diagnostic Automat -->
          <div class="mt-3.5 p-3 rounded-xl bg-amber-500/10 border border-amber-500/40">
            <div class="text-[10px] font-extrabold uppercase tracking-wider text-amber-300 mb-1">
              📋 Diagnostic Obiectiv (Date reale din sală)
            </div>
            <p class="text-xs text-amber-100/90 leading-relaxed">{{ det.diagnosticNote }}</p>
          </div>

          <div class="grid grid-cols-3 gap-2 mt-3">
            <div class="p-2.5 rounded-xl bg-slate-950 border border-slate-800 text-center">
              <div class="text-base font-black text-white">{{ det.sessionsLast30Days }}</div>
              <div class="text-[10px] text-slate-400">Sesiuni / 30z</div>
            </div>
            <div class="p-2.5 rounded-xl bg-slate-950 border border-slate-800 text-center">
              <div class="text-base font-black" [class]="det.averageTimerCompliance < 80 ? 'text-red-400' : 'text-cyan-300'">
                {{ det.averageTimerCompliance }}%
              </div>
              <div class="text-[10px] text-slate-400">Cronometru</div>
            </div>
            <div class="p-2.5 rounded-xl bg-slate-950 border border-slate-800 text-center">
              <div class="text-base font-black" [class]="det.symmetryScore < 80 ? 'text-amber-300' : 'text-emerald-400'">
                {{ det.symmetryScore }}%
              </div>
              <div class="text-[10px] text-slate-400">Simetrie Radar</div>
            </div>
          </div>
        </section>

        <!-- Diagrama Radar Curent vs. 30 zile -->
        <section class="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-3">
          <div class="flex items-center justify-between">
            <div>
              <h2 class="text-xs font-bold uppercase tracking-wider text-slate-300">Diagrama Radar (Curent vs. 30 zile)</h2>
              <p class="text-[11px] text-slate-400">Identificarea grupelor musculare neglijate</p>
            </div>
            <span class="px-2.5 py-1 rounded-lg bg-rose-500/15 border border-rose-500/40 text-rose-300 text-[11px] font-bold">
              Focus: {{ det.weakestMuscleGroup }}
            </span>
          </div>

          <app-radar-chart [axes]="det.radarAxes" [symmetryScore]="det.symmetryScore"></app-radar-chart>

          <div class="grid grid-cols-2 gap-2">
            @for (ax of det.radarAxes; track ax.muscleGroupId) {
              <div class="p-2.5 rounded-xl bg-slate-950 border flex items-center justify-between text-xs"
                [class]="ax.name === det.weakestMuscleGroup ? 'border-rose-500/50 bg-rose-950/20' : 'border-slate-800'">
                <div>
                  <div class="font-bold text-white">{{ ax.name }}</div>
                  <div class="text-[10px] text-slate-400">{{ ax.totalXp | number }} XP</div>
                </div>
                <span class="font-extrabold" [class]="ax.name === det.weakestMuscleGroup ? 'text-rose-300' : 'text-cyan-300'">
                  L{{ ax.level }}
                </span>
              </div>
            }
          </div>
        </section>

        <!-- Misiunile Personale ale Sportivului -->
        @if (det.activeQuests.length > 0) {
          <section class="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-2.5">
            <h2 class="text-xs font-bold uppercase tracking-wider text-slate-300">Misiuni Personale Setate de Sportiv</h2>
            @for (q of det.activeQuests; track q.id) {
              <div class="p-3 rounded-xl bg-slate-950 border border-slate-800">
                <div class="flex items-center justify-between gap-2 text-xs">
                  <span class="font-bold text-white">{{ q.title }}</span>
                  <span class="text-[10px] font-bold" [class]="q.isCompleted ? 'text-emerald-400' : 'text-cyan-300'">
                    {{ q.isCompleted ? '✓ Complet' : q.progressPercent + '%' }}
                  </span>
                </div>
                <div class="h-1.5 rounded-full bg-slate-800 mt-2 overflow-hidden">
                  <div class="h-full bg-emerald-400 rounded-full" [style.width.%]="q.progressPercent"></div>
                </div>
              </div>
            }
          </section>
        }

        <!-- Istoric Sesiuni & Complianță Cronometru -->
        <section class="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-2">
          <h2 class="text-xs font-bold uppercase tracking-wider text-slate-300">Istoric Real Sesiuni (Ultimele 30 zile)</h2>
          @if (det.recentSessions.length === 0) {
            <p class="text-xs text-slate-500">Nicio sesiune înregistrată în ultimele 30 de zile.</p>
          } @else {
            @for (s of det.recentSessions; track s.id) {
              <div class="p-3 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between gap-2 text-xs">
                <div class="min-w-0">
                  <div class="font-bold text-white truncate">{{ s.name }}</div>
                  <div class="text-[10px] text-slate-400 mt-0.5">
                    {{ s.completedAtUtc | date: 'dd MMM yyyy, HH:mm' }} · {{ s.setsCount }} serii · Simetrie {{ s.symmetrySnapshot }}%
                  </div>
                </div>
                <div class="text-right shrink-0">
                  <div class="font-bold" [class]="s.timerCompliance < 80 ? 'text-red-300' : 'text-emerald-400'">
                    ⏱ {{ s.timerCompliance }}%
                  </div>
                  <div class="text-[10px] text-cyan-300">+{{ s.xpEarned }} XP</div>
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
