import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, catchError, debounceTime, forkJoin, of, switchMap } from 'rxjs';
import { ApiService } from '../../core/services/api.service';
import { I18nService } from '../../core/services/i18n.service';
import {
  AdminExerciseAnalyticsDto,
  ExerciseMuscleMappingDto,
  MuscleGroupDto,
  XpPreviewResponse,
} from '../../core/models/gymrpg.models';
import { MuscleHeatmapComponent } from '../../shared/components/muscle-heatmap.component';

@Component({
  selector: 'app-admin-exercises',
  standalone: true,
  imports: [CommonModule, FormsModule, MuscleHeatmapComponent],
  template: `
    <div class="space-y-5 pb-6 animate-[rise_0.4s_ease_both]">
      <section class="card overflow-hidden">
        <div class="h-1 w-full hazard-ember"></div>
        <div class="p-5 grid-texture flex items-start justify-between gap-3">
          <div>
            <span class="chip chip-ember">{{ i18n.t('adm.tag') }}</span>
            <h1 class="display text-3xl text-white mt-2">{{ i18n.t('adm.title') }}</h1>
            <p class="text-xs text-iron-400 mt-1">{{ i18n.t('adm.subtitle') }}</p>
          </div>
          <button type="button" (click)="openCreateModal()" class="btn btn-volt px-4 py-2.5 text-xs shrink-0">
            {{ i18n.t('adm.addEx') }}
          </button>
        </div>
      </section>

      @if (errorMsg()) {
        <div class="p-3 rounded-2xl bg-blood/15 border border-blood/50 text-rose-200 text-xs flex items-center justify-between gap-2 font-medium">
          <span>🚫 {{ errorMsg() }}</span>
          <button type="button" (click)="errorMsg.set('')" class="text-rose-200 font-bold text-base">&times;</button>
        </div>
      }

      @if (toastMsg()) {
        <div class="p-3 rounded-2xl bg-volt/15 border border-volt/50 text-volt-300 text-xs flex items-center justify-between gap-2 font-medium">
          <span>✓ {{ toastMsg() }}</span>
          <button type="button" (click)="toastMsg.set('')" class="text-volt font-bold text-base">&times;</button>
        </div>
      }

      @if (loading()) {
        <div class="space-y-3">
          <div class="h-32 skeleton"></div>
          <div class="h-28 skeleton"></div>
        </div>
      } @else {
        <!-- Admin Sub-Tabs -->
        <div class="segment grid-cols-2">
          <button type="button" (click)="adminTab.set('anomalies')" [class.on]="adminTab() === 'anomalies'">
            ⚠ {{ i18n.t('adm.tabAnomalies', { count: anomalies().length }) }}
          </button>
          <button type="button" (click)="adminTab.set('catalog')" [class.on]="adminTab() === 'catalog'">
            📋 {{ i18n.t('adm.tabCatalog', { count: exercises().length }) }}
          </button>
        </div>

        @if (adminTab() === 'anomalies') {
          @if (anomalies().length > 0) {
            <section class="card overflow-hidden !border-blood/55">
              <div class="h-1 w-full hazard-ember"></div>
              <div class="p-5 space-y-3.5 bg-blood/5">
                <div class="flex items-center gap-2">
                  <span class="chip chip-blood">{{ i18n.t('adm.anomaliesTitle', { count: anomalies().length }) }}</span>
                </div>

                @for (anom of anomalies(); track anom.id) {
                  <div class="card-inset p-4 !border-blood/45 space-y-3">
                    <div>
                      <div class="display text-xl text-white">{{ anom.name }}</div>
                      <p class="text-xs text-rose-200/90 mt-1.5 leading-relaxed">{{ anom.anomalyReason }}</p>
                    </div>
                    <div class="flex items-center justify-between gap-3 pt-1">
                      <div class="text-xs text-iron-400">
                        {{ i18n.t('adm.avgXp') }}: <strong class="text-blood">{{ anom.avgXpPerSession }}</strong> vs.
                        {{ i18n.t('adm.groupAvg') }}: <strong class="text-white">{{ anom.primaryGroupAvgXp }}</strong>
                      </div>
                      <button type="button" (click)="openEditModal(anom)" class="btn btn-ember px-4 py-2 text-xs shrink-0">
                        {{ i18n.t('adm.calibrateNow') }}
                      </button>
                    </div>
                  </div>
                }
              </div>
            </section>
          } @else {
            <div class="card p-8 text-center space-y-2">
              <div class="text-3xl text-volt">✓</div>
              <p class="text-sm text-iron-300 font-medium">{{ i18n.t('adm.noAnomalies') }}</p>
            </div>
          }
        }

        @if (adminTab() === 'catalog') {
          <!-- Muscle Filter -->
          <div class="flex items-center gap-2 overflow-x-auto pb-1">
            <button
              type="button"
              (click)="selectedMuscleFilter.set(null)"
              class="px-3.5 py-2 rounded-xl border font-display font-bold uppercase text-xs tracking-wider shrink-0 transition"
              [class]="selectedMuscleFilter() === null
                ? 'bg-volt text-iron-950 border-volt'
                : 'bg-iron-900 border-iron-800 text-iron-400 hover:text-white'">
              {{ i18n.t('adm.all', { count: exercises().length }) }}
            </button>
            @for (mg of muscleGroups(); track mg.id) {
              <button
                type="button"
                (click)="selectedMuscleFilter.set(mg.id)"
                class="px-3.5 py-2 rounded-xl border font-display font-bold uppercase text-xs tracking-wider shrink-0 transition"
                [class]="selectedMuscleFilter() === mg.id
                  ? 'bg-volt text-iron-950 border-volt'
                  : 'bg-iron-900 border-iron-800 text-iron-400 hover:text-white'">
                {{ i18n.muscleName(mg.name) }}
              </button>
            }
          </div>

          <!-- Exercise List -->
          <div class="space-y-3.5">
            @for (ex of filteredExercises(); track ex.id) {
              <div
                class="card p-4 space-y-3.5 transition"
                [class]="ex.isXpAnomaly ? '!border-blood/60' : !ex.isActive ? 'opacity-55' : ''">
                <div class="flex items-start justify-between gap-2.5">
                  <div class="min-w-0">
                    <div class="flex items-center gap-1.5 flex-wrap">
                      <h3 class="text-sm font-bold text-white">{{ ex.name }}</h3>
                      @if (ex.isXpAnomaly) {
                        <span class="chip chip-blood">{{ i18n.t('adm.anomalyChip') }}</span>
                      }
                      @if (ex.isTimed) {
                        <span class="chip chip-ice">{{ i18n.t('adm.timed') }}</span>
                      }
                      @if (!ex.isActive) {
                        <span class="chip chip-iron">{{ i18n.t('adm.inactive') }}</span>
                      }
                    </div>
                    <div class="flex flex-wrap gap-1.5 mt-2">
                      @for (m of ex.muscleGroups; track m.muscleGroupId) {
                        <span class="chip" [class]="m.isPrimary ? 'chip-blood' : 'chip-ember'">
                          {{ i18n.muscleName(m.name) }} {{ m.isPrimary ? '100%' : '40%' }}
                        </span>
                      }
                    </div>
                  </div>

                  <div class="flex gap-1.5 shrink-0">
                    <button type="button" (click)="openEditModal(ex)" class="btn btn-ghost !text-volt px-3 py-1.5 text-[11px]">
                      {{ i18n.t('adm.calibrate') }}
                    </button>
                    @if (ex.isActive) {
                      <button
                        type="button"
                        [disabled]="deletingId() === ex.id"
                        (click)="deleteExercise(ex)"
                        class="btn btn-danger px-2.5 py-1.5 text-[11px]">
                        ✕
                      </button>
                    } @else {
                      <button
                        type="button"
                        [disabled]="deletingId() === ex.id"
                        (click)="reactivateExercise(ex)"
                        class="btn btn-ghost !border-volt/50 !text-volt px-2.5 py-1.5 text-[11px]">
                        {{ i18n.t('adm.reactivate') }}
                      </button>
                    }
                  </div>
                </div>

                <div class="grid grid-cols-4 gap-2 text-center">
                  <div class="card-inset p-2.5">
                    <div class="num text-lg text-volt">{{ ex.effortCoeff | number: '1.2-2' }}</div>
                    <div class="eyebrow text-[8px]">{{ i18n.t('adm.coeff') }}</div>
                  </div>
                  <div class="card-inset p-2.5">
                    <div class="num text-lg text-ice">{{ ex.defaultRestSec }}s</div>
                    <div class="eyebrow text-[8px]">{{ i18n.t('adm.rest') }}</div>
                  </div>
                  <div class="card-inset p-2.5">
                    <div class="num text-lg text-white">{{ ex.sessionsCount }}</div>
                    <div class="eyebrow text-[8px]">{{ i18n.t('adm.sessions') }}</div>
                  </div>
                  <div class="card-inset p-2.5">
                    <div class="num text-lg" [class]="ex.isXpAnomaly ? 'text-blood' : 'text-gold'">
                      {{ ex.avgXpPerSession }}
                    </div>
                    <div class="eyebrow text-[8px]">{{ i18n.t('adm.avgXp') }}</div>
                  </div>
                </div>
              </div>
            }
          </div>
        }
      }
    </div>

    <!-- Calibration Modal -->
    @if (showModal()) {
      <div class="backdrop">
        <div class="sheet !border-ember/50 space-y-4">
          <div class="flex items-start justify-between gap-2">
            <div>
              <span class="eyebrow text-ember">{{ i18n.t('adm.modalTag') }}</span>
              <h3 class="display text-2xl text-white mt-0.5">
                {{ editingId() ? i18n.t('adm.modalEdit') : i18n.t('adm.modalCreate') }}
              </h3>
            </div>
            <button type="button" (click)="showModal.set(false)" class="btn btn-ghost w-8 h-8 text-base">&times;</button>
          </div>

          @if (formError()) {
            <div class="p-2.5 rounded-xl bg-blood/15 border border-blood/50 text-rose-200 text-xs">
              {{ formError() }}
            </div>
          }

          <div class="card-inset p-3.5 space-y-3">
            <div class="eyebrow text-volt text-center">{{ i18n.t('adm.liveSvg') }}</div>
            <app-muscle-heatmap [muscleGroups]="previewMuscleMappings()" [compact]="true" [showLegend]="true"></app-muscle-heatmap>

            <div class="pt-3 border-t border-iron-800 space-y-2.5">
              <div class="flex items-center justify-between text-xs">
                <span class="font-display font-bold uppercase tracking-wider text-iron-300">{{ i18n.t('adm.simTitle') }}</span>
                <span class="text-[11px] text-iron-400">
                  {{ formIsTimed ? simExecSec + 's' : simWeight + ' kg × ' + simReps }} (+10%)
                </span>
              </div>

              <div class="grid grid-cols-2 gap-2">
                @if (!formIsTimed) {
                  <div>
                    <label class="field-label text-[10px]">{{ i18n.t('adm.testWeight') }}</label>
                    <input type="number" min="0" [(ngModel)]="simWeight" (ngModelChange)="refreshXpPreview(true)"
                      class="field !py-1.5 text-center num text-lg" />
                  </div>
                  <div>
                    <label class="field-label text-[10px]">{{ i18n.t('adm.testReps') }}</label>
                    <input type="number" min="1" [(ngModel)]="simReps" (ngModelChange)="refreshXpPreview(true)"
                      class="field !py-1.5 text-center num text-lg" />
                  </div>
                } @else {
                  <div class="col-span-2">
                    <label class="field-label text-[10px]">{{ i18n.t('adm.testDuration') }}</label>
                    <input type="number" min="1" [(ngModel)]="simExecSec" (ngModelChange)="refreshXpPreview(true)"
                      class="field !py-1.5 text-center num text-lg" />
                  </div>
                }
              </div>

              @if (previewResult(); as pr) {
                <div class="grid grid-cols-3 gap-1.5 text-center pt-1">
                  <div class="p-2 rounded-xl bg-iron-900 border border-iron-800">
                    <div class="num text-lg text-blood">+{{ pr.primaryMuscleXp }}</div>
                    <div class="eyebrow text-[8px]">{{ i18n.t('adm.primary') }}</div>
                  </div>
                  <div class="p-2 rounded-xl bg-iron-900 border border-iron-800">
                    <div class="num text-lg text-ember">+{{ pr.secondaryMuscleXpEach }}</div>
                    <div class="eyebrow text-[8px]">{{ i18n.t('adm.perSecondary') }}</div>
                  </div>
                  <div class="p-2 rounded-xl bg-volt/10 border border-volt/40">
                    <div class="num text-lg text-volt">+{{ pr.totalXpAllMuscles }}</div>
                    <div class="eyebrow text-[8px] text-volt">{{ i18n.t('adm.totalSet') }}</div>
                  </div>
                </div>
                @if (initialPreviewResult(); as initPr) {
                  @if (initPr.primaryMuscleXp !== pr.primaryMuscleXp) {
                    <div class="text-xs text-center font-bold"
                      [class]="pr.primaryMuscleXp < initPr.primaryMuscleXp ? 'text-volt' : 'text-gold'">
                      {{ i18n.t('adm.impact') }}: {{ initPr.primaryMuscleXp }} XP → {{ pr.primaryMuscleXp }} XP
                      ({{ xpDiffPercent(initPr.primaryMuscleXp, pr.primaryMuscleXp) }})
                    </div>
                  }
                }
              }
            </div>
          </div>

          <div class="space-y-3">
            <div>
              <label class="field-label">{{ i18n.t('adm.exName') }}</label>
              <input [(ngModel)]="formName" [placeholder]="i18n.t('adm.exNamePh')" class="field" />
            </div>

            <div>
              <label class="field-label">{{ i18n.t('adm.exDesc') }}</label>
              <input [(ngModel)]="formDesc" [placeholder]="i18n.t('adm.exDescPh')" class="field" />
            </div>

            <div class="card-inset p-3 space-y-2">
              <div class="flex items-center justify-between">
                <label class="field-label !mb-0">{{ i18n.t('adm.coeffRange') }}</label>
                <span class="num text-2xl text-volt">{{ formEffortCoeff | number: '1.2-2' }}</span>
              </div>
              <input
                type="range"
                min="0.80"
                max="1.50"
                step="0.05"
                [(ngModel)]="formEffortCoeff"
                (ngModelChange)="refreshXpPreview()"
                class="w-full range-volt" />
              <div class="flex justify-between text-[10px] text-iron-500">
                <span>{{ i18n.t('adm.isoLight') }}</span>
                <span>{{ i18n.t('adm.standard') }}</span>
                <span>{{ i18n.t('adm.compoundMax') }}</span>
              </div>
            </div>

            <div class="grid grid-cols-2 gap-2.5">
              <div>
                <label class="field-label">{{ i18n.t('adm.restSec') }}</label>
                <input type="number" min="15" max="300" step="5" [(ngModel)]="formRestSec" class="field" />
              </div>
              <div class="flex items-end">
                <label class="flex items-center gap-2 p-2.5 w-full rounded-xl bg-iron-950 border border-iron-700 text-xs text-iron-300 cursor-pointer">
                  <input type="checkbox" [(ngModel)]="formIsTimed" (ngModelChange)="refreshXpPreview(true)" class="accent-volt" />
                  <span>{{ i18n.t('adm.isometric') }}</span>
                </label>
              </div>
            </div>

            <div>
              <label class="field-label">{{ i18n.t('adm.primaryMuscle') }}</label>
              <select [ngModel]="formPrimaryMgId()" (ngModelChange)="onPrimaryChanged($event)" class="field">
                @for (mg of muscleGroups(); track mg.id) {
                  <option [ngValue]="mg.id">{{ i18n.muscleName(mg.name) }}</option>
                }
              </select>
            </div>

            <div>
              <label class="field-label">{{ i18n.t('adm.secondaryMuscles') }}</label>
              <div class="grid grid-cols-3 gap-1.5">
                @for (mg of muscleGroups(); track mg.id) {
                  <button
                    type="button"
                    [disabled]="mg.id === formPrimaryMgId()"
                    (click)="toggleSecondary(mg.id)"
                    class="py-2 px-2 rounded-xl border font-display font-bold uppercase text-xs tracking-wide transition disabled:opacity-25"
                    [class]="formSecondaryMgIds().has(mg.id)
                      ? 'bg-ember/20 border-ember text-ember-300'
                      : 'bg-iron-950 border-iron-800 text-iron-400'">
                    {{ i18n.muscleName(mg.name) }}
                  </button>
                }
              </div>
            </div>
          </div>

          <button type="button" (click)="saveExercise()" [disabled]="saving()" class="btn btn-volt btn-shine w-full py-3.5 text-sm">
            {{ saving() ? i18n.t('adm.saving') : editingId() ? i18n.t('adm.saveEdit') : i18n.t('adm.saveCreate') }}
          </button>
        </div>
      </div>
    }
  `,
})
export class AdminExercisesComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly destroyRef = inject(DestroyRef);
  readonly i18n = inject(I18nService);

  private readonly previewTrigger$ = new Subject<{ updateBaseline: boolean }>();
  private initialEffortCoeff: number | null = null;
  private initialSecondaryCount = 0;

  readonly loading = signal(true);
  readonly adminTab = signal<'anomalies' | 'catalog'>('anomalies');
  readonly saving = signal(false);
  readonly deletingId = signal<string | null>(null);
  readonly exercises = signal<AdminExerciseAnalyticsDto[]>([]);
  readonly muscleGroups = signal<MuscleGroupDto[]>([]);
  readonly selectedMuscleFilter = signal<number | null>(null);
  readonly toastMsg = signal('');
  readonly errorMsg = signal('');

  readonly showModal = signal(false);
  readonly editingId = signal<string | null>(null);
  readonly formError = signal('');
  readonly formPrimaryMgId = signal<number>(3);
  readonly formSecondaryMgIds = signal<Set<number>>(new Set());
  readonly previewResult = signal<XpPreviewResponse | null>(null);
  readonly initialPreviewResult = signal<XpPreviewResponse | null>(null);

  formName = '';
  formDesc = '';
  formEffortCoeff = 1.0;
  formRestSec = 75;
  formIsTimed = false;
  formSvgMapKey = 'custom_exercise';

  simWeight = 100;
  simReps = 10;
  simExecSec = 60;

  readonly anomalies = computed(() => this.exercises().filter((e) => e.isXpAnomaly));

  readonly filteredExercises = computed(() => {
    const mg = this.selectedMuscleFilter();
    const list = this.exercises();
    if (mg === null) return list;
    return list.filter((e) => e.muscleGroups.some((m) => m.isPrimary && m.muscleGroupId === mg));
  });

  readonly previewMuscleMappings = computed<ExerciseMuscleMappingDto[]>(() => {
    const groups = this.muscleGroups();
    const primaryId = this.formPrimaryMgId();
    const result: ExerciseMuscleMappingDto[] = [];
    const primary = groups.find((g) => g.id === primaryId);
    if (primary) {
      result.push({
        muscleGroupId: primary.id,
        code: primary.code,
        name: primary.name,
        svgZoneCode: primary.svgZoneCode,
        isPrimary: true,
        activationWeight: 1.0,
      });
    }
    for (const secId of this.formSecondaryMgIds()) {
      if (secId === primaryId) continue;
      const sec = groups.find((g) => g.id === secId);
      if (sec) {
        result.push({
          muscleGroupId: sec.id,
          code: sec.code,
          name: sec.name,
          svgZoneCode: sec.svgZoneCode,
          isPrimary: false,
          activationWeight: 0.4,
        });
      }
    }
    return result;
  });

  ngOnInit(): void {
    this.previewTrigger$
      .pipe(
        debounceTime(120),
        switchMap(({ updateBaseline }) => {
          const coeff = Number(this.formEffortCoeff);
          if (!Number.isFinite(coeff) || coeff < 0.8 || coeff > 1.5) return of(null);

          const safeWeight = Math.min(1000, Math.max(0, Number(this.simWeight) || 0));
          const safeReps = Math.min(500, Math.max(1, Math.round(Number(this.simReps) || 1)));
          const safeExec = Math.min(3600, Math.max(1, Math.round(Number(this.simExecSec) || 60)));

          const currentReq = this.api
            .previewXp({
              effortCoeff: coeff,
              weightKg: safeWeight,
              reps: safeReps,
              isTimed: this.formIsTimed,
              executionSec: safeExec,
              secondaryMuscleCount: this.formSecondaryMgIds().size,
              includeOverloadBonus: false,
              includeTimerBonus: true,
            })
            .pipe(catchError(() => of(null)));

          if (updateBaseline && this.editingId() && this.initialEffortCoeff !== null) {
            const baselineReq = this.api
              .previewXp({
                effortCoeff: this.initialEffortCoeff,
                weightKg: safeWeight,
                reps: safeReps,
                isTimed: this.formIsTimed,
                executionSec: safeExec,
                secondaryMuscleCount: this.initialSecondaryCount,
                includeOverloadBonus: false,
                includeTimerBonus: true,
              })
              .pipe(catchError(() => of(null)));

            return forkJoin({ current: currentReq, baseline: baselineReq });
          }

          return forkJoin({ current: currentReq, baseline: of(undefined) });
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((res) => {
        if (!res) return;
        this.previewResult.set(res.current);
        if (res.baseline !== undefined) this.initialPreviewResult.set(res.baseline);
      });

    this.api.getMuscleGroups().subscribe({
      next: (mgs) => this.muscleGroups.set(mgs),
      error: () => {},
    });
    this.loadExercises();
  }

  loadExercises(silent = false): void {
    if (!silent) {
      this.loading.set(true);
    }
    this.errorMsg.set('');
    this.api.getAdminExercises().subscribe({
      next: (list) => {
        this.exercises.set(list);
        if (!silent && !list.some((e) => e.isXpAnomaly)) {
          this.adminTab.set('catalog');
        }
        this.loading.set(false);
      },
      error: (err) => {
        this.loading.set(false);
        this.errorMsg.set(err?.error?.detail ?? this.i18n.t('common.loadError'));
      },
    });
  }

  openCreateModal(): void {
    this.editingId.set(null);
    this.initialEffortCoeff = null;
    this.initialSecondaryCount = 0;
    this.formError.set('');
    this.formName = '';
    this.formDesc = '';
    this.formEffortCoeff = 1.15;
    this.formRestSec = 75;
    this.formIsTimed = false;
    this.formSvgMapKey = 'custom_exercise';
    this.formPrimaryMgId.set(3);
    this.formSecondaryMgIds.set(new Set([6]));
    this.simWeight = 100;
    this.simReps = 10;
    this.simExecSec = 60;
    this.initialPreviewResult.set(null);
    this.showModal.set(true);
    this.refreshXpPreview(false);
  }

  openEditModal(ex: AdminExerciseAnalyticsDto): void {
    this.editingId.set(ex.id);
    this.formError.set('');
    this.formName = ex.name;
    this.formDesc = ex.description;
    this.formEffortCoeff = ex.effortCoeff;
    this.formRestSec = ex.defaultRestSec;
    this.formIsTimed = ex.isTimed;
    this.formSvgMapKey = ex.svgMapKey;

    const primary = ex.muscleGroups.find((m) => m.isPrimary);
    const secondaries = ex.muscleGroups.filter((m) => !m.isPrimary).map((m) => m.muscleGroupId);
    this.formPrimaryMgId.set(primary?.muscleGroupId ?? 1);
    this.formSecondaryMgIds.set(new Set(secondaries));

    this.initialEffortCoeff = ex.effortCoeff;
    this.initialSecondaryCount = secondaries.length;

    this.simWeight = ex.svgMapKey === 'legs_press' ? 200 : 100;
    this.simReps = 10;
    this.simExecSec = 60;
    this.showModal.set(true);
    this.refreshXpPreview(true);
  }

  onPrimaryChanged(primaryId: number): void {
    this.formPrimaryMgId.set(Number(primaryId));
    const copy = new Set(this.formSecondaryMgIds());
    copy.delete(this.formPrimaryMgId());
    this.formSecondaryMgIds.set(copy);
    this.refreshXpPreview(false);
  }

  toggleSecondary(mgId: number): void {
    if (mgId === this.formPrimaryMgId()) return;
    const copy = new Set(this.formSecondaryMgIds());
    if (copy.has(mgId)) copy.delete(mgId);
    else copy.add(mgId);
    this.formSecondaryMgIds.set(copy);
    this.refreshXpPreview(false);
  }

  refreshXpPreview(updateBaseline = false): void {
    this.previewTrigger$.next({ updateBaseline });
  }

  saveExercise(): void {
    this.formError.set('');
    this.saving.set(true);

    const payload = {
      name: this.formName.trim(),
      description: this.formDesc.trim(),
      effortCoeff: Number(this.formEffortCoeff),
      defaultRestSec: Math.round(Number(this.formRestSec)),
      isTimed: this.formIsTimed,
      svgMapKey: this.formSvgMapKey,
      primaryMuscleGroupId: this.formPrimaryMgId(),
      secondaryMuscleGroupIds: Array.from(this.formSecondaryMgIds()),
    };

    const id = this.editingId();
    const obs = id ? this.api.updateExercise(id, payload) : this.api.createExercise(payload);

    obs.subscribe({
      next: (saved) => {
        this.saving.set(false);
        this.showModal.set(false);
        this.toastMsg.set(
          id
            ? this.i18n.t('adm.toastUpdated', { name: saved.name, ci: saved.effortCoeff, rest: saved.defaultRestSec })
            : this.i18n.t('adm.toastCreated', { name: saved.name })
        );
        this.loadExercises(true);
      },
      error: (err) => {
        this.saving.set(false);
        this.formError.set(err?.error?.detail ?? this.i18n.t('adm.saveErr'));
      },
    });
  }

  deleteExercise(ex: AdminExerciseAnalyticsDto): void {
    if (this.deletingId() || !ex.isActive) return;
    if (typeof window !== 'undefined' && !window.confirm(this.i18n.t('adm.deleteConfirm', { name: ex.name }))) {
      return;
    }

    this.deletingId.set(ex.id);
    this.errorMsg.set('');
    this.api.deleteExercise(ex.id).subscribe({
      next: () => {
        this.deletingId.set(null);
        this.toastMsg.set(this.i18n.t('adm.toastDeleted', { name: ex.name }));
        this.loadExercises(true);
      },
      error: (err) => {
        this.deletingId.set(null);
        this.errorMsg.set(err?.error?.detail ?? this.i18n.t('adm.deleteErr'));
      },
    });
  }

  reactivateExercise(ex: AdminExerciseAnalyticsDto): void {
    if (this.deletingId() || ex.isActive) return;
    this.deletingId.set(ex.id);
    this.errorMsg.set('');
    this.api.reactivateExercise(ex.id).subscribe({
      next: () => {
        this.deletingId.set(null);
        this.toastMsg.set(this.i18n.t('adm.toastReactivated', { name: ex.name }));
        this.loadExercises(true);
      },
      error: (err) => {
        this.deletingId.set(null);
        this.errorMsg.set(err?.error?.detail ?? this.i18n.t('common.saveError'));
      },
    });
  }

  xpDiffPercent(oldVal: number, newVal: number): string {
    if (oldVal <= 0) return '0%';
    const diff = Math.round(((newVal - oldVal) / oldVal) * 100);
    return diff > 0 ? `+${diff}%` : `${diff}%`;
  }
}
