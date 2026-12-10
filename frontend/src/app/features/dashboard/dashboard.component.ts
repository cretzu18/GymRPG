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
    <div class="space-y-5 pb-4 animate-[rise_0.4s_ease_both]">
      @if (loading()) {
        <div class="space-y-4">
          <div class="h-44 skeleton"></div>
          <div class="h-40 skeleton"></div>
          <div class="h-32 skeleton"></div>
        </div>
      } @else if (data(); as d) {
        <!-- Hero RPG Scoreboard Card -->
        <section class="card overflow-hidden">
          <div class="p-4 pb-5 grid-texture relative">
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0">
                <div class="flex items-center gap-1.5 flex-wrap">
                  <span class="chip"
                    [class]="d.user.visibilityMode === 'Public'
                      ? 'chip-gold'
                      : d.user.visibilityMode === 'TrainersOnly'
                        ? 'chip-ice'
                        : 'chip-volt'">
                    {{ d.activeStrategy === 'CompetitiveGamification' ? 'Arena Competitivă' : 'Self-Gamification' }}
                  </span>
                  <span class="chip chip-iron">{{ visibilityLabel(d.user.visibilityMode) }}</span>
                </div>

                <h1 class="display text-3xl text-white mt-2.5 truncate">
                  {{ d.user.fullName }}
                </h1>
                <div class="flex items-center gap-2 mt-1 text-xs text-iron-400">
                  <span>Nivel mediu <strong class="text-volt">L{{ d.averageLevel }}</strong></span>
                  <span>·</span>
                  <span><strong class="text-white">{{ d.user.totalXp | number }}</strong> XP total</span>
                </div>
              </div>

              <!-- Streak Badge -->
              <div class="px-3.5 py-2.5 rounded-2xl bg-iron-950 border border-ember/40 text-center shrink-0 shadow-[0_0_20px_rgba(255,107,44,0.16)]">
                <div class="flex items-center justify-center gap-1">
                  <span class="inline-block animate-flicker text-lg leading-none">🔥</span>
                  <span class="num text-2xl text-ember">{{ d.user.currentStreak }}</span>
                </div>
                <div class="eyebrow text-[9px] text-ember-300 mt-0.5">Streak</div>
              </div>
            </div>

            <!-- 3 Telemetry Scoreboard Tiles -->
            <div class="grid grid-cols-3 gap-2 mt-4">
              <div class="card-inset p-2.5 text-center">
                <div class="num text-2xl" [class]="d.symmetryScore >= 85 ? 'text-volt' : 'text-gold'">
                  {{ d.symmetryScore }}%
                </div>
                <div class="eyebrow text-[9px] mt-1">Simetrie</div>
              </div>

              <div class="card-inset p-2.5 text-center">
                <div class="num text-2xl text-ice">{{ d.averageTimerCompliance }}%</div>
                <div class="eyebrow text-[9px] mt-1">Cronometru</div>
              </div>

              <div class="card-inset p-2.5 text-center">
                @if (d.currentWeeklyRank) {
                  <div class="num text-2xl text-gold">#{{ d.currentWeeklyRank }}</div>
                  <div class="eyebrow text-[9px] mt-1">
                    {{ d.pointsToNextRank ? '-' + d.pointsToNextRank + ' XP' : 'Lider #1' }}
                  </div>
                } @else {
                  <div class="num text-2xl text-white">{{ d.sessionsLast30Days }}</div>
                  <div class="eyebrow text-[9px] mt-1">Sesiuni / 30z</div>
                }
              </div>
            </div>
          </div>
        </section>

        <!-- Banner Draft Activ în localStorage (CNF4) -->
        @if (hasActiveDraft()) {
          <section class="p-3.5 rounded-2xl bg-volt/10 border border-volt/50 flex items-center justify-between gap-3">
            <div>
              <div class="font-display font-extrabold uppercase text-sm text-volt tracking-wide">
                Antrenament activ salvat local
              </div>
              <div class="text-xs text-iron-300">Reia instant sesiunea de unde ai rămas.</div>
            </div>
            <a routerLink="/workout" class="btn btn-volt px-4 py-2 text-xs shrink-0">
              Reia →
            </a>
          </section>
        }

        <!-- Banner Coadă Sincronizare Offline -->
        @if (offlineStore.pendingCount() > 0) {
          <section class="p-3.5 rounded-2xl bg-ember/15 border border-ember/50 flex items-center justify-between gap-3">
            <div>
              <div class="font-display font-extrabold uppercase text-sm text-ember-300 tracking-wide">
                {{ offlineStore.pendingCount() }} sesiune(i) în așteptare offline
              </div>
              <div class="text-xs text-iron-300">
                {{ offlineStore.isOnline() ? 'Conexiunea a revenit. Trimite acum spre server!' : 'Se păstrează în siguranță până la revenirea semnalului.' }}
              </div>
            </div>
            <button
              type="button"
              (click)="syncPending()"
              [disabled]="!offlineStore.isOnline() || syncing()"
              class="btn btn-ember px-3.5 py-2 text-xs shrink-0">
              {{ syncing() ? 'Se trimite...' : 'Sincronizează' }}
            </button>
          </section>
        }

        <!-- Șabloane de Antrenament (CF5 - Pornire 1-Tap) -->
        <section>
          <div class="flex items-center justify-between mb-2.5 px-0.5">
            <h2 class="eyebrow text-iron-300">Șabloane de Antrenament</h2>
            <button
              type="button"
              (click)="openTemplateModal()"
              class="font-display font-bold uppercase text-xs tracking-wider text-volt hover:text-volt-300">
              + Șablon nou
            </button>
          </div>

          <div class="space-y-3">
            @for (tpl of d.templates; track tpl.id) {
              <div class="card p-4 hover:border-volt/40 transition group">
                <div class="flex items-start justify-between gap-2">
                  <div class="min-w-0">
                    <h3 class="display text-xl text-white truncate">{{ tpl.name }}</h3>
                    <p class="text-xs text-iron-400 mt-1 line-clamp-2">{{ tpl.description }}</p>
                  </div>
                  <span class="chip chip-iron shrink-0">{{ tpl.exercises.length }} ex.</span>
                </div>

                <div class="flex flex-wrap gap-1.5 mt-3">
                  @for (ex of tpl.exercises; track ex.id) {
                    <span class="px-2 py-0.5 rounded-lg bg-iron-950 border border-iron-800 text-[11px] text-iron-300">
                      {{ ex.exerciseName.split('(')[0].trim() }}
                      <span class="text-volt font-semibold ml-0.5">{{ ex.targetSets }}×{{ ex.targetReps }}</span>
                    </span>
                  }
                </div>

                <button
                  type="button"
                  (click)="startTemplate(tpl.id)"
                  class="btn btn-volt btn-shine w-full py-3 mt-3.5 text-sm tracking-wider">
                  ▶ ÎNCEPE ANTRENAMENTUL
                </button>
              </div>
            }
          </div>
        </section>

        <!-- Misiuni Personale (Self-Gamification) -->
        <section>
          <div class="flex items-center justify-between mb-2.5 px-0.5">
            <h2 class="eyebrow text-iron-300">Misiuni Personale (Quests)</h2>
            <button
              type="button"
              (click)="openQuestModal()"
              class="font-display font-bold uppercase text-xs tracking-wider text-ice hover:text-white">
              + Misiune nouă
            </button>
          </div>

          <div class="space-y-2.5">
            @for (q of d.quests; track q.id) {
              <div class="card p-3.5 transition"
                [class]="q.isCompleted ? '!border-volt/50' : ''">
                <div class="flex items-start justify-between gap-2">
                  <div class="min-w-0">
                    <div class="flex items-center gap-1.5 flex-wrap">
                      <span class="text-sm font-bold text-white">{{ q.title }}</span>
                      @if (q.muscleGroupName) {
                        <span class="chip chip-ice">{{ q.muscleGroupName }}</span>
                      }
                    </div>
                    <p class="text-xs text-iron-400 mt-0.5">{{ q.description }}</p>
                  </div>
                  <span class="chip shrink-0" [class]="q.isCompleted ? 'chip-volt' : 'chip-gold'">
                    {{ q.isCompleted ? '✓ Complet' : '+' + q.xpReward + ' XP' }}
                  </span>
                </div>

                <div class="mt-3">
                  <div class="flex justify-between text-[11px] text-iron-400 mb-1.5">
                    <span>Progres: <strong class="text-iron-200">{{ q.currentProgress }}</strong> / {{ q.targetValue }}</span>
                    <span class="num text-sm text-volt">{{ q.progressPercent }}%</span>
                  </div>
                  <div class="bar">
                    <span [style.width.%]="q.progressPercent"></span>
                  </div>
                </div>
              </div>
            }
          </div>
        </section>

        <!-- Istoric Recent -->
        @if (d.recentSessions.length > 0) {
          <section>
            <h2 class="eyebrow text-iron-300 mb-2.5 px-0.5">Istoric Recent</h2>
            <div class="space-y-2">
              @for (s of d.recentSessions; track s.id) {
                <div class="card p-3 flex items-center justify-between gap-3">
                  <div class="min-w-0">
                    <div class="text-sm font-bold text-white truncate">{{ s.name }}</div>
                    <div class="text-[11px] text-iron-400 mt-0.5">
                      {{ s.completedAtUtc | date: 'dd MMM, HH:mm' }} · ⏱ {{ s.timerCompliance }}% · {{ s.setsCount }} serii
                    </div>
                  </div>
                  <div class="text-right shrink-0">
                    <div class="num text-lg text-volt">+{{ s.xpEarned }} XP</div>
                    @if (s.prCount > 0) {
                      <div class="text-[10px] font-bold text-ember-300">⚡ {{ s.prCount }} PR Overload</div>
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
      <div class="backdrop">
        <div class="sheet space-y-4">
          <div class="flex items-center justify-between">
            <div>
              <span class="eyebrow text-volt">Self-Gamification</span>
              <h3 class="display text-2xl text-white mt-0.5">Misiune Personală Nouă</h3>
            </div>
            <button type="button" (click)="showQuestModal.set(false)" class="btn btn-ghost w-8 h-8 text-base">&times;</button>
          </div>

          <div class="space-y-3">
            <div>
              <label class="field-label">Titlu misiune</label>
              <input [(ngModel)]="questTitle" placeholder="ex. Crește volumul la Picioare cu 10%" class="field" />
            </div>
            <div>
              <label class="field-label">Descriere</label>
              <input [(ngModel)]="questDesc" placeholder="Obiectiv stabilit după evaluarea pe Radar" class="field" />
            </div>
            <div class="grid grid-cols-2 gap-2.5">
              <div>
                <label class="field-label">Tip obiectiv</label>
                <select [(ngModel)]="questType" class="field">
                  <option value="Volume">Volum (kg)</option>
                  <option value="Timer">Cronometru (%)</option>
                  <option value="Streak">Streak (sesiuni)</option>
                </select>
              </div>
              <div>
                <label class="field-label">Țintă</label>
                <input type="number" [(ngModel)]="questTarget" class="field" />
              </div>
            </div>
            @if (questType === 'Volume') {
              <div>
                <label class="field-label">Grupă musculară țintă</label>
                <select [(ngModel)]="questMuscleGroupId" class="field">
                  <option [ngValue]="null">Toate grupele</option>
                  @for (mg of muscleGroups(); track mg.id) {
                    <option [ngValue]="mg.id">{{ mg.name }}</option>
                  }
                </select>
              </div>
            }
          </div>

          <button type="button" (click)="saveQuest()" class="btn btn-volt w-full py-3 text-sm">
            ✓ Salvează misiunea
          </button>
        </div>
      </div>
    }

    <!-- Modal Creare Șablon Nou (CF5 / S2) -->
    @if (showTemplateModal()) {
      <div class="backdrop">
        <div class="sheet space-y-4">
          <div class="flex items-center justify-between">
            <div>
              <span class="eyebrow text-volt">Rutină Recurentă</span>
              <h3 class="display text-2xl text-white mt-0.5">Creează Șablon Nou</h3>
            </div>
            <button type="button" (click)="showTemplateModal.set(false)" class="btn btn-ghost w-8 h-8 text-base">&times;</button>
          </div>

          <div class="space-y-3">
            <div>
              <label class="field-label">Nume șablon</label>
              <input [(ngModel)]="tplName" placeholder="ex. Leg Day Intensiv" class="field" />
            </div>
            <div>
              <label class="field-label">Descriere</label>
              <input [(ngModel)]="tplDesc" placeholder="Focus pe grupa neglijată pe Radar" class="field" />
            </div>

            <div>
              <label class="field-label">Exerciții ({{ selectedExIds().size }} selectate)</label>
              <div class="max-h-52 overflow-y-auto space-y-1.5 pr-1">
                @for (ex of catalogExercises(); track ex.id) {
                  <button
                    type="button"
                    (click)="toggleTemplateExercise(ex.id)"
                    class="w-full text-left p-2.5 rounded-xl border text-xs flex items-center justify-between transition"
                    [class]="selectedExIds().has(ex.id)
                      ? 'bg-volt/15 border-volt text-white font-semibold'
                      : 'bg-iron-950 border-iron-800 text-iron-300 hover:border-iron-600'">
                    <span class="truncate pr-2">{{ ex.name }}</span>
                    <span class="chip chip-iron shrink-0">{{ ex.defaultRestSec }}s</span>
                  </button>
                }
              </div>
            </div>
          </div>

          <button
            type="button"
            (click)="saveTemplate()"
            [disabled]="!tplName.trim() || selectedExIds().size === 0"
            class="btn btn-volt w-full py-3 text-sm">
            ✓ Salvează șablonul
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
