import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { TimerService } from '../../core/services/timer.service';
import {
  ActiveExerciseItem,
  ActiveSetRow,
  ActiveWorkoutDraft,
  OfflineWorkoutStore,
} from '../../core/services/offline-workout.store';
import {
  CompleteWorkoutRequest,
  ExerciseDto,
  WorkoutSummaryDto,
  WorkoutTemplateDto,
} from '../../core/models/gymrpg.models';
import { MuscleHeatmapComponent } from '../../shared/components/muscle-heatmap.component';
import { WorkoutSummaryModalComponent } from './workout-summary-modal.component';

@Component({
  selector: 'app-active-workout',
  standalone: true,
  imports: [CommonModule, FormsModule, MuscleHeatmapComponent, WorkoutSummaryModalComponent],
  template: `
    <div class="space-y-4 pb-6 animate-[rise_0.35s_ease_both]">
      @if (loading()) {
        <div class="space-y-3">
          <div class="h-44 skeleton"></div>
          <div class="h-56 skeleton"></div>
        </div>
      } @else if (!draft()) {
        <!-- Selector rapid șablon dacă s-a intrat direct pe /workout fără draft activ -->
        <div class="space-y-3">
          <section class="card p-5 grid-texture">
            <span class="chip chip-volt">Mod Sală</span>
            <h1 class="display text-3xl text-white mt-2">Alege Rutina de Azi</h1>
            <p class="text-xs text-iron-400 mt-1">
              Șabloanele se pre-completează automat cu greutățile din ultima sesiune (Progressive Overload).
            </p>
          </section>

          @for (tpl of templates(); track tpl.id) {
            <button
              type="button"
              (click)="startFromTemplate(tpl.id)"
              class="card w-full text-left p-4 hover:border-volt/60 transition group">
              <div class="flex items-center justify-between gap-2">
                <div class="display text-xl text-white group-hover:text-volt transition">{{ tpl.name }}</div>
                <span class="chip chip-volt">▶ Start</span>
              </div>
              <div class="text-xs text-iron-400 mt-1">{{ tpl.exercises.length }} exerciții · {{ tpl.description }}</div>
            </button>
          }
        </div>
      } @else if (draft(); as d) {
        <!-- Header Sesiune + Live Volume & Offline Status (CNF4) -->
        <section class="card p-3.5 space-y-2.5">
          <div class="flex items-start justify-between gap-2">
            <div class="min-w-0">
              <div class="flex items-center gap-2">
                <span class="chip" [class]="offlineStore.isOnline() ? 'chip-volt' : 'chip-ember'">
                  {{ offlineStore.isOnline() ? '● Salvat Local' : '● Offline Buffer' }}
                </span>
                <span class="text-[11px] text-iron-400 font-semibold">
                  Volum: <strong class="text-white">{{ sessionCompletedVolume() | number: '1.0-0' }} kg</strong>
                </span>
              </div>
              <h1 class="display text-xl text-white truncate mt-1.5">{{ d.name }}</h1>
            </div>
            <button
              type="button"
              (click)="discardDraft()"
              class="btn btn-danger px-2.5 py-1.5 text-[11px] shrink-0">
              Anulează
            </button>
          </div>

          <div>
            <div class="flex justify-between text-[11px] text-iron-400 mb-1">
              <span>Progres sesiune</span>
              <span class="num text-sm text-volt">{{ completedSetsCount() }} / {{ totalSetsCount() }} serii</span>
            </div>
            <div class="bar">
              <span [style.width.%]="totalSetsCount() > 0 ? (completedSetsCount() / totalSetsCount()) * 100 : 0"></span>
            </div>
          </div>
        </section>

        <!-- HUD Superior: Cronometru Dual-Mode Scoreboard + Hartă Anatomică Live SVG -->
        @if (currentExercise(); as curEx) {
          <section class="card p-3.5">
            <div class="grid grid-cols-2 gap-3 items-center">
              <!-- Stânga: Cronometru Circular Dual-Mode -->
              <div class="flex flex-col items-center">
                <div class="relative w-34 h-34 flex items-center justify-center">
                  <svg class="w-full h-full -rotate-90" viewBox="0 0 120 120">
                    <circle cx="60" cy="60" r="52" fill="none" stroke="#1b1f24" stroke-width="9" />
                    <circle
                      cx="60"
                      cy="60"
                      r="52"
                      fill="none"
                      [attr.stroke]="timerRingColor()"
                      stroke-width="9"
                      stroke-linecap="round"
                      [attr.stroke-dasharray]="326.7"
                      [attr.stroke-dashoffset]="timerStrokeOffset()"
                      [style.filter]="'drop-shadow(0 0 6px ' + timerRingColor() + '88)'"
                      class="transition-all duration-300" />
                  </svg>
                  <div class="absolute inset-0 flex flex-col items-center justify-center text-center">
                    <span class="eyebrow text-[9px]"
                      [class]="timer.mode() === 'execution' ? 'text-ember-300' : timer.mode() === 'rest' ? 'text-ice' : 'text-iron-400'">
                      {{ timer.mode() === 'execution' ? 'EXECUȚIE' : timer.mode() === 'rest' ? 'PAUZĂ' : 'CRONOMETRU' }}
                    </span>
                    <span class="num text-3xl text-white mt-0.5">
                      @if (timer.mode() === 'rest') {
                        {{ timer.restOvertimeSec() > 0 ? '+' + timer.formatClock(timer.restOvertimeSec()) : timer.formatClock(timer.remainingRestSec()) }}
                      } @else if (timer.mode() === 'execution') {
                        {{ timer.formatClock(timer.elapsedSec()) }}
                      } @else {
                        {{ timer.formatClock(curEx.restSec) }}
                      }
                    </span>
                    <span class="text-[10px] text-iron-400 mt-0.5">
                      Țintă {{ curEx.restSec }}s ±15s
                    </span>
                  </div>
                </div>

                @if (timer.mode() === 'rest' && timer.isInOptimalRestZone()) {
                  <span class="chip chip-volt mt-1">✓ Zonă +10% XP</span>
                } @else if (timer.mode() === 'rest' && timer.restOvertimeSec() > 15) {
                  <span class="chip chip-blood mt-1">Pauză depășită</span>
                }

                <div class="flex gap-1.5 mt-2 w-full">
                  <button
                    type="button"
                    (click)="timer.startExecution(curEx.restSec)"
                    class="btn flex-1 py-2 text-xs"
                    [class]="timer.mode() === 'execution' ? 'btn-ember' : 'btn-ghost !text-volt'">
                    ▶ Serie
                  </button>
                  @if (timer.mode() === 'rest') {
                    <button
                      type="button"
                      (click)="timer.skipRest()"
                      class="btn btn-ghost px-3 py-2 text-xs">
                      Stop
                    </button>
                  }
                </div>
              </div>

              <!-- Dreapta: Hartă Anatomică SVG Live -->
              <div class="flex flex-col items-center justify-center">
                <app-muscle-heatmap [muscleGroups]="curEx.muscleGroups" [compact]="true" [showLegend]="true"></app-muscle-heatmap>
              </div>
            </div>
          </section>

          <!-- Tabs Exerciții -->
          <div class="flex items-center gap-2 overflow-x-auto pb-1">
            @for (ex of d.exercises; track ex.exerciseId + '-' + $index; let idx = $index) {
              <button
                type="button"
                (click)="selectExercise(idx)"
                class="px-3 py-2 rounded-xl border text-xs font-display font-bold uppercase tracking-wide whitespace-nowrap transition shrink-0 flex items-center gap-1.5"
                [class]="d.selectedExerciseIndex === idx
                  ? 'bg-volt text-iron-950 border-volt shadow-[0_4px_14px_-4px_rgba(200,255,61,0.55)]'
                  : countCompleted(ex) === ex.sets.length && ex.sets.length > 0
                    ? 'bg-iron-900 border-volt/40 text-volt'
                    : 'bg-iron-900 border-iron-800 text-iron-400 hover:text-white'">
                <span>{{ idx + 1 }}. {{ ex.exerciseName.split('(')[0].trim() }}</span>
                <span class="opacity-75 text-[10px]">{{ countCompleted(ex) }}/{{ ex.sets.length }}</span>
              </button>
            }
          </div>

          <!-- Card Exercițiu Curent + Swap Aparat Ocupat (CF2) + Tabel Serii (CF3/CF4) -->
          <section class="card p-4 space-y-3.5">
            <div class="flex items-start justify-between gap-2">
              <div class="min-w-0">
                <h2 class="display text-2xl text-white leading-tight">{{ curEx.exerciseName }}</h2>
                <div class="flex flex-wrap items-center gap-1.5 mt-1.5">
                  <span class="chip chip-iron">Ci {{ curEx.effortCoeff }}</span>
                  <span class="chip chip-ice">Pauză {{ curEx.restSec }}s</span>
                  @if (curEx.swappedFromName) {
                    <span class="chip chip-ember">
                      ↻ Din {{ curEx.swappedFromName.split('(')[0].trim() }}
                    </span>
                  }
                </div>
              </div>

              <button
                type="button"
                (click)="openSwapModal(curEx)"
                class="btn btn-ghost !border-ember/50 !text-ember-300 px-3 py-2 text-[11px] shrink-0">
                ↻ Aparat ocupat
              </button>
            </div>

            <!-- Serii Mobile-First cu +/- steppers pentru o singură mână -->
            <div class="space-y-2.5">
              @for (row of curEx.sets; track row.setOrder; let sIdx = $index) {
                <div
                  class="p-3 rounded-2xl border transition"
                  [class]="row.completed
                    ? 'bg-volt/10 border-volt/50'
                    : 'bg-iron-950 border-iron-800'">
                  <div class="flex items-center justify-between gap-2 mb-2">
                    <div class="flex items-center gap-2">
                      <span
                        class="w-7 h-7 rounded-lg font-display font-black text-sm flex items-center justify-center"
                        [class]="row.completed ? 'bg-volt text-iron-950' : 'bg-iron-800 text-iron-300'">
                        S{{ row.setOrder }}
                      </span>
                      @if (row.previousVolume) {
                        <span class="text-xs text-iron-400">
                          Anterior:
                          <strong class="text-iron-200">
                            {{ curEx.isTimed ? row.previousReps + 's' : row.previousWeightKg + ' kg × ' + row.previousReps }}
                          </strong>
                        </span>
                      } @else {
                        <span class="text-xs text-iron-500">Prima înregistrare</span>
                      }
                    </div>

                    @if (isOverloadPr(curEx, row)) {
                      <span class="chip chip-ember animate-pr-badge">⚡ PR +15% Overload</span>
                    }
                  </div>

                  <div class="flex items-end gap-2">
                    @if (curEx.isTimed) {
                      <div class="flex-1">
                        <label class="field-label text-[10px]">Durată (sec)</label>
                        <div class="flex items-center gap-1">
                          <button type="button" (click)="stepValue(row, 'executionSec', -5)" class="btn btn-ghost w-9 h-10 text-base">-</button>
                          <input
                            type="number"
                            min="5"
                            [(ngModel)]="row.executionSec"
                            (ngModelChange)="onSetFieldChanged()"
                            class="field !py-2 text-center num text-xl" />
                          <button type="button" (click)="stepValue(row, 'executionSec', 5)" class="btn btn-ghost w-9 h-10 text-base">+</button>
                        </div>
                      </div>
                    } @else {
                      <div class="flex-1">
                        <label class="field-label text-[10px]">Greutate (kg)</label>
                        <div class="flex items-center gap-1">
                          <button type="button" (click)="stepValue(row, 'weightKg', -2.5)" class="btn btn-ghost w-8 h-10 text-sm">-</button>
                          <input
                            type="number"
                            step="2.5"
                            min="0"
                            [(ngModel)]="row.weightKg"
                            (ngModelChange)="onSetFieldChanged()"
                            class="field !px-1 !py-2 text-center num text-xl" />
                          <button type="button" (click)="stepValue(row, 'weightKg', 2.5)" class="btn btn-ghost w-8 h-10 text-sm">+</button>
                        </div>
                      </div>

                      <div class="w-24">
                        <label class="field-label text-[10px]">Rep.</label>
                        <div class="flex items-center gap-1">
                          <button type="button" (click)="stepValue(row, 'reps', -1)" class="btn btn-ghost w-7 h-10 text-sm">-</button>
                          <input
                            type="number"
                            min="1"
                            [(ngModel)]="row.reps"
                            (ngModelChange)="onSetFieldChanged()"
                            class="field !px-1 !py-2 text-center num text-xl" />
                          <button type="button" (click)="stepValue(row, 'reps', 1)" class="btn btn-ghost w-7 h-10 text-sm">+</button>
                        </div>
                      </div>
                    }

                    <button
                      type="button"
                      (click)="toggleSetCompleted(curEx, sIdx)"
                      class="btn h-10 px-3.5 text-xs shrink-0"
                      [class]="row.completed ? 'btn-volt' : 'btn-ghost hover:!border-volt'">
                      {{ row.completed ? '✓ Gata' : 'Bifează' }}
                    </button>
                  </div>
                </div>
              }
            </div>

            <button
              type="button"
              (click)="addSetRow(curEx)"
              class="w-full py-2.5 rounded-xl border border-dashed border-iron-700 font-display font-bold uppercase text-xs tracking-wider text-iron-400 hover:text-volt hover:border-volt/50 transition">
              + Adaugă serie suplimentară
            </button>
          </section>
        }

        @if (statusMessage()) {
          <div class="p-3.5 rounded-xl bg-ember/15 border border-ember/50 text-ember-300 text-xs font-medium">
            {{ statusMessage() }}
          </div>
        }

        <!-- Buton Finalizare Antrenament -->
        <button
          type="button"
          (click)="finishWorkout()"
          [disabled]="submitting() || completedSetsCount() === 0"
          class="btn btn-volt btn-shine w-full py-4 text-base tracking-wider">
          {{ submitting() ? 'SE CALCULEAZĂ XP & RECOMPENSE...' : '🏁 FINALIZEAZĂ SESIUNEA (' + completedSetsCount() + ' SERII)' }}
        </button>
      }
    </div>

    <!-- Modal Înlocuire Aparat Ocupat (CF2) -->
    @if (showSwapModal()) {
      <div class="backdrop">
        <div class="sheet !border-ember/50 space-y-3.5">
          <div class="flex items-start justify-between gap-2">
            <div>
              <span class="eyebrow text-ember">Înlocuire Rapidă · CF2</span>
              <h3 class="display text-2xl text-white mt-0.5">Aparat ocupat?</h3>
              <p class="text-xs text-iron-400">Alternative pe aceeași grupă musculară principală — păstrezi punctarea XP.</p>
            </div>
            <button type="button" (click)="showSwapModal.set(false)" class="btn btn-ghost w-8 h-8 text-base">&times;</button>
          </div>

          @if (swapLoading()) {
            <div class="py-6 text-center text-xs text-iron-400">Se caută exerciții echivalente...</div>
          } @else if (swapAlternatives().length === 0) {
            <div class="py-6 text-center text-xs text-iron-400">Nu s-au găsit alternative active (verifică conexiunea).</div>
          } @else {
            <div class="space-y-2 max-h-72 overflow-y-auto">
              @for (alt of swapAlternatives(); track alt.id) {
                <button
                  type="button"
                  (click)="applySwap(alt)"
                  class="card-inset w-full text-left p-3 hover:border-volt transition">
                  <div class="flex items-center justify-between gap-2">
                    <span class="text-sm font-bold text-white">{{ alt.name }}</span>
                    <span class="chip chip-volt shrink-0">Ci {{ alt.effortCoeff }}</span>
                  </div>
                  <div class="text-xs text-iron-400 mt-1">
                    Pauză: {{ alt.defaultRestSec }}s · {{ alt.description }}
                  </div>
                </button>
              }
            </div>
          }
        </div>
      </div>
    }

    <!-- Modal Sumar, Level Up & Recompense Simbolice (Ecran 3) -->
    @if (summaryResult(); as sum) {
      <app-workout-summary-modal [summary]="sum" (navigate)="onSummaryNavigate($event)"></app-workout-summary-modal>
    }
  `,
})
export class ActiveWorkoutComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);
  readonly timer = inject(TimerService);
  readonly offlineStore = inject(OfflineWorkoutStore);

  readonly loading = signal(false);
  readonly submitting = signal(false);
  readonly templates = signal<WorkoutTemplateDto[]>([]);
  readonly draft = signal<ActiveWorkoutDraft | null>(null);
  readonly statusMessage = signal('');
  readonly summaryResult = signal<WorkoutSummaryDto | null>(null);

  // Swap modal (CF2)
  readonly showSwapModal = signal(false);
  readonly swapLoading = signal(false);
  readonly swapAlternatives = signal<ExerciseDto[]>([]);

  readonly currentExercise = computed<ActiveExerciseItem | null>(() => {
    const d = this.draft();
    if (!d || d.exercises.length === 0) return null;
    return d.exercises[d.selectedExerciseIndex] ?? d.exercises[0];
  });

  readonly totalSetsCount = computed(() =>
    (this.draft()?.exercises ?? []).reduce((acc, ex) => acc + ex.sets.length, 0)
  );

  readonly completedSetsCount = computed(() =>
    (this.draft()?.exercises ?? []).reduce(
      (acc, ex) => acc + ex.sets.filter((s) => s.completed).length,
      0
    )
  );

  readonly sessionCompletedVolume = computed(() =>
    (this.draft()?.exercises ?? []).reduce(
      (acc, ex) =>
        acc +
        ex.sets
          .filter((s) => s.completed)
          .reduce(
            (sum, s) =>
              sum + (ex.isTimed ? s.executionSec * (s.weightKg > 0 ? s.weightKg : 50) : s.weightKg * s.reps),
            0
          ),
      0
    )
  );

  readonly timerRingColor = computed(() => {
    if (this.timer.mode() === 'execution') return '#ff6b2c';
    if (this.timer.mode() === 'rest') {
      if (this.timer.restOvertimeSec() > 15) return '#ff3b5c';
      if (this.timer.isInOptimalRestZone()) return '#c8ff3d';
      return '#3fd8ff';
    }
    return '#262b32';
  });

  readonly timerStrokeOffset = computed(() => {
    const circumference = 326.7;
    if (this.timer.mode() === 'rest') {
      const pct = this.timer.restProgressPercent();
      return circumference * (1 - pct / 100);
    }
    if (this.timer.mode() === 'execution') {
      const pct = Math.min(100, (this.timer.elapsedSec() / 60) * 100);
      return circumference * (1 - pct / 100);
    }
    return circumference;
  });

  ngOnInit(): void {
    const userId = this.auth.currentUser()?.id ?? '';
    const templateId = this.route.snapshot.paramMap.get('templateId');

    if (templateId) {
      this.startFromTemplate(templateId);
      return;
    }

    const existing = this.offlineStore.loadDraft(userId);
    if (existing) {
      this.draft.set(existing);
      return;
    }

    this.loading.set(true);
    this.api.getTemplates().subscribe({
      next: (tpls) => {
        this.templates.set(tpls);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  startFromTemplate(templateId: string): void {
    const userId = this.auth.currentUser()?.id ?? '';
    this.loading.set(true);
    this.statusMessage.set('');
    this.api.prepareWorkout(templateId).subscribe({
      next: (prep) => {
        const exercises: ActiveExerciseItem[] = prep.exercises.map((ex) => {
          const rows: ActiveSetRow[] = [];
          const count = Math.max(ex.targetSets, ex.previousSets.length || 3);
          for (let i = 1; i <= count; i++) {
            const prev = ex.previousSets.find((p) => p.setOrder === i) ?? ex.previousSets[ex.previousSets.length - 1];
            rows.push({
              setOrder: i,
              weightKg: prev ? prev.weightKg : ex.isTimed ? 50 : 40,
              reps: prev ? prev.reps : ex.targetReps,
              executionSec: prev && ex.isTimed ? prev.executionSec : ex.isTimed ? 60 : 32,
              restTakenSec: ex.restSec,
              completed: false,
              previousWeightKg: prev?.weightKg,
              previousReps: prev?.reps,
              previousVolume: prev?.volume,
            });
          }
          return {
            exerciseId: ex.exerciseId,
            exerciseName: ex.exerciseName,
            description: ex.description,
            effortCoeff: ex.effortCoeff,
            restSec: ex.restSec,
            isTimed: ex.isTimed,
            svgMapKey: ex.svgMapKey,
            muscleGroups: ex.muscleGroups,
            previousSets: ex.previousSets,
            sets: rows,
          };
        });

        const newDraft: ActiveWorkoutDraft = {
          userId,
          templateId: prep.templateId,
          name: prep.templateName,
          startedAtUtc: new Date().toISOString(),
          selectedExerciseIndex: 0,
          exercises,
          lastSavedAtIso: new Date().toISOString(),
        };

        this.timer.reset();
        this.draft.set(newDraft);
        this.offlineStore.saveDraft(newDraft);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.statusMessage.set('Nu s-a putut încărca șablonul. Verifică conexiunea.');
      },
    });
  }

  selectExercise(index: number): void {
    const d = this.draft();
    if (!d) return;
    const updated = { ...d, selectedExerciseIndex: index };
    this.draft.set(updated);
    this.offlineStore.saveDraft(updated);
  }

  countCompleted(ex: ActiveExerciseItem): number {
    return ex.sets.filter((s) => s.completed).length;
  }

  isOverloadPr(ex: ActiveExerciseItem, row: ActiveSetRow): boolean {
    if (!row.previousVolume || row.previousVolume <= 0) return false;
    const currentVol = ex.isTimed ? row.executionSec * (row.weightKg > 0 ? row.weightKg : 50) : row.weightKg * row.reps;
    return currentVol > row.previousVolume;
  }

  stepValue(row: ActiveSetRow, field: 'weightKg' | 'reps' | 'executionSec', delta: number): void {
    const min = field === 'weightKg' ? 0 : field === 'reps' ? 1 : 5;
    row[field] = Math.max(min, Number(((Number(row[field]) || 0) + delta).toFixed(2)));
    this.onSetFieldChanged();
  }

  onSetFieldChanged(): void {
    const d = this.draft();
    if (d) {
      this.draft.set({ ...d });
      this.offlineStore.saveDraft(d);
    }
  }

  toggleSetCompleted(ex: ActiveExerciseItem, setIdx: number): void {
    const row = ex.sets[setIdx];
    if (!row) return;

    row.completed = !row.completed;
    if (row.completed) {
      const measured = this.timer.finishSetAndStartRest(ex.restSec);
      if (!ex.isTimed) {
        row.executionSec = measured.executionSec;
      }
      row.restTakenSec = setIdx === 0 ? ex.restSec : measured.restTakenSec;
    }

    const d = this.draft();
    if (d) {
      this.draft.set({ ...d });
      this.offlineStore.saveDraft(d);
    }
  }

  addSetRow(ex: ActiveExerciseItem): void {
    const last = ex.sets[ex.sets.length - 1];
    ex.sets.push({
      setOrder: ex.sets.length + 1,
      weightKg: last?.weightKg ?? 40,
      reps: last?.reps ?? 10,
      executionSec: last?.executionSec ?? (ex.isTimed ? 60 : 32),
      restTakenSec: ex.restSec,
      completed: false,
      previousWeightKg: last?.previousWeightKg,
      previousReps: last?.previousReps,
      previousVolume: last?.previousVolume,
    });
    this.onSetFieldChanged();
  }

  openSwapModal(ex: ActiveExerciseItem): void {
    this.showSwapModal.set(true);
    this.swapLoading.set(true);
    this.swapAlternatives.set([]);
    this.api.getExerciseAlternatives(ex.exerciseId).subscribe({
      next: (alts) => {
        this.swapAlternatives.set(alts);
        this.swapLoading.set(false);
      },
      error: () => this.swapLoading.set(false),
    });
  }

  applySwap(alternative: ExerciseDto): void {
    const d = this.draft();
    if (!d) return;
    const idx = d.selectedExerciseIndex;
    const oldEx = d.exercises[idx];
    this.showSwapModal.set(false);

    this.api.getLastSets(alternative.id).subscribe({
      next: (prevSets) => this.replaceExerciseAtIndex(idx, oldEx, alternative, prevSets),
      error: () => this.replaceExerciseAtIndex(idx, oldEx, alternative, []),
    });
  }

  private replaceExerciseAtIndex(
    idx: number,
    oldEx: ActiveExerciseItem,
    alt: ExerciseDto,
    prevSets: { setOrder: number; weightKg: number; reps: number; executionSec: number; volume: number }[]
  ): void {
    const d = this.draft();
    if (!d) return;

    const newSets: ActiveSetRow[] = oldEx.sets.map((s, i) => {
      const prev = prevSets.find((p) => p.setOrder === i + 1) ?? prevSets[prevSets.length - 1];
      return {
        setOrder: i + 1,
        weightKg: prev ? prev.weightKg : s.weightKg,
        reps: prev ? prev.reps : s.reps,
        executionSec: prev && alt.isTimed ? prev.executionSec : alt.isTimed ? 60 : 32,
        restTakenSec: alt.defaultRestSec,
        completed: false,
        previousWeightKg: prev?.weightKg,
        previousReps: prev?.reps,
        previousVolume: prev?.volume,
      };
    });

    const replaced: ActiveExerciseItem = {
      exerciseId: alt.id,
      exerciseName: alt.name,
      description: alt.description,
      effortCoeff: alt.effortCoeff,
      restSec: alt.defaultRestSec,
      isTimed: alt.isTimed,
      svgMapKey: alt.svgMapKey,
      muscleGroups: alt.muscleGroups,
      previousSets: prevSets,
      sets: newSets,
      swappedFromName: oldEx.exerciseName,
    };

    const updatedExercises = [...d.exercises];
    updatedExercises[idx] = replaced;
    const updatedDraft = { ...d, exercises: updatedExercises };
    this.draft.set(updatedDraft);
    this.offlineStore.saveDraft(updatedDraft);
  }

  finishWorkout(): void {
    const d = this.draft();
    if (!d) return;

    const completedSets = d.exercises.flatMap((ex) =>
      ex.sets
        .filter((s) => s.completed)
        .map((s) => ({
          exerciseId: ex.exerciseId,
          setOrder: s.setOrder,
          weightKg: Number(s.weightKg) || 0,
          reps: ex.isTimed ? 1 : Math.max(1, Number(s.reps) || 1),
          executionSec: Math.max(5, Number(s.executionSec) || 30),
          restTakenSec: Math.max(10, Number(s.restTakenSec) || ex.restSec),
        }))
    );

    if (completedSets.length === 0) return;

    const startedMs = new Date(d.startedAtUtc).getTime();
    const activeDurationSec = Math.max(120, Math.floor((Date.now() - startedMs) / 1000));

    const payload: CompleteWorkoutRequest = {
      templateId: d.templateId,
      name: d.name,
      startedAtUtc: d.startedAtUtc,
      activeDurationSec,
      sets: completedSets,
    };

    if (!this.offlineStore.isOnline()) {
      this.offlineStore.enqueuePendingSubmission(payload);
      this.offlineStore.clearDraft();
      this.timer.reset();
      this.draft.set(null);
      this.statusMessage.set(
        'Semnal slab / lipsă conexiune: sesiunea a fost salvată în siguranță în buffer-ul local și va putea fi sincronizată imediat la revenirea semnalului.'
      );
      this.router.navigate(['/dashboard']);
      return;
    }

    this.submitting.set(true);
    this.statusMessage.set('');
    this.api.completeWorkout(payload).subscribe({
      next: (summary) => {
        this.submitting.set(false);
        this.offlineStore.clearDraft();
        this.timer.reset();
        this.summaryResult.set(summary);
      },
      error: (err) => {
        this.submitting.set(false);
        if (err?.status === 0) {
          this.offlineStore.enqueuePendingSubmission(payload);
          this.offlineStore.clearDraft();
          this.timer.reset();
          this.router.navigate(['/dashboard']);
        } else {
          this.statusMessage.set(err?.error?.detail ?? 'Eroare la salvarea sesiunii. Datele rămân salvate local.');
        }
      },
    });
  }

  discardDraft(): void {
    this.offlineStore.clearDraft();
    this.timer.reset();
    this.draft.set(null);
    this.router.navigate(['/dashboard']);
  }

  onSummaryNavigate(path: string): void {
    this.summaryResult.set(null);
    this.draft.set(null);
    this.router.navigate([path]);
  }
}
