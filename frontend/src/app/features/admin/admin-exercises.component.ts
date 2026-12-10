import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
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
    <div class="space-y-4 pb-6 animate-[rise_0.4s_ease_both]">
      <section class="card overflow-hidden">
        <div class="h-1 w-full hazard-ember"></div>
        <div class="p-4 grid-texture flex items-start justify-between gap-2">
          <div>
            <span class="chip chip-ember">{{ i18n.t('adm.tag') }}</span>
            <h1 class="display text-3xl text-white mt-2">{{ i18n.t('adm.title') }}</h1>
            <p class="text-xs text-iron-400 mt-0.5">{{ i18n.t('adm.subtitle') }}</p>
          </div>
          <button type="button" (click)="openCreateModal()" class="btn btn-volt px-3.5 py-2 text-xs shrink-0">
            {{ i18n.t('adm.addEx') }}
          </button>
        </div>
      </section>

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
        @if (anomalies().length > 0) {
          <section class="card overflow-hidden !border-blood/60">
            <div class="h-1 w-full hazard-ember"></div>
            <div class="p-4 space-y-2.5 bg-blood/5">
              <div class="flex items-center gap-2">
                <span class="chip chip-blood">{{ i18n.t('adm.anomaliesTitle', { count: anomalies().length }) }}</span>
              </div>

              @for (anom of anomalies(); track anom.id) {
                <div class="card-inset p-3.5 !border-blood/45 space-y-2.5">
                  <div>
                    <div class="display text-xl text-white">{{ anom.name }}</div>
                    <p class="text-xs text-rose-200/90 mt-1 leading-relaxed">{{ anom.anomalyReason }}</p>
                  </div>
                  <div class="flex items-center justify-between gap-2 pt-1">
                    <div class="text-xs text-iron-400">
                      {{ i18n.t('adm.avgXp') }}: <strong class="text-blood">{{ anom.avgXpPerSession }}</strong> vs.
                      {{ i18n.t('adm.groupAvg') }}: <strong class="text-white">{{ anom.primaryGroupAvgXp }}</strong>
                    </div>
                    <button type="button" (click)="openEditModal(anom)" class="btn btn-ember px-3.5 py-2 text-xs shrink-0">
                      {{ i18n.t('adm.calibrateNow') }}
                    </button>
                  </div>
                </div>
              }
            </div>
          </section>
        }

        <!-- Muscle Filter -->
        <div class="flex items-center gap-1.5 overflow-x-auto pb-1">
          <button
            type="button"
            (click)="selectedMuscleFilter.set(null)"
            class="px-3 py-1.5 rounded-xl border font-display font-bold uppercase text-xs tracking-wider shrink-0 transition"
            [class]="selectedMuscleFilter() === null
              ? 'bg-volt text-iron-950 border-volt'
              : 'bg-iron-900 border-iron-800 text-iron-400 hover:text-white'">
            {{ i18n.t('adm.all', { count: exercises().length }) }}
          </button>
          @for (mg of muscleGroups(); track mg.id) {
            <button
              type="button"
              (click)="selectedMuscleFilter.set(mg.id)"
              class="px-3 py-1.5 rounded-xl border font-display font-bold uppercase text-xs tracking-wider shrink-0 transition"
              [class]="selectedMuscleFilter() === mg.id
                ? 'bg-volt text-iron-950 border-volt'
                : 'bg-iron-900 border-iron-800 text-iron-400 hover:text-white'">
              {{ i18n.muscleName(mg.name) }}
            </button>
          }
        </div>

        <!-- Exercise List -->
        <div class="space-y-2.5">
          @for (ex of filteredExercises(); track ex.id) {
            <div
              class="card p-3.5 space-y-3 transition"
              [class]="ex.isXpAnomaly ? '!border-blood/60' : !ex.isActive ? 'opacity-55' : ''">
              <div class="flex items-start justify-between gap-2">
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
                  <div class="flex flex-wrap gap-1.5 mt-1.5">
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
                  <button type="button" (click)="deleteExercise(ex)" class="btn btn-danger px-2.5 py-1.5 text-[11px]">
                    ✕
                  </button>
                </div>
              </div>

              <div class="grid grid-cols-4 gap-1.5 text-center">
                <div class="card-inset p-2">
                  <div class="num text-lg text-volt">{{ ex.effortCoeff | number: '1.2-2' }}</div>
                  <div class="eyebrow text-[8px]">{{ i18n.t('adm.coeff') }}</div>
                </div>
                <div class="card-inset p-2">
                  <div class="num text-lg text-ice">{{ ex.defaultRestSec }}s</div>
                  <div class="eyebrow text-[8px]">{{ i18n.t('adm.rest') }}</div>
                </div>
                <div class="card-inset p-2">
                  <div class="num text-lg text-white">{{ ex.sessionsCount }}</div>
                  <div class="eyebrow text-[8px]">{{ i18n.t('adm.sessions') }}</div>
                </div>
                <div class="card-inset p-2">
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
                    <input type="number" [(ngModel)]="simWeight" (ngModelChange)="refreshXpPreview()"
                      class="field !py-1.5 text-center num text-lg" />
                  </div>
                  <div>
                    <label class="field-label text-[10px]">{{ i18n.t('adm.testReps') }}</label>
                    <input type="number" [(ngModel)]="simReps" (ngModelChange)="refreshXpPreview()"
                      class="field !py-1.5 text-center num text-lg" />
                  </div>
                } @else {
                  <div class="col-span-2">
                    <label class="field-label text-[10px]">{{ i18n.t('adm.testDuration') }}</label>
                    <input type="number" [(ngModel)]="simExecSec" (ngModelChange)="refreshXpPreview()"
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
              <input [(ngModel)]="formName" placeholder="ex. Bulgarian Split Squat" class="field" />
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
                  <input type="checkbox" [(ngModel)]="formIsTimed" (ngModelChange)="refreshXpPreview()" class="accent-volt" />
                  <span>{{ i18n.t('adm.isometric') }}</span>
                </label>
              </div>
            </div>

            <div>
              <label class="field-label">{{ i18n.t('adm.primaryMuscle') }}</label>
              <select [(ngModel)]="formPrimaryMgId" (ngModelChange)="onPrimaryChanged()" class="field">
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
                    [disabled]="mg.id === formPrimaryMgId"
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
  readonly i18n = inject(I18nService);

  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly exercises = signal<AdminExerciseAnalyticsDto[]>([]);
  readonly muscleGroups = signal<MuscleGroupDto[]>([]);
  readonly selectedMuscleFilter = signal<number | null>(null);
  readonly toastMsg = signal('');

  readonly showModal = signal(false);
  readonly editingId = signal<string | null>(null);
  readonly formError = signal('');
  readonly formSecondaryMgIds = signal<Set<number>>(new Set());
  readonly previewResult = signal<XpPreviewResponse | null>(null);
  readonly initialPreviewResult = signal<XpPreviewResponse | null>(null);

  formName = '';
  formDesc = '';
  formEffortCoeff = 1.0;
  formRestSec = 75;
  formIsTimed = false;
  formSvgMapKey = 'custom_exercise';
  formPrimaryMgId = 3;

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
    const result: ExerciseMuscleMappingDto[] = [];
    const primary = groups.find((g) => g.id === this.formPrimaryMgId);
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
      if (secId === this.formPrimaryMgId) continue;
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
    this.api.getMuscleGroups().subscribe((mgs) => this.muscleGroups.set(mgs));
    this.loadExercises();
  }

  loadExercises(): void {
    this.loading.set(true);
    this.api.getAdminExercises().subscribe({
      next: (list) => {
        this.exercises.set(list);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  openCreateModal(): void {
    this.editingId.set(null);
    this.formError.set('');
    this.formName = '';
    this.formDesc = '';
    this.formEffortCoeff = 1.15;
    this.formRestSec = 75;
    this.formIsTimed = false;
    this.formSvgMapKey = 'custom_exercise';
    this.formPrimaryMgId = 3;
    this.formSecondaryMgIds.set(new Set([6]));
    this.simWeight = 100;
    this.simReps = 10;
    this.simExecSec = 60;
    this.initialPreviewResult.set(null);
    this.showModal.set(true);
    this.refreshXpPreview();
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
    this.formPrimaryMgId = primary?.muscleGroupId ?? 1;
    this.formSecondaryMgIds.set(new Set(ex.muscleGroups.filter((m) => !m.isPrimary).map((m) => m.muscleGroupId)));

    this.simWeight = ex.svgMapKey === 'legs_press' ? 200 : 100;
    this.simReps = 10;
    this.simExecSec = 60;
    this.showModal.set(true);

    this.api
      .previewXp({
        effortCoeff: ex.effortCoeff,
        weightKg: this.simWeight,
        reps: this.simReps,
        isTimed: this.formIsTimed,
        executionSec: this.simExecSec,
        secondaryMuscleCount: this.formSecondaryMgIds().size,
        includeOverloadBonus: false,
        includeTimerBonus: true,
      })
      .subscribe((res) => {
        this.initialPreviewResult.set(res);
        this.previewResult.set(res);
      });
  }

  onPrimaryChanged(): void {
    const copy = new Set(this.formSecondaryMgIds());
    copy.delete(this.formPrimaryMgId);
    this.formSecondaryMgIds.set(copy);
    this.refreshXpPreview();
  }

  toggleSecondary(mgId: number): void {
    if (mgId === this.formPrimaryMgId) return;
    const copy = new Set(this.formSecondaryMgIds());
    if (copy.has(mgId)) copy.delete(mgId);
    else copy.add(mgId);
    this.formSecondaryMgIds.set(copy);
    this.refreshXpPreview();
  }

  refreshXpPreview(): void {
    const coeff = Number(this.formEffortCoeff);
    if (coeff < 0.8 || coeff > 1.5) return;
    this.api
      .previewXp({
        effortCoeff: coeff,
        weightKg: Number(this.simWeight) || 100,
        reps: Number(this.simReps) || 10,
        isTimed: this.formIsTimed,
        executionSec: Number(this.simExecSec) || 60,
        secondaryMuscleCount: this.formSecondaryMgIds().size,
        includeOverloadBonus: false,
        includeTimerBonus: true,
      })
      .subscribe((res) => this.previewResult.set(res));
  }

  saveExercise(): void {
    this.formError.set('');
    this.saving.set(true);

    const payload = {
      name: this.formName.trim(),
      description: this.formDesc.trim(),
      effortCoeff: Number(this.formEffortCoeff),
      defaultRestSec: Number(this.formRestSec),
      isTimed: this.formIsTimed,
      svgMapKey: this.formSvgMapKey,
      primaryMuscleGroupId: Number(this.formPrimaryMgId),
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
        this.loadExercises();
      },
      error: (err) => {
        this.saving.set(false);
        this.formError.set(err?.error?.detail ?? 'Error saving exercise.');
      },
    });
  }

  deleteExercise(ex: AdminExerciseAnalyticsDto): void {
    this.api.deleteExercise(ex.id).subscribe(() => {
      this.toastMsg.set(this.i18n.t('adm.toastDeleted', { name: ex.name }));
      this.loadExercises();
    });
  }

  xpDiffPercent(oldVal: number, newVal: number): string {
    if (oldVal <= 0) return '0%';
    const diff = Math.round(((newVal - oldVal) / oldVal) * 100);
    return diff > 0 ? `+${diff}%` : `${diff}%`;
  }
}
