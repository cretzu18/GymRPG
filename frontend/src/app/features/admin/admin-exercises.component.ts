import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/services/api.service';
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
      <!-- Header Admin -->
      <section class="card overflow-hidden">
        <div class="h-1 w-full hazard-ember"></div>
        <div class="p-4 grid-texture flex items-start justify-between gap-2">
          <div>
            <span class="chip chip-ember">⚙️ Administrator Biomecanic</span>
            <h1 class="display text-3xl text-white mt-2">Calibrare Catalog</h1>
            <p class="text-xs text-iron-400 mt-0.5">
              Detectează dezechilibrele XP și calibrează coeficienții Ci, pauzele și zonele SVG.
            </p>
          </div>
          <button type="button" (click)="openCreateModal()" class="btn btn-volt px-3.5 py-2 text-xs shrink-0">
            + Exercițiu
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
        <!-- Alertă Anomalii XP ("DE CE" intervine Adminul - Scenariul 4!) -->
        @if (anomalies().length > 0) {
          <section class="card overflow-hidden !border-blood/60">
            <div class="h-1 w-full hazard-ember"></div>
            <div class="p-4 space-y-2.5 bg-blood/5">
              <div class="flex items-center gap-2">
                <span class="chip chip-blood">⚠ Anomalii Balansare XP ({{ anomalies().length }})</span>
              </div>

              @for (anom of anomalies(); track anom.id) {
                <div class="card-inset p-3.5 !border-blood/45 space-y-2.5">
                  <div>
                    <div class="display text-xl text-white">{{ anom.name }}</div>
                    <p class="text-xs text-rose-200/90 mt-1 leading-relaxed">{{ anom.anomalyReason }}</p>
                  </div>
                  <div class="flex items-center justify-between gap-2 pt-1">
                    <div class="text-xs text-iron-400">
                      XP med: <strong class="text-blood">{{ anom.avgXpPerSession }}</strong> vs. Media grupei:
                      <strong class="text-white">{{ anom.primaryGroupAvgXp }}</strong>
                    </div>
                    <button
                      type="button"
                      (click)="openEditModal(anom)"
                      class="btn btn-ember px-3.5 py-2 text-xs shrink-0">
                      🔧 Calibrează
                    </button>
                  </div>
                </div>
              }
            </div>
          </section>
        }

        <!-- Filtre pe Grupă Musculară -->
        <div class="flex items-center gap-1.5 overflow-x-auto pb-1">
          <button
            type="button"
            (click)="selectedMuscleFilter.set(null)"
            class="px-3 py-1.5 rounded-xl border font-display font-bold uppercase text-xs tracking-wider shrink-0 transition"
            [class]="selectedMuscleFilter() === null
              ? 'bg-volt text-iron-950 border-volt'
              : 'bg-iron-900 border-iron-800 text-iron-400 hover:text-white'">
            Toate ({{ exercises().length }})
          </button>
          @for (mg of muscleGroups(); track mg.id) {
            <button
              type="button"
              (click)="selectedMuscleFilter.set(mg.id)"
              class="px-3 py-1.5 rounded-xl border font-display font-bold uppercase text-xs tracking-wider shrink-0 transition"
              [class]="selectedMuscleFilter() === mg.id
                ? 'bg-volt text-iron-950 border-volt'
                : 'bg-iron-900 border-iron-800 text-iron-400 hover:text-white'">
              {{ mg.name }}
            </button>
          }
        </div>

        <!-- Lista Exercițiilor + Metrici Balansare -->
        <div class="space-y-2.5">
          @for (ex of filteredExercises(); track ex.id) {
            <div
              class="card p-3.5 space-y-3 transition"
              [class]="ex.isXpAnomaly
                ? '!border-blood/60'
                : !ex.isActive
                  ? 'opacity-55'
                  : ''">
              <div class="flex items-start justify-between gap-2">
                <div class="min-w-0">
                  <div class="flex items-center gap-1.5 flex-wrap">
                    <h3 class="text-sm font-bold text-white">{{ ex.name }}</h3>
                    @if (ex.isXpAnomaly) {
                      <span class="chip chip-blood">⚠ Anomalie XP</span>
                    }
                    @if (ex.isTimed) {
                      <span class="chip chip-ice">Cronometrat</span>
                    }
                    @if (!ex.isActive) {
                      <span class="chip chip-iron">Inactiv</span>
                    }
                  </div>
                  <div class="flex flex-wrap gap-1.5 mt-1.5">
                    @for (m of ex.muscleGroups; track m.muscleGroupId) {
                      <span class="chip" [class]="m.isPrimary ? 'chip-blood' : 'chip-ember'">
                        {{ m.name }} {{ m.isPrimary ? '100%' : '40%' }}
                      </span>
                    }
                  </div>
                </div>

                <div class="flex gap-1.5 shrink-0">
                  <button type="button" (click)="openEditModal(ex)" class="btn btn-ghost !text-volt px-3 py-1.5 text-[11px]">
                    Calibrează
                  </button>
                  <button type="button" (click)="deleteExercise(ex)" class="btn btn-danger px-2.5 py-1.5 text-[11px]">
                    ✕
                  </button>
                </div>
              </div>

              <div class="grid grid-cols-4 gap-1.5 text-center">
                <div class="card-inset p-2">
                  <div class="num text-lg text-volt">{{ ex.effortCoeff | number: '1.2-2' }}</div>
                  <div class="eyebrow text-[8px]">Coef. Ci</div>
                </div>
                <div class="card-inset p-2">
                  <div class="num text-lg text-ice">{{ ex.defaultRestSec }}s</div>
                  <div class="eyebrow text-[8px]">Pauză</div>
                </div>
                <div class="card-inset p-2">
                  <div class="num text-lg text-white">{{ ex.sessionsCount }}</div>
                  <div class="eyebrow text-[8px]">Sesiuni</div>
                </div>
                <div class="card-inset p-2">
                  <div class="num text-lg" [class]="ex.isXpAnomaly ? 'text-blood' : 'text-gold'">
                    {{ ex.avgXpPerSession }}
                  </div>
                  <div class="eyebrow text-[8px]">XP Med.</div>
                </div>
              </div>
            </div>
          }
        </div>
      }
    </div>

    <!-- Modal Calibrare & Previzualizare Live (SVG + Simulator XP — Scenariul 4) -->
    @if (showModal()) {
      <div class="backdrop">
        <div class="sheet !border-ember/50 space-y-4">
          <div class="flex items-start justify-between gap-2">
            <div>
              <span class="eyebrow text-ember">Calibrare Biomecanică</span>
              <h3 class="display text-2xl text-white mt-0.5">
                {{ editingId() ? 'Editează Exercițiu' : 'Exercițiu Nou' }}
              </h3>
            </div>
            <button type="button" (click)="showModal.set(false)" class="btn btn-ghost w-8 h-8 text-base">&times;</button>
          </div>

          @if (formError()) {
            <div class="p-2.5 rounded-xl bg-blood/15 border border-blood/50 text-rose-200 text-xs">
              {{ formError() }}
            </div>
          }

          <!-- Previzualizare LIVE: Silueta SVG + Simulator XP -->
          <div class="card-inset p-3.5 space-y-3">
            <div class="eyebrow text-volt text-center">Previzualizare Live Harta SVG</div>
            <app-muscle-heatmap [muscleGroups]="previewMuscleMappings()" [compact]="true" [showLegend]="true"></app-muscle-heatmap>

            <div class="pt-3 border-t border-iron-800 space-y-2.5">
              <div class="flex items-center justify-between text-xs">
                <span class="font-display font-bold uppercase tracking-wider text-iron-300">⚡ Simulator XP (Set etalon)</span>
                <span class="text-[11px] text-iron-400">
                  {{ formIsTimed ? simExecSec + 's' : simWeight + ' kg × ' + simReps }} (+10% timer)
                </span>
              </div>

              <div class="grid grid-cols-2 gap-2">
                @if (!formIsTimed) {
                  <div>
                    <label class="field-label text-[10px]">Greutate test (kg)</label>
                    <input type="number" [(ngModel)]="simWeight" (ngModelChange)="refreshXpPreview()"
                      class="field !py-1.5 text-center num text-lg" />
                  </div>
                  <div>
                    <label class="field-label text-[10px]">Repetări test</label>
                    <input type="number" [(ngModel)]="simReps" (ngModelChange)="refreshXpPreview()"
                      class="field !py-1.5 text-center num text-lg" />
                  </div>
                } @else {
                  <div class="col-span-2">
                    <label class="field-label text-[10px]">Durată test (secunde)</label>
                    <input type="number" [(ngModel)]="simExecSec" (ngModelChange)="refreshXpPreview()"
                      class="field !py-1.5 text-center num text-lg" />
                  </div>
                }
              </div>

              @if (previewResult(); as pr) {
                <div class="grid grid-cols-3 gap-1.5 text-center pt-1">
                  <div class="p-2 rounded-xl bg-iron-900 border border-iron-800">
                    <div class="num text-lg text-blood">+{{ pr.primaryMuscleXp }}</div>
                    <div class="eyebrow text-[8px]">Principal</div>
                  </div>
                  <div class="p-2 rounded-xl bg-iron-900 border border-iron-800">
                    <div class="num text-lg text-ember">+{{ pr.secondaryMuscleXpEach }}</div>
                    <div class="eyebrow text-[8px]">/ Secundar</div>
                  </div>
                  <div class="p-2 rounded-xl bg-volt/10 border border-volt/40">
                    <div class="num text-lg text-volt">+{{ pr.totalXpAllMuscles }}</div>
                    <div class="eyebrow text-[8px] text-volt">Total Set</div>
                  </div>
                </div>
                @if (initialPreviewResult(); as initPr) {
                  @if (initPr.primaryMuscleXp !== pr.primaryMuscleXp) {
                    <div class="text-xs text-center font-bold"
                      [class]="pr.primaryMuscleXp < initPr.primaryMuscleXp ? 'text-volt' : 'text-gold'">
                      Impact principal: {{ initPr.primaryMuscleXp }} XP → {{ pr.primaryMuscleXp }} XP
                      ({{ xpDiffPercent(initPr.primaryMuscleXp, pr.primaryMuscleXp) }})
                    </div>
                  }
                }
              }
            </div>
          </div>

          <!-- Formular Biomecanic -->
          <div class="space-y-3">
            <div>
              <label class="field-label">Nume exercițiu</label>
              <input [(ngModel)]="formName" placeholder="ex. Bulgarian Split Squat" class="field" />
            </div>

            <div>
              <label class="field-label">Descriere biomecanică</label>
              <input [(ngModel)]="formDesc" placeholder="Descriere scurtă" class="field" />
            </div>

            <!-- Slider Coeficient Ci [0.80 - 1.50] -->
            <div class="card-inset p-3 space-y-2">
              <div class="flex items-center justify-between">
                <label class="field-label !mb-0">Coeficient de efort Ci (0.80 – 1.50)</label>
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
                <span>0.80 Izolare</span>
                <span>1.00 Standard</span>
                <span>1.50 Compus max</span>
              </div>
            </div>

            <div class="grid grid-cols-2 gap-2.5">
              <div>
                <label class="field-label">Pauză (secunde)</label>
                <input type="number" min="15" max="300" step="5" [(ngModel)]="formRestSec" class="field" />
              </div>
              <div class="flex items-end">
                <label class="flex items-center gap-2 p-2.5 w-full rounded-xl bg-iron-950 border border-iron-700 text-xs text-iron-300 cursor-pointer">
                  <input type="checkbox" [(ngModel)]="formIsTimed" (ngModelChange)="refreshXpPreview()" class="accent-volt" />
                  <span>Izometric (timp)</span>
                </label>
              </div>
            </div>

            <div>
              <label class="field-label">Grupă Principală (100% XP — Roșu)</label>
              <select [(ngModel)]="formPrimaryMgId" (ngModelChange)="onPrimaryChanged()" class="field">
                @for (mg of muscleGroups(); track mg.id) {
                  <option [ngValue]="mg.id">{{ mg.name }}</option>
                }
              </select>
            </div>

            <div>
              <label class="field-label">Grupe Secundare (40% XP — Portocaliu)</label>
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
                    {{ mg.name }}
                  </button>
                }
              </div>
            </div>
          </div>

          <button type="button" (click)="saveExercise()" [disabled]="saving()" class="btn btn-volt btn-shine w-full py-3.5 text-sm">
            {{ saving() ? 'Se salvează...' : editingId() ? '✓ Salvează calibrarea' : '+ Adaugă în catalog' }}
          </button>
        </div>
      </div>
    }
  `,
})
export class AdminExercisesComponent implements OnInit {
  private readonly api = inject(ApiService);

  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly exercises = signal<AdminExerciseAnalyticsDto[]>([]);
  readonly muscleGroups = signal<MuscleGroupDto[]>([]);
  readonly selectedMuscleFilter = signal<number | null>(null);
  readonly toastMsg = signal('');

  // Modal state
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

  // Simulator inputs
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
            ? `„${saved.name}” calibrat (Ci=${saved.effortCoeff}, pauză=${saved.defaultRestSec}s). Sesiunile istorice rămân intacte.`
            : `Exercițiul „${saved.name}” a fost adăugat în catalog și este disponibil sportivilor.`
        );
        this.loadExercises();
      },
      error: (err) => {
        this.saving.set(false);
        this.formError.set(err?.error?.detail ?? 'Eroare la salvarea exercițiului.');
      },
    });
  }

  deleteExercise(ex: AdminExerciseAnalyticsDto): void {
    this.api.deleteExercise(ex.id).subscribe(() => {
      this.toastMsg.set(`Exercițiul „${ex.name}” a fost dezactivat/șters.`);
      this.loadExercises();
    });
  }

  xpDiffPercent(oldVal: number, newVal: number): string {
    if (oldVal <= 0) return '0%';
    const diff = Math.round(((newVal - oldVal) / oldVal) * 100);
    return diff > 0 ? `+${diff}%` : `${diff}%`;
  }
}
