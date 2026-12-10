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
    <div class="space-y-4 pb-6">
      <!-- Header Admin -->
      <section class="p-4 rounded-2xl bg-gradient-to-br from-slate-900 via-slate-900 to-purple-950/40 border border-purple-500/35">
        <div class="flex items-start justify-between gap-2">
          <div>
            <span class="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-purple-500/15 text-purple-300 border border-purple-500/40">
              Administrator Biomecanic
            </span>
            <h1 class="text-lg font-extrabold text-white mt-1.5">Monitorizare & Calibrare Catalog</h1>
            <p class="text-xs text-slate-400 mt-0.5">
              Detectează dezechilibrele din economia XP și calibrează coeficienții Ci, pauzele și zonele SVG.
            </p>
          </div>
          <button
            type="button"
            (click)="openCreateModal()"
            class="px-3 py-2 rounded-xl bg-purple-500 text-white font-bold text-xs shrink-0 hover:bg-purple-400 transition">
            + Exercițiu
          </button>
        </div>
      </section>

      <!-- Feedback salvare -->
      @if (toastMsg()) {
        <div class="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-200 text-xs flex items-center justify-between gap-2">
          <span>✓ {{ toastMsg() }}</span>
          <button type="button" (click)="toastMsg.set('')" class="text-emerald-300 font-bold">&times;</button>
        </div>
      }

      @if (loading()) {
        <div class="animate-pulse space-y-3">
          <div class="h-28 rounded-2xl bg-slate-900 border border-slate-800"></div>
          <div class="h-24 rounded-2xl bg-slate-900 border border-slate-800"></div>
        </div>
      } @else {
        <!-- Alertă Anomalii XP ("DE CE" ajunge Adminul să calibreze - Scenariul 4!) -->
        @if (anomalies().length > 0) {
          <section class="p-4 rounded-2xl bg-rose-950/35 border border-rose-500/50 space-y-2.5">
            <div class="flex items-center gap-2">
              <span class="text-base">⚠️</span>
              <h2 class="text-xs font-extrabold uppercase tracking-wider text-rose-300">
                Anomalii de Balansare XP Detectate ({{ anomalies().length }})
              </h2>
            </div>
            @for (anom of anomalies(); track anom.id) {
              <div class="p-3 rounded-xl bg-slate-950/80 border border-rose-500/40 space-y-2">
                <div class="flex items-start justify-between gap-2">
                  <div>
                    <div class="text-sm font-bold text-white">{{ anom.name }}</div>
                    <p class="text-[11px] text-rose-200/90 mt-0.5 leading-relaxed">{{ anom.anomalyReason }}</p>
                  </div>
                </div>
                <div class="flex items-center justify-between pt-1">
                  <div class="text-[11px] text-slate-400">
                    XP mediu: <strong class="text-rose-300">{{ anom.avgXpPerSession }}</strong> vs. Media grupei:
                    <strong class="text-slate-200">{{ anom.primaryGroupAvgXp }}</strong>
                  </div>
                  <button
                    type="button"
                    (click)="openEditModal(anom)"
                    class="px-3 py-1.5 rounded-lg bg-rose-500 text-white font-bold text-xs hover:bg-rose-400 transition">
                    🔧 Calibrează acum
                  </button>
                </div>
              </div>
            }
          </section>
        }

        <!-- Filtre pe Grupă Musculară -->
        <div class="flex items-center gap-1.5 overflow-x-auto pb-1">
          <button
            type="button"
            (click)="selectedMuscleFilter.set(null)"
            class="px-3 py-1.5 rounded-xl border text-xs font-semibold shrink-0 transition"
            [class]="selectedMuscleFilter() === null
              ? 'bg-purple-500 text-white border-purple-400'
              : 'bg-slate-900 border-slate-800 text-slate-400'">
            Toate ({{ exercises().length }})
          </button>
          @for (mg of muscleGroups(); track mg.id) {
            <button
              type="button"
              (click)="selectedMuscleFilter.set(mg.id)"
              class="px-3 py-1.5 rounded-xl border text-xs font-semibold shrink-0 transition"
              [class]="selectedMuscleFilter() === mg.id
                ? 'bg-purple-500 text-white border-purple-400'
                : 'bg-slate-900 border-slate-800 text-slate-400'">
              {{ mg.name }}
            </button>
          }
        </div>

        <!-- Lista Exercițiilor + Metrici de Balansare -->
        <div class="space-y-2.5">
          @for (ex of filteredExercises(); track ex.id) {
            <div
              class="p-3.5 rounded-2xl bg-slate-900 border transition space-y-2.5"
              [class]="ex.isXpAnomaly
                ? 'border-rose-500/60 bg-rose-950/15'
                : !ex.isActive
                  ? 'border-slate-800/60 opacity-60'
                  : 'border-slate-800'">
              <div class="flex items-start justify-between gap-2">
                <div class="min-w-0">
                  <div class="flex items-center gap-1.5 flex-wrap">
                    <h3 class="text-sm font-bold text-white">{{ ex.name }}</h3>
                    @if (ex.isXpAnomaly) {
                      <span class="px-1.5 py-0.5 rounded bg-rose-500/20 border border-rose-500/50 text-rose-300 text-[9px] font-black uppercase">
                        ⚠ Anomalie XP
                      </span>
                    }
                    @if (ex.isTimed) {
                      <span class="px-1.5 py-0.5 rounded bg-cyan-500/15 text-cyan-300 text-[9px] font-bold">
                        Cronometrat
                      </span>
                    }
                    @if (!ex.isActive) {
                      <span class="px-1.5 py-0.5 rounded bg-slate-800 text-slate-400 text-[9px] font-bold">
                        Inactiv
                      </span>
                    }
                  </div>
                  <div class="flex flex-wrap gap-1.5 mt-1.5">
                    @for (m of ex.muscleGroups; track m.muscleGroupId) {
                      <span
                        class="px-2 py-0.5 rounded-full text-[10px] font-semibold"
                        [class]="m.isPrimary
                          ? 'bg-red-500/15 text-red-300 border border-red-500/40'
                          : 'bg-amber-400/15 text-amber-200 border border-amber-400/40'">
                        {{ m.name }} {{ m.isPrimary ? '100%' : '40%' }}
                      </span>
                    }
                  </div>
                </div>

                <div class="flex gap-1.5 shrink-0">
                  <button
                    type="button"
                    (click)="openEditModal(ex)"
                    class="px-2.5 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-[11px] font-bold text-purple-300 hover:border-purple-400">
                    Calibrează
                  </button>
                  <button
                    type="button"
                    (click)="deleteExercise(ex)"
                    class="px-2 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-[11px] text-slate-400 hover:text-red-300">
                    ✕
                  </button>
                </div>
              </div>

              <!-- Metrici Biomecanice & Utilizare -->
              <div class="grid grid-cols-4 gap-1.5 text-center">
                <div class="p-1.5 rounded-lg bg-slate-950 border border-slate-800/80">
                  <div class="text-xs font-extrabold text-purple-300">{{ ex.effortCoeff | number: '1.2-2' }}</div>
                  <div class="text-[9px] text-slate-400">Coef. Ci</div>
                </div>
                <div class="p-1.5 rounded-lg bg-slate-950 border border-slate-800/80">
                  <div class="text-xs font-extrabold text-cyan-300">{{ ex.defaultRestSec }}s</div>
                  <div class="text-[9px] text-slate-400">Pauză</div>
                </div>
                <div class="p-1.5 rounded-lg bg-slate-950 border border-slate-800/80">
                  <div class="text-xs font-extrabold text-white">{{ ex.sessionsCount }}</div>
                  <div class="text-[9px] text-slate-400">Sesiuni</div>
                </div>
                <div class="p-1.5 rounded-lg bg-slate-950 border border-slate-800/80">
                  <div class="text-xs font-extrabold" [class]="ex.isXpAnomaly ? 'text-rose-400' : 'text-emerald-400'">
                    {{ ex.avgXpPerSession }}
                  </div>
                  <div class="text-[9px] text-slate-400">XP med.</div>
                </div>
              </div>
            </div>
          }
        </div>
      }
    </div>

    <!-- Modal Calibrare & Previzualizare Live (SVG + Simulator XP — Scenariul 4) -->
    @if (showModal()) {
      <div class="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-end sm:items-center justify-center p-3 overflow-y-auto">
        <div class="w-full max-w-md max-h-[92dvh] overflow-y-auto bg-slate-900 border border-purple-500/50 rounded-2xl p-5 space-y-4">
          <div class="flex items-center justify-between">
            <div>
              <h3 class="text-base font-extrabold text-white">
                {{ editingId() ? 'Calibrare Biomecanică Exercițiu' : 'Adaugă Exercițiu Nou' }}
              </h3>
              <p class="text-[11px] text-slate-400">Previzualizare live SVG și simulator XP înainte de salvare</p>
            </div>
            <button type="button" (click)="showModal.set(false)" class="text-slate-400 hover:text-white text-xl">&times;</button>
          </div>

          @if (formError()) {
            <div class="p-2.5 rounded-xl bg-red-500/15 border border-red-500/40 text-red-300 text-xs">
              {{ formError() }}
            </div>
          }

          <!-- Previzualizare LIVE: Silueta SVG + Simulator XP -->
          <div class="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 space-y-3">
            <div class="text-[10px] font-bold uppercase tracking-wider text-purple-300 text-center">
              Previzualizare Live Harta Anatomică SVG
            </div>
            <app-muscle-heatmap [muscleGroups]="previewMuscleMappings()" [compact]="true" [showLegend]="true"></app-muscle-heatmap>

            <!-- Simulator Set Etalon -->
            <div class="pt-2.5 border-t border-slate-800 space-y-2">
              <div class="flex items-center justify-between text-[11px]">
                <span class="font-bold text-slate-300">⚡ Simulator XP (Set etalon)</span>
                <span class="text-slate-400">
                  {{ formIsTimed ? simExecSec + 's izometric' : simWeight + ' kg × ' + simReps + ' rep' }} (+10% timer)
                </span>
              </div>

              <div class="grid grid-cols-2 gap-2">
                @if (!formIsTimed) {
                  <div>
                    <label class="block text-[10px] text-slate-400 mb-0.5">Greutate test (kg)</label>
                    <input type="number" [(ngModel)]="simWeight" (ngModelChange)="refreshXpPreview()"
                      class="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs font-bold text-white text-center" />
                  </div>
                  <div>
                    <label class="block text-[10px] text-slate-400 mb-0.5">Repetări test</label>
                    <input type="number" [(ngModel)]="simReps" (ngModelChange)="refreshXpPreview()"
                      class="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs font-bold text-white text-center" />
                  </div>
                } @else {
                  <div class="col-span-2">
                    <label class="block text-[10px] text-slate-400 mb-0.5">Durată test (secunde)</label>
                    <input type="number" [(ngModel)]="simExecSec" (ngModelChange)="refreshXpPreview()"
                      class="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs font-bold text-white text-center" />
                  </div>
                }
              </div>

              @if (previewResult(); as pr) {
                <div class="grid grid-cols-3 gap-1.5 text-center pt-1">
                  <div class="p-2 rounded-lg bg-slate-900 border border-slate-800">
                    <div class="text-xs font-black text-red-300">+{{ pr.primaryMuscleXp }}</div>
                    <div class="text-[9px] text-slate-400">XP Principal</div>
                  </div>
                  <div class="p-2 rounded-lg bg-slate-900 border border-slate-800">
                    <div class="text-xs font-black text-amber-200">+{{ pr.secondaryMuscleXpEach }}</div>
                    <div class="text-[9px] text-slate-400">XP / Secundar</div>
                  </div>
                  <div class="p-2 rounded-lg bg-purple-500/15 border border-purple-500/40">
                    <div class="text-xs font-black text-purple-200">+{{ pr.totalXpAllMuscles }}</div>
                    <div class="text-[9px] text-purple-300">XP Total Set</div>
                  </div>
                </div>
                @if (initialPreviewResult(); as initPr) {
                  @if (initPr.primaryMuscleXp !== pr.primaryMuscleXp) {
                    <div class="text-[11px] text-center font-semibold"
                      [class]="pr.primaryMuscleXp < initPr.primaryMuscleXp ? 'text-emerald-400' : 'text-amber-300'">
                      Impact calibrare principal: {{ initPr.primaryMuscleXp }} XP → {{ pr.primaryMuscleXp }} XP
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
              <label class="block text-xs text-slate-400 mb-1">Nume exercițiu</label>
              <input [(ngModel)]="formName" placeholder="ex. Bulgarian Split Squat"
                class="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white" />
            </div>

            <div>
              <label class="block text-xs text-slate-400 mb-1">Descriere biomecanică</label>
              <input [(ngModel)]="formDesc" placeholder="Descriere scurtă"
                class="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white" />
            </div>

            <!-- Slider Coeficient Ci [0.80 - 1.50] -->
            <div class="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
              <div class="flex items-center justify-between text-xs">
                <label class="font-semibold text-slate-300">Coeficient de efort Ci (0.80 – 1.50)</label>
                <span class="px-2 py-0.5 rounded bg-purple-500/20 text-purple-200 font-black">{{ formEffortCoeff | number: '1.2-2' }}</span>
              </div>
              <input
                type="range"
                min="0.80"
                max="1.50"
                step="0.05"
                [(ngModel)]="formEffortCoeff"
                (ngModelChange)="refreshXpPreview()"
                class="w-full accent-purple-500" />
              <div class="flex justify-between text-[10px] text-slate-500">
                <span>0.80 (Izolare ușoară)</span>
                <span>1.00 (Standard)</span>
                <span>1.50 (Compus maxim)</span>
              </div>
            </div>

            <div class="grid grid-cols-2 gap-2.5">
              <div>
                <label class="block text-xs text-slate-400 mb-1">Pauză recomandată (s)</label>
                <input type="number" min="15" max="300" step="5" [(ngModel)]="formRestSec"
                  class="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white" />
              </div>
              <div class="flex items-end">
                <label class="flex items-center gap-2 p-2.5 w-full rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-300 cursor-pointer">
                  <input type="checkbox" [(ngModel)]="formIsTimed" (ngModelChange)="refreshXpPreview()" class="accent-cyan-500" />
                  <span>Izometric (cronometrat)</span>
                </label>
              </div>
            </div>

            <!-- Grupa Principală (100%) -->
            <div>
              <label class="block text-xs text-slate-400 mb-1">Grupă musculară principală (100% XP — Roșu)</label>
              <select
                [(ngModel)]="formPrimaryMgId"
                (ngModelChange)="onPrimaryChanged()"
                class="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white">
                @for (mg of muscleGroups(); track mg.id) {
                  <option [ngValue]="mg.id">{{ mg.name }}</option>
                }
              </select>
            </div>

            <!-- Grupe Secundare (40%) -->
            <div>
              <label class="block text-xs text-slate-400 mb-1.5">Grupe musculare secundare (40% XP — Galben)</label>
              <div class="grid grid-cols-3 gap-1.5">
                @for (mg of muscleGroups(); track mg.id) {
                  <button
                    type="button"
                    [disabled]="mg.id === formPrimaryMgId"
                    (click)="toggleSecondary(mg.id)"
                    class="py-1.5 px-2 rounded-lg border text-xs font-semibold transition disabled:opacity-30"
                    [class]="formSecondaryMgIds().has(mg.id)
                      ? 'bg-amber-400/20 border-amber-400 text-amber-200'
                      : 'bg-slate-950 border-slate-800 text-slate-400'">
                    {{ mg.name }}
                  </button>
                }
              </div>
            </div>
          </div>

          <button
            type="button"
            (click)="saveExercise()"
            [disabled]="saving()"
            class="w-full py-3 rounded-xl bg-gradient-to-r from-purple-500 to-cyan-500 text-white font-extrabold text-sm disabled:opacity-50">
            {{ saving() ? 'Se salvează...' : editingId() ? '✓ Salvează calibrarea biomecanică' : '+ Adaugă exercițiul în catalog' }}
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

    // Set etalon realist (ex. 200 kg la Leg Press, 100 kg la restul)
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
