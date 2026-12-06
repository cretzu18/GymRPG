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
    <div class="space-y-4 pb-6">
      @if (loading()) {
        <div class="p-8 text-center text-slate-400 text-sm">Se pregătește sesiunea de antrenament...</div>
      } @else if (!draft()) {
        <!-- Selector rapid șablon dacă s-a intrat direct pe /workout fără draft activ -->
        <div class="space-y-3">
          <div class="p-4 rounded-2xl bg-slate-900 border border-slate-800">
            <h1 class="text-lg font-bold text-white">Începe o sesiune în sală</h1>
            <p class="text-xs text-slate-400 mt-1">Alege unul dintre șabloanele tale pre-completate automat cu greutățile din ultima sesiune (CF4).</p>
          </div>
          @for (tpl of templates(); track tpl.id) {
            <button
              type="button"
              (click)="startFromTemplate(tpl.id)"
              class="w-full text-left p-4 rounded-2xl bg-slate-900 border border-slate-800 hover:border-cyan-500/50 transition">
              <div class="text-sm font-bold text-white">{{ tpl.name }}</div>
              <div class="text-xs text-slate-400 mt-0.5">{{ tpl.exercises.length }} exerciții · {{ tpl.description }}</div>
            </button>
          }
        </div>
      } @else if (draft(); as d) {
        <!-- Header Sesiune + Indicator Offline/LocalStorage (CNF4) -->
        <div class="flex items-center justify-between gap-2">
          <div class="min-w-0">
            <h1 class="text-base font-extrabold text-white truncate">{{ d.name }}</h1>
            <div class="flex items-center gap-2 text-[11px] text-slate-400 mt-0.5">
              <span>{{ completedSetsCount() }}/{{ totalSetsCount() }} serii bifate</span>
              <span>·</span>
              @if (offlineStore.isOnline()) {
                <span class="text-emerald-400">● Salvat local</span>
              } @else {
                <span class="text-amber-300 font-semibold">● Offline (buffer activ)</span>
              }
            </div>
          </div>
          <button
            type="button"
            (click)="discardDraft()"
            class="px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-[11px] text-slate-400 hover:text-red-300">
            Anulează
          </button>
        </div>

        <!-- Ecran 2 Jumătatea Superioară: Cronometru Dual-Mode + Hartă Anatomică Live SVG -->
        @if (currentExercise(); as curEx) {
          <section class="p-3.5 rounded-2xl bg-slate-900 border border-slate-800 shadow-xl">
            <div class="grid grid-cols-2 gap-3 items-center">
              <!-- Stânga: Cronometru Dual-Mode Circular -->
              <div class="flex flex-col items-center">
                <div class="relative w-32 h-32 flex items-center justify-center">
                  <svg class="w-full h-full -rotate-90" viewBox="0 0 120 120">
                    <circle cx="60" cy="60" r="52" fill="none" stroke="#1e293b" stroke-width="8" />
                    <circle
                      cx="60"
                      cy="60"
                      r="52"
                      fill="none"
                      [attr.stroke]="timerRingColor()"
                      stroke-width="8"
                      stroke-linecap="round"
                      [attr.stroke-dasharray]="326.7"
                      [attr.stroke-dashoffset]="timerStrokeOffset()"
                      class="transition-all duration-300" />
                  </svg>
                  <div class="absolute inset-0 flex flex-col items-center justify-center text-center">
                    <span class="text-[9px] font-bold uppercase tracking-wider"
                      [class]="timer.mode() === 'execution' ? 'text-cyan-300' : timer.mode() === 'rest' ? 'text-emerald-300' : 'text-slate-400'">
                      {{ timer.mode() === 'execution' ? 'EXECUȚIE' : timer.mode() === 'rest' ? 'PAUZĂ' : 'CRONOMETRU' }}
                    </span>
                    <span class="text-2xl font-black tabular-nums text-white leading-tight mt-0.5">
                      @if (timer.mode() === 'rest') {
                        {{ timer.restOvertimeSec() > 0 ? '+' + timer.formatClock(timer.restOvertimeSec()) : timer.formatClock(timer.remainingRestSec()) }}
                      } @else if (timer.mode() === 'execution') {
                        {{ timer.formatClock(timer.elapsedSec()) }}
                      } @else {
                        {{ timer.formatClock(curEx.restSec) }}
                      }
                    </span>
                    <span class="text-[9px] text-slate-400 mt-0.5">
                      Țintă: {{ curEx.restSec }}s ±15s
                    </span>
                  </div>
                </div>

                @if (timer.mode() === 'rest' && timer.isInOptimalRestZone()) {
                  <span class="mt-1 px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px] font-bold">
                    ✓ Fereastră +10% XP
                  </span>
                }

                <div class="flex gap-1.5 mt-2 w-full">
                  <button
                    type="button"
                    (click)="timer.startExecution(curEx.restSec)"
                    class="flex-1 py-1.5 px-2 rounded-lg text-[11px] font-bold transition"
                    [class]="timer.mode() === 'execution'
                      ? 'bg-cyan-500 text-slate-950'
                      : 'bg-slate-800 text-cyan-300 hover:bg-slate-700'">
                    ▶ Serie
                  </button>
                  @if (timer.mode() === 'rest') {
                    <button
                      type="button"
                      (click)="timer.skipRest()"
                      class="py-1.5 px-2 rounded-lg bg-slate-800 text-slate-300 text-[11px] font-semibold">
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

          <!-- Bara de Exerciții (Selector rapid) -->
          <div class="flex items-center gap-2 overflow-x-auto pb-1">
            @for (ex of d.exercises; track ex.exerciseId + '-' + $index; let idx = $index) {
              <button
                type="button"
                (click)="selectExercise(idx)"
                class="px-3 py-2 rounded-xl border text-xs font-semibold whitespace-nowrap transition shrink-0"
                [class]="d.selectedExerciseIndex === idx
                  ? 'bg-cyan-500/20 border-cyan-400 text-white'
                  : 'bg-slate-900 border-slate-800 text-slate-400'">
                {{ idx + 1 }}. {{ ex.exerciseName.split('(')[0].trim() }}
                <span class="ml-1 text-[10px] opacity-75">
                  ({{ countCompleted(ex) }}/{{ ex.sets.length }})
                </span>
              </button>
            }
          </div>

          <!-- Card Exercițiu Curent + Înlocuire Aparat Ocupat (CF2) + Tabel Serii (CF3 & CF4) -->
          <section class="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-3">
            <div class="flex items-start justify-between gap-2">
              <div class="min-w-0">
                <h2 class="text-base font-bold text-white leading-snug">{{ curEx.exerciseName }}</h2>
                <div class="flex flex-wrap items-center gap-2 mt-1 text-[11px] text-slate-400">
                  <span>Coef. Ci: <strong class="text-slate-200">{{ curEx.effortCoeff }}</strong></span>
                  <span>·</span>
                  <span>Pauză: <strong class="text-slate-200">{{ curEx.restSec }}s</strong></span>
                  @if (curEx.swappedFromName) {
                    <span class="px-1.5 py-0.5 rounded bg-purple-500/15 text-purple-300 text-[10px]">
                      Înlocuit din {{ curEx.swappedFromName.split('(')[0].trim() }}
                    </span>
                  }
                </div>
              </div>

              <!-- Buton Swap Aparat Ocupat (CF2) -->
              <button
                type="button"
                (click)="openSwapModal(curEx)"
                class="px-2.5 py-1.5 rounded-xl bg-amber-500/15 border border-amber-500/40 text-amber-300 text-[11px] font-bold shrink-0 hover:bg-amber-500/25 transition">
                ↻ Aparat ocupat
              </button>
            </div>

            <!-- Tabel Serii Mobile-First -->
            <div class="space-y-2">
              @for (row of curEx.sets; track row.setOrder; let sIdx = $index) {
                <div
                  class="p-2.5 rounded-xl border transition"
                  [class]="row.completed
                    ? 'bg-emerald-950/30 border-emerald-500/50'
                    : 'bg-slate-950 border-slate-800'">
                  <div class="flex items-center justify-between mb-1.5">
                    <div class="flex items-center gap-2">
                      <span class="w-6 h-6 rounded-lg bg-slate-800 text-xs font-bold flex items-center justify-center text-slate-200">
                        {{ row.setOrder }}
                      </span>
                      @if (row.previousVolume) {
                        <span class="text-[11px] text-slate-400">
                          Ant: {{ curEx.isTimed ? row.previousReps + 's' : row.previousWeightKg + ' kg × ' + row.previousReps }}
                        </span>
                      } @else {
                        <span class="text-[11px] text-slate-500">Fără istoric anterior</span>
                      }
                    </div>

                    @if (isOverloadPr(curEx, row)) {
                      <span class="animate-pr-badge px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/60 text-emerald-300 text-[10px] font-extrabold">
                        ⚡ PR +15% Overload!
                      </span>
                    }
                  </div>

                  <div class="flex items-center gap-2">
                    @if (curEx.isTimed) {
                      <div class="flex-1">
                        <label class="block text-[10px] text-slate-400 mb-0.5">Durată (secunde)</label>
                        <input
                          type="number"
                          min="5"
                          [(ngModel)]="row.executionSec"
                          (ngModelChange)="onSetFieldChanged()"
                          class="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-sm font-bold text-white text-center" />
                      </div>
                    } @else {
                      <div class="flex-1">
                        <label class="block text-[10px] text-slate-400 mb-0.5">Greutate (kg)</label>
                        <input
                          type="number"
                          step="2.5"
                          min="0"
                          [(ngModel)]="row.weightKg"
                          (ngModelChange)="onSetFieldChanged()"
                          class="w-full px-2.5 py-2 rounded-lg bg-slate-900 border border-slate-700 text-sm font-bold text-white text-center" />
                      </div>
                      <div class="flex-1">
                        <label class="block text-[10px] text-slate-400 mb-0.5">Repetări</label>
                        <input
                          type="number"
                          min="1"
                          [(ngModel)]="row.reps"
                          (ngModelChange)="onSetFieldChanged()"
                          class="w-full px-2.5 py-2 rounded-lg bg-slate-900 border border-slate-700 text-sm font-bold text-white text-center" />
                      </div>
                    }

                    <!-- Buton tactil mare de bifare serie -->
                    <div class="pt-4">
                      <button
                        type="button"
                        (click)="toggleSetCompleted(curEx, sIdx)"
                        class="h-10 px-4 rounded-xl font-extrabold text-sm transition active:scale-95"
                        [class]="row.completed
                          ? 'bg-emerald-500 text-slate-950 shadow-lg shadow-emerald-500/20'
                          : 'bg-slate-800 text-slate-200 border border-slate-700 hover:border-cyan-500'">
                        {{ row.completed ? '✓ Gata' : 'Bifează' }}
                      </button>
                    </div>
                  </div>
                </div>
              }
            </div>

            <button
              type="button"
              (click)="addSetRow(curEx)"
              class="w-full py-2 rounded-xl border border-dashed border-slate-700 text-xs font-semibold text-slate-400 hover:text-cyan-300 hover:border-cyan-500/50 transition">
              + Adaugă serie suplimentară
            </button>
          </section>
        }

        <!-- Mesaj feedback offline sau eroare -->
        @if (statusMessage()) {
          <div class="p-3.5 rounded-xl bg-amber-500/15 border border-amber-500/40 text-amber-200 text-xs">
            {{ statusMessage() }}
          </div>
        }

        <!-- Buton Finalizare Antrenament -->
        <button
          type="button"
          (click)="finishWorkout()"
          [disabled]="submitting() || completedSetsCount() === 0"
          class="w-full py-3.5 rounded-2xl bg-gradient-to-r from-cyan-500 to-emerald-500 text-slate-950 font-extrabold text-sm shadow-xl shadow-cyan-500/20 active:scale-[0.99] transition disabled:opacity-40">
          {{ submitting() ? 'Se calculează XP & recompense...' : '🏁 Finalizează antrenamentul (' + completedSetsCount() + ' serii)' }}
        </button>
      }
    </div>

    <!-- Modal Înlocuire Aparat Ocupat (CF2) -->
    @if (showSwapModal()) {
      <div class="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-4">
        <div class="w-full max-w-md bg-slate-900 border border-amber-500/40 rounded-2xl p-5 space-y-3">
          <div class="flex items-center justify-between">
            <div>
              <h3 class="text-base font-bold text-white">Aparat ocupat? Alege o alternativă</h3>
              <p class="text-[11px] text-slate-400">Aceeași grupă musculară principală — păstrezi punctarea XP!</p>
            </div>
            <button type="button" (click)="showSwapModal.set(false)" class="text-slate-400 hover:text-white text-xl">&times;</button>
          </div>

          @if (swapLoading()) {
            <div class="py-6 text-center text-xs text-slate-400">Se caută exerciții echivalente...</div>
          } @else if (swapAlternatives().length === 0) {
            <div class="py-6 text-center text-xs text-slate-400">Nu s-au găsit alternative active (verifică conexiunea).</div>
          } @else {
            <div class="space-y-2 max-h-72 overflow-y-auto">
              @for (alt of swapAlternatives(); track alt.id) {
                <button
                  type="button"
                  (click)="applySwap(alt)"
                  class="w-full text-left p-3 rounded-xl bg-slate-950 border border-slate-800 hover:border-cyan-400 transition">
                  <div class="flex items-center justify-between gap-2">
                    <span class="text-sm font-bold text-white">{{ alt.name }}</span>
                    <span class="text-[11px] text-cyan-300 font-semibold shrink-0">Ci {{ alt.effortCoeff }}</span>
                  </div>
                  <div class="text-[11px] text-slate-400 mt-0.5">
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

  readonly timerRingColor = computed(() => {
    if (this.timer.mode() === 'execution') return '#22d3ee';
    if (this.timer.mode() === 'rest') {
      if (this.timer.restOvertimeSec() > 15) return '#ef4444';
      if (this.timer.isInOptimalRestZone()) return '#10b981';
      return '#38bdf8';
    }
    return '#334155';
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
      // Prima serie dintr-un exercițiu pornește cu pauza recomandată, următoarele măsoară pauza reală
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

    // Preluăm eventualele seturi anterioare (CF4) ale noului exercițiu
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

    // Dacă dispozitivul este offline în sala de fitness (CNF4), salvăm în coada locală fără pierderi!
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
