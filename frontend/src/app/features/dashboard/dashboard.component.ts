import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { OfflineWorkoutStore } from '../../core/services/offline-workout.store';
import {
  DashboardDto,
  ExerciseDto,
  MuscleGroupDto,
  QuestType,
} from '../../core/models/gymrpg.models';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    <div class="space-y-5 pb-4">
      @if (loading()) {
        <div class="animate-pulse space-y-4">
          <div class="h-32 rounded-2xl bg-slate-900 border border-slate-800"></div>
          <div class="h-44 rounded-2xl bg-slate-900 border border-slate-800"></div>
        </div>
      } @else if (data(); as d) {
        <!-- Hero Card: RPG Level, Streak & Strategy -->
        <section class="rounded-2xl p-4 bg-gradient-to-br from-slate-900 via-slate-900 to-cyan-950/40 border border-slate-800 shadow-lg">
          <div class="flex items-start justify-between gap-3">
            <div>
              <div class="flex items-center gap-2">
                <span class="px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider"
                  [class]="d.user.visibilityMode === 'Public'
                    ? 'bg-amber-500/15 text-amber-300 border border-amber-500/40'
                    : d.user.visibilityMode === 'TrainersOnly'
                      ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/40'
                      : 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/40'">
                  {{ d.activeStrategy === 'CompetitiveGamification' ? 'Mod Competitiv' : 'Self-Gamification' }}
                </span>
                <span class="text-[11px] text-slate-400">
                  {{ visibilityLabel(d.user.visibilityMode) }}
                </span>
              </div>
              <h1 class="text-xl font-bold text-white mt-1.5">Salut, {{ d.user.fullName.split(' ')[0] }}!</h1>
              <p class="text-xs text-slate-400">Nivel mediu RPG {{ d.averageLevel }} · {{ d.user.totalXp | number }} XP total</p>
            </div>

            <!-- Streak Pill -->
            <div class="flex flex-col items-center px-3 py-2 rounded-xl bg-orange-500/10 border border-orange-500/30">
              <span class="text-lg font-extrabold text-orange-400 leading-none">🔥 {{ d.user.currentStreak }}</span>
              <span class="text-[10px] text-orange-200/80 mt-0.5">Streak</span>
            </div>
          </div>

          <div class="grid grid-cols-3 gap-2 mt-4">
            <div class="p-2.5 rounded-xl bg-slate-950/70 border border-slate-800/80 text-center">
              <div class="text-sm font-bold" [class]="d.symmetryScore >= 85 ? 'text-emerald-400' : 'text-amber-300'">
                {{ d.symmetryScore }}%
              </div>
              <div class="text-[10px] text-slate-400">Simetrie Radar</div>
            </div>
            <div class="p-2.5 rounded-xl bg-slate-950/70 border border-slate-800/80 text-center">
              <div class="text-sm font-bold text-cyan-300">{{ d.averageTimerCompliance }}%</div>
              <div class="text-[10px] text-slate-400">Cronometru 30z</div>
            </div>
            <div class="p-2.5 rounded-xl bg-slate-950/70 border border-slate-800/80 text-center">
              @if (d.currentWeeklyRank) {
                <div class="text-sm font-bold text-amber-300">#{{ d.currentWeeklyRank }}</div>
                <div class="text-[10px] text-slate-400">
                  {{ d.pointsToNextRank ? '-' + d.pointsToNextRank + ' XP' : 'Lider Arena' }}
                </div>
              } @else {
                <div class="text-sm font-bold text-slate-200">{{ d.sessionsLast30Days }}</div>
                <div class="text-[10px] text-slate-400">Sesiuni / 30z</div>
              }
            </div>
          </div>
        </section>

        <!-- Banner Draft Activ în localStorage (CNF4) -->
        @if (hasActiveDraft()) {
          <section class="p-3.5 rounded-2xl bg-cyan-500/10 border border-cyan-500/40 flex items-center justify-between gap-3">
            <div>
              <div class="text-xs font-bold text-cyan-300">Antrenament activ salvat local</div>
              <div class="text-[11px] text-slate-300">Poți relua imediat sesiunea de unde ai rămas.</div>
            </div>
            <a routerLink="/workout" class="px-3.5 py-2 rounded-xl bg-cyan-500 text-slate-950 text-xs font-bold shrink-0">
              Reia acum
            </a>
          </section>
        }

        <!-- Banner Coadă Sincronizare Offline -->
        @if (offlineStore.pendingCount() > 0) {
          <section class="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/40 flex items-center justify-between gap-3">
            <div>
              <div class="text-xs font-bold text-amber-300">
                {{ offlineStore.pendingCount() }} sesiune(i) în așteptarea sincronizării
              </div>
              <div class="text-[11px] text-slate-300">
                {{ offlineStore.isOnline() ? 'Conexiunea a revenit. Sincronizează acum!' : 'Așteaptă reconectarea la internet...' }}
              </div>
            </div>
            <button
              type="button"
              (click)="syncPending()"
              [disabled]="!offlineStore.isOnline() || syncing()"
              class="px-3.5 py-2 rounded-xl bg-amber-400 text-slate-950 text-xs font-bold shrink-0 disabled:opacity-40">
              {{ syncing() ? 'Se trimite...' : 'Sincronizează' }}
            </button>
          </section>
        }

        <!-- Șabloane de Antrenament (CF5 - Pornire 1-Tap) -->
        <section>
          <div class="flex items-center justify-between mb-2.5">
            <h2 class="text-sm font-bold uppercase tracking-wider text-slate-300">Șabloane de Antrenament</h2>
            <button
              type="button"
              (click)="openTemplateModal()"
              class="text-xs font-semibold text-cyan-400 hover:text-cyan-300">
              + Șablon nou
            </button>
          </div>

          <div class="space-y-3">
            @for (tpl of d.templates; track tpl.id) {
              <div class="p-4 rounded-2xl bg-slate-900 border border-slate-800 hover:border-cyan-500/40 transition">
                <div class="flex items-start justify-between gap-3">
                  <div class="min-w-0">
                    <h3 class="text-base font-bold text-white truncate">{{ tpl.name }}</h3>
                    <p class="text-xs text-slate-400 mt-0.5 line-clamp-2">{{ tpl.description }}</p>
                    <div class="flex flex-wrap gap-1.5 mt-2.5">
                      @for (ex of tpl.exercises; track ex.id) {
                        <span class="px-2 py-0.5 rounded-md bg-slate-950 border border-slate-800 text-[10px] text-slate-300">
                          {{ ex.exerciseName.split('(')[0].trim() }} · {{ ex.targetSets }}×{{ ex.targetReps }}
                        </span>
                      }
                    </div>
                  </div>
                </div>
                <div class="mt-3.5 flex items-center gap-2">
                  <button
                    type="button"
                    (click)="startTemplate(tpl.id)"
                    class="flex-1 py-2.5 px-4 rounded-xl bg-gradient-to-r from-cyan-500 to-emerald-500 text-slate-950 font-bold text-sm active:scale-[0.98] transition">
                    ▶ Începe antrenamentul
                  </button>
                </div>
              </div>
            }
          </div>
        </section>

        <!-- Misiuni Personale (Self-Gamification) -->
        <section>
          <div class="flex items-center justify-between mb-2.5">
            <h2 class="text-sm font-bold uppercase tracking-wider text-slate-300">Misiuni Personale (Quests)</h2>
            <button
              type="button"
              (click)="openQuestModal()"
              class="text-xs font-semibold text-emerald-400 hover:text-emerald-300">
              + Misiune nouă
            </button>
          </div>

          <div class="space-y-2.5">
            @for (q of d.quests; track q.id) {
              <div class="p-3.5 rounded-2xl bg-slate-900 border transition"
                [class]="q.isCompleted ? 'border-emerald-500/40 bg-emerald-950/20' : 'border-slate-800'">
                <div class="flex items-start justify-between gap-2">
                  <div>
                    <div class="flex items-center gap-1.5">
                      <span class="text-xs font-bold text-white">{{ q.title }}</span>
                      @if (q.muscleGroupName) {
                        <span class="px-1.5 py-0.5 rounded bg-cyan-500/15 text-cyan-300 text-[10px] font-medium">
                          {{ q.muscleGroupName }}
                        </span>
                      }
                    </div>
                    <p class="text-[11px] text-slate-400 mt-0.5">{{ q.description }}</p>
                  </div>
                  <span class="px-2 py-0.5 rounded-lg text-[11px] font-bold shrink-0"
                    [class]="q.isCompleted ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/15 text-amber-300'">
                    {{ q.isCompleted ? '✓ Complet' : '+' + q.xpReward + ' XP' }}
                  </span>
                </div>
                <div class="mt-2.5">
                  <div class="flex justify-between text-[10px] text-slate-400 mb-1">
                    <span>Progres: {{ q.currentProgress }} / {{ q.targetValue }}</span>
                    <span>{{ q.progressPercent }}%</span>
                  </div>
                  <div class="h-2 rounded-full bg-slate-950 overflow-hidden">
                    <div
                      class="h-full rounded-full transition-all duration-500"
                      [class]="q.isCompleted ? 'bg-emerald-400' : 'bg-gradient-to-r from-cyan-500 to-emerald-400'"
                      [style.width.%]="q.progressPercent"></div>
                  </div>
                </div>
              </div>
            }
          </div>
        </section>

        <!-- Ultimele Sesiuni -->
        @if (d.recentSessions.length > 0) {
          <section>
            <h2 class="text-sm font-bold uppercase tracking-wider text-slate-300 mb-2.5">Istoric Recent</h2>
            <div class="space-y-2">
              @for (s of d.recentSessions; track s.id) {
                <div class="p-3 rounded-xl bg-slate-900/80 border border-slate-800 flex items-center justify-between gap-3">
                  <div class="min-w-0">
                    <div class="text-xs font-semibold text-white truncate">{{ s.name }}</div>
                    <div class="text-[11px] text-slate-400 mt-0.5">
                      {{ s.completedAtUtc | date: 'dd MMM, HH:mm' }} · Cronometru {{ s.timerCompliance }}% · {{ s.setsCount }} serii
                    </div>
                  </div>
                  <div class="text-right shrink-0">
                    <div class="text-xs font-bold text-cyan-300">+{{ s.xpEarned }} XP</div>
                    @if (s.prCount > 0) {
                      <div class="text-[10px] text-emerald-400">{{ s.prCount }} PR Overload</div>
                    }
                  </div>
                </div>
              }
            </div>
          </section>
        }
      }
    </div>

    <!-- Modal Creare Misiune Personală (S1 / S2) -->
    @if (showQuestModal()) {
      <div class="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-4">
        <div class="w-full max-w-md bg-slate-900 border border-slate-700 rounded-2xl p-5 space-y-3.5">
          <div class="flex items-center justify-between">
            <h3 class="text-base font-bold text-white">Misiune Personală Nouă</h3>
            <button type="button" (click)="showQuestModal.set(false)" class="text-slate-400 hover:text-white text-lg">&times;</button>
          </div>

          <div class="space-y-3">
            <div>
              <label class="block text-xs text-slate-400 mb-1">Titlu misiune</label>
              <input [(ngModel)]="questTitle" placeholder="ex. Crește volumul la Picioare cu 10%"
                class="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white" />
            </div>
            <div>
              <label class="block text-xs text-slate-400 mb-1">Descriere</label>
              <input [(ngModel)]="questDesc" placeholder="Obiectiv stabilit după evaluarea pe Radar"
                class="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white" />
            </div>
            <div class="grid grid-cols-2 gap-2.5">
              <div>
                <label class="block text-xs text-slate-400 mb-1">Tip obiectiv</label>
                <select [(ngModel)]="questType" class="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white">
                  <option value="Volume">Volum (kg)</option>
                  <option value="Timer">Cronometru (%)</option>
                  <option value="Streak">Streak (sesiuni)</option>
                </select>
              </div>
              <div>
                <label class="block text-xs text-slate-400 mb-1">Țintă</label>
                <input type="number" [(ngModel)]="questTarget" class="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white" />
              </div>
            </div>
            @if (questType === 'Volume') {
              <div>
                <label class="block text-xs text-slate-400 mb-1">Grupă musculară țintă</label>
                <select [(ngModel)]="questMuscleGroupId" class="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white">
                  <option [ngValue]="null">Toate grupele</option>
                  @for (mg of muscleGroups(); track mg.id) {
                    <option [ngValue]="mg.id">{{ mg.name }}</option>
                  }
                </select>
              </div>
            }
          </div>

          <button type="button" (click)="saveQuest()" class="w-full py-2.5 rounded-xl bg-emerald-500 text-slate-950 font-bold text-sm">
            Salvează misiunea
          </button>
        </div>
      </div>
    }

    <!-- Modal Creare Șablon Nou (CF5 / S2) -->
    @if (showTemplateModal()) {
      <div class="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-4">
        <div class="w-full max-w-md max-h-[85dvh] overflow-y-auto bg-slate-900 border border-slate-700 rounded-2xl p-5 space-y-3.5">
          <div class="flex items-center justify-between">
            <h3 class="text-base font-bold text-white">Creează Șablon de Antrenament</h3>
            <button type="button" (click)="showTemplateModal.set(false)" class="text-slate-400 hover:text-white text-lg">&times;</button>
          </div>

          <div class="space-y-3">
            <div>
              <label class="block text-xs text-slate-400 mb-1">Nume șablon</label>
              <input [(ngModel)]="tplName" placeholder="ex. Leg Day Intensiv"
                class="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white" />
            </div>
            <div>
              <label class="block text-xs text-slate-400 mb-1">Descriere</label>
              <input [(ngModel)]="tplDesc" placeholder="Focus pe grupa neglijată pe Radar"
                class="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white" />
            </div>

            <div>
              <label class="block text-xs text-slate-400 mb-1.5">Selectează exerciții ({{ selectedExIds().size }} selectate)</label>
              <div class="max-h-52 overflow-y-auto space-y-1.5 pr-1">
                @for (ex of catalogExercises(); track ex.id) {
                  <button
                    type="button"
                    (click)="toggleTemplateExercise(ex.id)"
                    class="w-full text-left p-2.5 rounded-xl border text-xs flex items-center justify-between transition"
                    [class]="selectedExIds().has(ex.id)
                      ? 'bg-cyan-500/15 border-cyan-500 text-white'
                      : 'bg-slate-950 border-slate-800 text-slate-300'">
                    <span class="truncate pr-2">{{ ex.name }}</span>
                    <span class="text-[10px] text-slate-400 shrink-0">{{ ex.defaultRestSec }}s</span>
                  </button>
                }
              </div>
            </div>
          </div>

          <button
            type="button"
            (click)="saveTemplate()"
            [disabled]="!tplName.trim() || selectedExIds().size === 0"
            class="w-full py-2.5 rounded-xl bg-cyan-500 text-slate-950 font-bold text-sm disabled:opacity-40">
            Salvează șablonul
          </button>
        </div>
      </div>
    }
  `,
})
export class DashboardComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  readonly offlineStore = inject(OfflineWorkoutStore);

  readonly loading = signal(true);
  readonly data = signal<DashboardDto | null>(null);
  readonly hasActiveDraft = signal(false);
  readonly syncing = signal(false);

  // Quest modal
  readonly showQuestModal = signal(false);
  readonly muscleGroups = signal<MuscleGroupDto[]>([]);
  questTitle = '';
  questDesc = '';
  questType: QuestType = 'Volume';
  questMuscleGroupId: number | null = 3;
  questTarget = 2500;

  // Template modal
  readonly showTemplateModal = signal(false);
  readonly catalogExercises = signal<ExerciseDto[]>([]);
  readonly selectedExIds = signal<Set<string>>(new Set());
  tplName = '';
  tplDesc = '';

  ngOnInit(): void {
    const uid = this.auth.currentUser()?.id;
    if (uid) {
      this.hasActiveDraft.set(!!this.offlineStore.loadDraft(uid));
    }
    this.loadDashboard();
  }

  loadDashboard(): void {
    this.loading.set(true);
    this.api.getDashboard().subscribe({
      next: (res) => {
        this.data.set(res);
        this.auth.updateLocalUser(res.user);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  startTemplate(templateId: string): void {
    this.router.navigate(['/workout', templateId]);
  }

  syncPending(): void {
    const pending = this.offlineStore.getPendingSubmissions();
    if (pending.length === 0) return;
    this.syncing.set(true);
    this.api.completeWorkout(pending[0]).subscribe({
      next: () => {
        this.offlineStore.shiftPendingSubmission();
        this.syncing.set(false);
        this.loadDashboard();
      },
      error: () => this.syncing.set(false),
    });
  }

  openQuestModal(): void {
    if (this.muscleGroups().length === 0) {
      this.api.getMuscleGroups().subscribe((mgs) => this.muscleGroups.set(mgs));
    }
    this.questTitle = '';
    this.questDesc = '';
    this.questType = 'Volume';
    this.questMuscleGroupId = 3;
    this.questTarget = 2500;
    this.showQuestModal.set(true);
  }

  saveQuest(): void {
    if (!this.questTitle.trim()) return;
    this.api
      .createPersonalQuest({
        title: this.questTitle.trim(),
        description: this.questDesc.trim() || 'Misiune personalizată GymRPG',
        type: this.questType,
        muscleGroupId: this.questType === 'Volume' ? this.questMuscleGroupId : null,
        targetValue: Number(this.questTarget) || 1000,
        xpReward: 250,
      })
      .subscribe(() => {
        this.showQuestModal.set(false);
        this.loadDashboard();
      });
  }

  openTemplateModal(): void {
    if (this.catalogExercises().length === 0) {
      this.api.getExercises().subscribe((exs) => this.catalogExercises.set(exs));
    }
    this.tplName = '';
    this.tplDesc = '';
    this.selectedExIds.set(new Set());
    this.showTemplateModal.set(true);
  }

  toggleTemplateExercise(id: string): void {
    const copy = new Set(this.selectedExIds());
    if (copy.has(id)) copy.delete(id);
    else copy.add(id);
    this.selectedExIds.set(copy);
  }

  saveTemplate(): void {
    const exMap = new Map(this.catalogExercises().map((e) => [e.id, e]));
    const exercises = Array.from(this.selectedExIds()).map((id) => ({
      exerciseId: id,
      targetSets: 3,
      targetReps: 10,
      restSec: exMap.get(id)?.defaultRestSec ?? 75,
    }));

    this.api
      .createTemplate({
        name: this.tplName.trim(),
        description: this.tplDesc.trim() || 'Șablon personalizat',
        exercises,
      })
      .subscribe(() => {
        this.showTemplateModal.set(false);
        this.loadDashboard();
      });
  }

  visibilityLabel(mode: string): string {
    switch (mode) {
      case 'Public':
        return 'Profil Public';
      case 'TrainersOnly':
        return 'Antrenori Selectați';
      default:
        return 'Profil Privat';
    }
  }
}
