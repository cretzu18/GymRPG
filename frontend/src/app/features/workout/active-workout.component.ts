import { Component, DestroyRef, OnInit, computed, effect, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { I18nService } from '../../core/services/i18n.service';
import { QuestNotificationService } from '../../core/services/quest-notification.service';
import { TimerMode, TimerService } from '../../core/services/timer.service';
import { UserSettingsService } from '../../core/services/user-settings.service';
import {
  ActiveExerciseItem,
  ActiveSetRow,
  ActiveWorkoutDraft,
  OfflineWorkoutStore,
  SetType,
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
    <div class="space-y-5 pb-6 animate-[rise_0.35s_ease_both]">
      @if (statusMessage()) {
        <div class="p-4 rounded-2xl bg-ember/15 border border-ember/50 text-ember-300 text-xs font-medium">
          {{ statusMessage() }}
        </div>
      }

      @if (loading()) {
        <div class="space-y-4">
          <div class="h-36 skeleton"></div>
          <div class="h-56 skeleton"></div>
        </div>
      } @else if (!draft()) {
        <div class="space-y-4">
          <section class="card p-6 grid-texture">
            <span class="chip chip-volt">{{ i18n.t('wk.gymMode') }}</span>
            <h1 class="display text-3xl text-white mt-2.5">{{ i18n.t('wk.chooseRoutine') }}</h1>
            <p class="text-xs text-iron-400 mt-1.5 leading-relaxed">{{ i18n.t('wk.chooseRoutineDesc') }}</p>
            <button
              type="button"
              (click)="openCatalogWorkoutPicker()"
              class="btn btn-ghost !border-volt/50 !text-volt mt-4 px-4 py-2.5 text-xs">
              {{ i18n.t('wk.freeWorkoutBtn') }}
            </button>
          </section>

          @if (showCatalogPicker()) {
            <section class="card p-5 space-y-3.5 !border-volt/50 animate-[rise_0.25s_ease_both]">
              <div class="flex items-center justify-between gap-2">
                <div>
                  <span class="eyebrow text-volt">{{ i18n.t('wk.freeWorkoutTitle') }}</span>
                  <p class="text-xs text-iron-400 mt-0.5">{{ i18n.t('wk.freeWorkoutDesc') }}</p>
                </div>
                <button type="button" (click)="showCatalogPicker.set(false)" class="btn btn-ghost w-8 h-8 text-base">&times;</button>
              </div>

              <input
                [ngModel]="catalogPickerSearch()"
                (ngModelChange)="catalogPickerSearch.set($event)"
                [placeholder]="i18n.t('dash.tplSearchExPh')"
                class="field !py-2 text-xs" />

              <div class="max-h-56 overflow-y-auto space-y-1.5 pr-1">
                @for (ex of filteredCatalogForFreeWorkout(); track ex.id) {
                  <button
                    type="button"
                    (click)="toggleFreeWorkoutExercise(ex.id)"
                    class="w-full text-left p-2.5 rounded-xl border text-xs flex items-center justify-between gap-2 transition"
                    [class]="selectedFreeExIds().has(ex.id)
                      ? 'bg-volt/12 border-volt/60 text-white font-semibold'
                      : 'bg-iron-950 border-iron-800 text-iron-300 hover:border-iron-600'">
                    <span class="truncate">{{ ex.name }}</span>
                    <span class="chip shrink-0" [class]="selectedFreeExIds().has(ex.id) ? 'chip-volt' : 'chip-iron'">
                      {{ selectedFreeExIds().has(ex.id) ? i18n.t('dash.tplAdded') : i18n.t('dash.tplAddExBtn') }}
                    </span>
                  </button>
                }
              </div>

              <button
                type="button"
                [disabled]="selectedFreeExIds().size === 0"
                (click)="startFreeWorkout()"
                class="btn btn-volt w-full py-3 text-xs tracking-wider">
                {{ i18n.t('wk.startFreeWorkout', { count: selectedFreeExIds().size }) }}
              </button>
            </section>
          }

          @for (tpl of templates(); track tpl.id) {
            <button
              type="button"
              (click)="startFromTemplate(tpl.id)"
              class="card w-full text-left p-5 hover:border-volt/60 transition group">
              <div class="flex items-center justify-between gap-3">
                <div class="display text-2xl text-white group-hover:text-volt transition">{{ tpl.name }}</div>
                <span class="chip chip-volt shrink-0">▶ Start</span>
              </div>
              <div class="text-xs text-iron-400 mt-1.5">
                {{ i18n.t('wk.exercisesCount', { count: tpl.exercises.length }) }} · {{ tpl.description }}
              </div>
            </button>
          }
        </div>
      } @else if (draft(); as d) {
        <!-- Compact Airy Session Header -->
        <section class="card p-4 space-y-3">
          <div class="flex items-start justify-between gap-3">
            <div class="min-w-0">
              <div class="flex items-center gap-2 flex-wrap">
                <span class="chip" [class]="offlineStore.isOnline() ? 'chip-volt' : 'chip-ember'">
                  {{ offlineStore.isOnline() ? i18n.t('wk.savedLocal') : i18n.t('wk.offlineBuffer') }}
                </span>
                <span class="text-xs text-iron-400 font-semibold">
                  {{ i18n.t('wk.volume') }}: <strong class="text-white">{{ sessionCompletedVolume() | number: '1.0-0' }} kg</strong>
                </span>
              </div>
              <h1 class="display text-2xl text-white truncate mt-2">{{ d.name }}</h1>
            </div>
            <button type="button" (click)="discardDraft()" class="btn btn-danger px-3 py-1.5 text-[11px] shrink-0">
              {{ i18n.t('wk.cancel') }}
            </button>
          </div>

          <div>
            <div class="flex justify-between text-xs text-iron-400 mb-1.5">
              <span>{{ i18n.t('wk.sessionProgress') }}</span>
              <span class="num text-base text-volt">{{ completedSetsCount() }} / {{ totalSetsCount() }} {{ i18n.t('dash.sets') }}</span>
            </div>
            <div class="bar">
              <span [style.width.%]="totalSetsCount() > 0 ? (completedSetsCount() / totalSetsCount()) * 100 : 0"></span>
            </div>
          </div>
        </section>

        @if (currentExercise(); as curEx) {
          <!-- Exercise Pills Selector -->
          <div class="flex items-center gap-2 overflow-x-auto pb-1">
            @for (ex of d.exercises; track ex.exerciseId + '-' + $index; let idx = $index) {
              <button
                type="button"
                (click)="selectExercise(idx)"
                class="px-3.5 py-2.5 rounded-xl border text-xs font-display font-bold uppercase tracking-wide whitespace-nowrap transition shrink-0 flex items-center gap-1.5"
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

          <!-- 2 Sub-tabs: Serii & Log vs Cronometru & Mușchi -->
          <div class="segment grid-cols-2">
            <button type="button" (click)="workoutTab.set('sets')" [class.on]="workoutTab() === 'sets'">
              📋 {{ i18n.t('wk.tabSets') }}
            </button>
            <button type="button" (click)="workoutTab.set('visuals')" [class.on]="workoutTab() === 'visuals'">
              ⏱ {{ i18n.t('wk.tabVisuals') }}
            </button>
          </div>

          <!-- SUB-TAB 1: SERII & LOG (cu mini-bară cronometru integrată) -->
          @if (workoutTab() === 'sets') {
            <div class="space-y-4 animate-[rise_0.25s_ease_both]">
              <!-- Compact Live Mini-Timer Strip -->
              <section
                class="card overflow-hidden transition"
                [class]="timer.mode() === 'execution'
                  ? '!border-ember/70 shadow-[0_0_24px_-10px_rgba(255,107,44,0.55)]'
                  : timer.mode() === 'rest' && timer.isInOptimalRestZone()
                    ? '!border-volt/60'
                    : timer.mode() === 'rest'
                      ? '!border-ice/50'
                      : ''">
                <div class="px-4 py-3 flex items-center justify-between gap-3">
                  <button
                    type="button"
                    (click)="onMiniTimerClick()"
                    class="flex items-center gap-3 min-w-0 text-left flex-1">
                    <div
                      class="w-10 h-10 rounded-xl flex items-center justify-center border shrink-0"
                      [style.borderColor]="timerRingColor() + '88'"
                      [style.background]="timerRingColor() + '1a'">
                      <span class="num text-sm" [style.color]="timerRingColor()">
                        {{ timer.mode() === 'rest' ? '⏱' : timer.mode() === 'execution' ? '🔥' : '⏱' }}
                      </span>
                    </div>
                    <div class="min-w-0">
                      <div class="flex items-center gap-1.5 flex-wrap">
                        <span class="eyebrow text-[9px]"
                          [class]="timer.isPaused() ? 'text-gold' : timer.mode() === 'execution' ? 'text-ember-300' : timer.mode() === 'rest' ? 'text-ice' : 'text-iron-400'">
                          {{ timer.isPaused() ? i18n.t('wk.timerPaused') : timer.mode() === 'execution' ? i18n.t('wk.timerExec') : timer.mode() === 'rest' ? i18n.t('wk.timerRest') : i18n.t('wk.timerIdle') }}
                        </span>
                        @if (timer.mode() === 'rest' && timer.isInOptimalRestZone()) {
                          <span class="chip chip-volt !py-0 text-[9px]">+10% XP</span>
                        }
                        @if (timer.mode() === 'execution') {
                          <span class="text-[10px] text-ember-300/90 font-medium truncate">
                            {{ i18n.t('wk.popoutTapToFocus') }}
                          </span>
                        }
                      </div>
                      <div class="num text-2xl text-white mt-0.5">
                        @if (timer.mode() === 'rest') {
                          {{ timer.formatClock(timer.remainingRestSec()) }}
                        } @else if (timer.mode() === 'execution') {
                          {{ timer.formatClock(timer.remainingExecutionSec()) }}
                        } @else {
                          {{ timer.formatClock(calculatedExecutionSec()) }}
                          <span class="text-xs font-sans font-normal not-italic text-iron-400 ml-1">/ {{ currentRestSec() }}s</span>
                        }
                      </div>
                    </div>
                  </button>

                  <div class="flex items-center gap-1.5 shrink-0">
                    @if (timer.mode() === 'idle') {
                      <button
                        type="button"
                        [disabled]="!hasRemainingSets()"
                        (click)="startActiveExecution()"
                        class="btn btn-volt px-3.5 py-2 text-xs">
                        {{ i18n.t('wk.startSet') }}
                      </button>
                    } @else if (timer.mode() === 'execution') {
                      <button
                        type="button"
                        (click)="openExecutionPopout()"
                        class="btn btn-ember px-3 py-2 text-xs">
                        {{ i18n.t('wk.popoutExpand') }}
                      </button>
                      <button
                        type="button"
                        (click)="timer.togglePause()"
                        class="btn px-2.5 py-2 text-xs"
                        [class]="timer.isPaused() ? 'btn-volt' : 'btn-ghost !text-gold'">
                        {{ timer.isPaused() ? '▶' : '⏸' }}
                      </button>
                    } @else {
                      <button
                        type="button"
                        (click)="timer.adjustRestTime(-15)"
                        class="btn btn-ghost px-2 py-2 text-[11px]">
                        -15s
                      </button>
                      <button
                        type="button"
                        (click)="timer.adjustRestTime(15)"
                        class="btn btn-ghost !text-volt px-2 py-2 text-[11px]">
                        +15s
                      </button>
                      <button
                        type="button"
                        (click)="timer.togglePause()"
                        class="btn px-2.5 py-2 text-xs"
                        [class]="timer.isPaused() ? 'btn-volt' : 'btn-ghost !text-gold'">
                        {{ timer.isPaused() ? '▶' : '⏸' }}
                      </button>
                      <button type="button" (click)="skipTimerPhase()" class="btn btn-ember px-2.5 py-2 text-xs">
                        ⏭
                      </button>
                    }
                  </div>
                </div>

                @if (timer.mode() !== 'idle') {
                  <div class="h-1 w-full bg-iron-900">
                    <div
                      class="h-full transition-all duration-300"
                      [style.width.%]="timer.mode() === 'execution' ? timer.executionProgressPercent() : timer.restProgressPercent()"
                      [style.background]="timerRingColor()"></div>
                  </div>
                }
              </section>

              <!-- Active Exercise Card -->
              <section class="card p-5 space-y-4">
                <div class="flex items-start justify-between gap-3">
                  <div class="min-w-0">
                    <h2 class="display text-2xl text-white leading-tight">{{ curEx.exerciseName }}</h2>
                    <div class="flex flex-wrap items-center gap-1.5 mt-2">
                      <span class="chip chip-iron">Ci {{ curEx.effortCoeff }}</span>
                      <span class="chip chip-ember">{{ i18n.t('wk.execLabel', { sec: calculatedExecutionSec() }) }}</span>
                      <span class="chip chip-ice">{{ i18n.t('wk.restLabel', { sec: currentRestSec() }) }}</span>
                      @if (curEx.swappedFromName) {
                        <span class="chip chip-ember">
                          {{ i18n.t('wk.swappedFrom', { name: curEx.swappedFromName.split('(')[0].trim() }) }}
                        </span>
                      }
                    </div>
                  </div>

                  <button
                    type="button"
                    (click)="openSwapModal(curEx)"
                    class="btn btn-ghost !border-ember/50 !text-ember-300 px-3 py-2 text-[11px] shrink-0">
                    {{ i18n.t('wk.occupiedBtn') }}
                  </button>
                </div>

                @if (!hasRemainingSets()) {
                  @if (nextUnfinishedExercise(); as nextEx) {
                    <div class="p-3.5 rounded-2xl bg-volt/10 border border-volt/50 flex items-center justify-between gap-2">
                      <div class="min-w-0">
                        <div class="font-display font-extrabold uppercase text-xs text-volt tracking-wide">
                          {{ i18n.t('wk.exerciseDoneTitle') }}
                        </div>
                        <div class="text-xs text-iron-300 truncate mt-0.5">
                          {{ nextEx.exercise.exerciseName }}
                        </div>
                      </div>
                      <button
                        type="button"
                        (click)="selectExercise(nextEx.index)"
                        class="btn btn-volt px-3.5 py-2 text-xs shrink-0">
                        {{ i18n.t('wk.nextExerciseBtn') }}
                      </button>
                    </div>
                  } @else {
                    <div class="p-3.5 rounded-2xl bg-volt/10 border border-volt/50 text-center text-xs font-bold text-volt">
                      {{ i18n.t('wk.allExercisesDone') }}
                    </div>
                  }
                }

                <div class="space-y-3">
                  @for (row of curEx.sets; track row.setOrder; let sIdx = $index) {
                    <div
                      class="p-3.5 rounded-2xl border transition"
                      [class]="row.completed
                        ? 'bg-volt/10 border-volt/50'
                        : isActiveSet(row)
                          ? timer.mode() === 'execution'
                            ? 'bg-ember/10 border-ember/70 ring-1 ring-ember/40'
                            : 'bg-iron-950/80 border-volt/60 ring-1 ring-volt/25'
                          : 'bg-iron-950/60 border-iron-800/80'">
                      <div class="flex items-center justify-between gap-2 mb-2.5 flex-wrap">
                        <div class="flex items-center gap-2 flex-wrap">
                          <button
                            type="button"
                            (click)="cycleSetType(curEx, sIdx)"
                            [title]="i18n.t('wk.cycleTypeHint')"
                            class="min-w-7 h-7 px-1.5 rounded-lg font-display font-black text-xs flex items-center justify-center border transition"
                            [class]="setTypeBadgeClass(row)">
                            {{ setTypeBadgeLabel(curEx, sIdx) }}
                          </button>

                          @if (isActiveSet(row)) {
                            <span class="chip" [class]="timer.mode() === 'execution' ? 'chip-ember' : 'chip-volt'">
                              {{ i18n.t('wk.activeSetBadge') }}
                            </span>
                          }

                          @if ((row.setType ?? 'working') === 'warmup') {
                            <span class="chip chip-ice">{{ i18n.t('wk.typeWarmup') }}</span>
                          } @else {
                            @if ((row.setType ?? 'working') === 'failure') {
                              <span class="chip chip-blood">{{ i18n.t('wk.typeFailure') }}</span>
                            }
                            @if (row.previousVolume) {
                              <span class="text-xs text-iron-400">
                                {{ i18n.t('wk.previous') }}:
                                <strong class="text-iron-200">
                                  {{ curEx.isTimed ? (row.previousExecutionSec ?? row.previousReps) + 's' : row.previousWeightKg + ' kg × ' + row.previousReps }}
                                </strong>
                              </span>
                            } @else {
                              <span class="text-xs text-iron-500">{{ i18n.t('wk.firstLog') }}</span>
                            }
                          }
                        </div>

                        <div class="flex items-center gap-1.5">
                          @if (isOverloadPr(curEx, row)) {
                            <span class="chip chip-ember animate-pr-badge">{{ i18n.t('wk.prBadge') }}</span>
                          } @else if (!row.completed && getPrTarget(curEx, row); as prTarget) {
                            <button
                              type="button"
                              (click)="applyPrTarget(curEx, row)"
                              class="px-2 py-0.5 rounded-lg bg-ember/15 border border-ember/50 hover:bg-ember/25 text-[10px] font-display font-bold uppercase tracking-wider text-ember-300 transition">
                              {{ prTarget.label }}
                            </button>
                          }

                          @if (curEx.sets.length > 1) {
                            <button
                              type="button"
                              (click)="removeSetRow(curEx, sIdx)"
                              [title]="i18n.t('wk.removeSet')"
                              class="w-6 h-6 rounded-lg bg-iron-900 border border-iron-800 hover:border-blood/60 hover:text-blood text-iron-500 text-xs flex items-center justify-center transition">
                              ✕
                            </button>
                          }
                        </div>
                      </div>

                      <div class="space-y-2.5">
                        @if (curEx.isTimed) {
                          <div>
                            <label class="field-label text-[10px]">{{ i18n.t('wk.durationSec') }}</label>
                            <div class="flex items-center gap-1.5">
                              <button type="button" (click)="stepValue(row, 'executionSec', -5)" class="btn btn-ghost w-10 h-10 text-base shrink-0">-</button>
                              <input
                                type="number"
                                min="5"
                                [(ngModel)]="row.executionSec"
                                (ngModelChange)="onSetFieldChanged()"
                                class="field !py-2 text-center num text-xl flex-1 min-w-0" />
                              <button type="button" (click)="stepValue(row, 'executionSec', 5)" class="btn btn-ghost w-10 h-10 text-base shrink-0">+</button>
                            </div>
                          </div>
                        } @else {
                          <div [class]="settings.fontScale() === 'xlarge' ? 'grid grid-cols-1 sm:grid-cols-2 gap-2.5' : 'grid grid-cols-2 gap-2.5'">
                            <div class="min-w-0">
                              <label class="field-label text-[10px]">{{ i18n.t('wk.weightKg') }}</label>
                              <div class="flex items-center gap-1">
                                <button type="button" (click)="stepValue(row, 'weightKg', -settings.weightStepKg())" class="btn btn-ghost w-8 h-10 text-sm shrink-0">-</button>
                                <input
                                  type="number"
                                  [attr.step]="settings.weightStepKg()"
                                  min="0"
                                  [(ngModel)]="row.weightKg"
                                  (ngModelChange)="onSetFieldChanged()"
                                  class="field !px-1.5 !py-2 text-center num text-lg flex-1 min-w-0" />
                                <button type="button" (click)="stepValue(row, 'weightKg', settings.weightStepKg())" class="btn btn-ghost w-8 h-10 text-sm shrink-0">+</button>
                              </div>
                            </div>

                            <div class="min-w-0">
                              <label class="field-label text-[10px]">{{ i18n.t('wk.reps') }}</label>
                              <div class="flex items-center gap-1">
                                <button type="button" (click)="stepValue(row, 'reps', -1)" class="btn btn-ghost w-8 h-10 text-sm shrink-0">-</button>
                                <input
                                  type="number"
                                  min="1"
                                  [(ngModel)]="row.reps"
                                  (ngModelChange)="onSetFieldChanged()"
                                  class="field !px-1.5 !py-2 text-center num text-lg flex-1 min-w-0" />
                                <button type="button" (click)="stepValue(row, 'reps', 1)" class="btn btn-ghost w-8 h-10 text-sm shrink-0">+</button>
                              </div>
                            </div>
                          </div>
                        }

                        <button
                          type="button"
                          (click)="toggleSetCompleted(curEx, sIdx)"
                          class="btn w-full py-2.5 text-xs tracking-wider"
                          [class]="row.completed ? 'btn-volt' : 'btn-ghost hover:!border-volt'">
                          {{ row.completed ? i18n.t('wk.done') : i18n.t('wk.checkSet') }}
                        </button>
                      </div>
                    </div>
                  }
                </div>

                <button
                  type="button"
                  (click)="addSetRow(curEx)"
                  class="w-full py-3 rounded-xl border border-dashed border-iron-700 font-display font-bold uppercase text-xs tracking-wider text-iron-400 hover:text-volt hover:border-volt/50 transition">
                  {{ i18n.t('wk.addSet') }}
                </button>
              </section>
            </div>
          }

          <!-- SUB-TAB 2: CRONOMETRU DUAL-MODE & HARTĂ ANATOMICĂ FULL-SIZE -->
          @if (workoutTab() === 'visuals') {
            <div class="space-y-4 animate-[rise_0.25s_ease_both]">
              <!-- Card Cronometru Dual-Mode -->
              <section class="card p-5 flex flex-col items-center space-y-4">
                <div class="text-center">
                  <div class="eyebrow">{{ curEx.exerciseName }}</div>
                </div>

                <div class="relative w-44 h-44 flex items-center justify-center">
                  <svg class="w-full h-full -rotate-90" viewBox="0 0 120 120">
                    <circle cx="60" cy="60" r="52" fill="none" stroke="var(--color-iron-800)" stroke-width="8" />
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
                  <div class="absolute inset-0 flex flex-col items-center justify-center text-center px-3">
                    <span class="eyebrow text-[10px]"
                      [class]="timer.isPaused() ? 'text-gold' : timer.mode() === 'execution' ? 'text-ember-300' : timer.mode() === 'rest' ? 'text-ice' : 'text-iron-400'">
                      {{ timer.isPaused() ? i18n.t('wk.timerPaused') : timer.mode() === 'execution' ? i18n.t('wk.timerExec') : timer.mode() === 'rest' ? i18n.t('wk.timerRest') : i18n.t('wk.timerIdle') }}
                    </span>
                    <span class="num text-4xl text-white mt-1">
                      @if (timer.mode() === 'rest') {
                        {{ timer.formatClock(timer.remainingRestSec()) }}
                      } @else if (timer.mode() === 'execution') {
                        {{ timer.formatClock(timer.remainingExecutionSec()) }}
                      } @else {
                        {{ timer.formatClock(calculatedExecutionSec()) }}
                      }
                    </span>
                    <span class="text-[11px] text-iron-400 mt-1">
                      @if (timer.mode() === 'execution') {
                        {{ i18n.t('wk.execNextRest', { rest: currentRestSec() }) }}
                      } @else if (timer.mode() === 'rest') {
                        {{ i18n.t('wk.restNextExec', { exec: calculatedExecutionSec() }) }}
                      } @else {
                        {{ i18n.t('wk.idleMeta', { exec: calculatedExecutionSec(), rest: currentRestSec() }) }}
                      }
                    </span>
                  </div>
                </div>

                <div class="flex flex-wrap items-center justify-center gap-1.5">
                  @if (timer.isPaused()) {
                    <span class="chip chip-gold">{{ i18n.t('wk.pausedChip') }}</span>
                  } @else if (timer.mode() === 'rest' && timer.isInOptimalRestZone()) {
                    <span class="chip chip-volt">{{ i18n.t('wk.optimalZone') }}</span>
                  } @else if (timer.mode() === 'execution') {
                    <span class="chip chip-ember">{{ i18n.t('wk.execCalcChip', { sec: timer.targetExecutionSec() }) }}</span>
                  }
                  @if (timer.wakeLockActive()) {
                    <span class="chip chip-iron">{{ i18n.t('wk.wakeLockOn') }}</span>
                  }
                </div>

                @if (timer.mode() === 'rest') {
                  <div class="grid grid-cols-3 gap-2 w-full max-w-xs">
                    <button type="button" (click)="timer.adjustRestTime(-15)" class="btn btn-ghost py-2 text-xs">-15s</button>
                    <button type="button" (click)="timer.adjustRestTime(15)" class="btn btn-ghost !text-volt py-2 text-xs">+15s</button>
                    <button type="button" (click)="timer.adjustRestTime(30)" class="btn btn-ghost !text-volt py-2 text-xs">+30s</button>
                  </div>
                }

                <div class="w-full max-w-xs space-y-2">
                  @if (timer.mode() === 'idle') {
                    <button
                      type="button"
                      [disabled]="!hasRemainingSets()"
                      (click)="startActiveExecution()"
                      class="btn btn-volt w-full py-3 text-sm">
                      {{ i18n.t('wk.startSet') }} ({{ calculatedExecutionSec() }}s)
                    </button>
                  } @else {
                    <div class="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        (click)="timer.togglePause()"
                        class="btn py-2.5 text-xs"
                        [class]="timer.isPaused() ? 'btn-volt' : 'btn-ghost !text-gold'">
                        {{ timer.isPaused() ? i18n.t('wk.resumeTimer') : i18n.t('wk.pauseTimer') }}
                      </button>
                      <button type="button" (click)="skipTimerPhase()" class="btn btn-ember py-2.5 text-xs">
                        {{ i18n.t('wk.skipTimer') }}
                      </button>
                    </div>
                    <button
                      type="button"
                      (click)="timer.reset()"
                      class="w-full py-1.5 text-[11px] font-display font-bold uppercase tracking-wider text-iron-400 hover:text-white transition">
                      {{ i18n.t('wk.resetTimer') }}
                    </button>
                  }

                  <button
                    type="button"
                    (click)="toggleAutoCheckOnExecEnd()"
                    class="w-full py-2 px-3 rounded-xl border text-[11px] font-display font-bold uppercase tracking-wider transition"
                    [class]="autoCheckOnExecEnd()
                      ? 'bg-volt/10 border-volt/40 text-volt'
                      : 'bg-iron-950 border-iron-800 text-iron-400 hover:text-iron-200'">
                    {{ autoCheckOnExecEnd() ? i18n.t('wk.autoCheckOn') : i18n.t('wk.autoCheckOff') }}
                  </button>
                </div>
              </section>

              <!-- Card Hartă Anatomică Live Full-Size -->
              <section class="card p-5 flex flex-col items-center space-y-3">
                <div class="flex items-center justify-between w-full">
                  <span class="eyebrow text-iron-300">{{ i18n.t('adm.liveSvg') }}</span>
                  <div class="flex gap-1.5">
                    <span class="chip chip-iron">Ci {{ curEx.effortCoeff }}</span>
                    <span class="chip chip-ice">{{ currentRestSec() }}s</span>
                  </div>
                </div>
                <app-muscle-heatmap [muscleGroups]="curEx.muscleGroups" [compact]="false" [showLegend]="true"></app-muscle-heatmap>
              </section>
            </div>
          }
        }

        <button
          type="button"
          (click)="finishWorkout()"
          [disabled]="submitting() || completedSetsCount() === 0"
          class="btn btn-volt btn-shine w-full py-4 text-base tracking-wider">
          {{ submitting() ? i18n.t('wk.finishing') : i18n.t('wk.finishBtn', { count: completedSetsCount() }) }}
        </button>
      }
    </div>

    <!-- Execution Focus Pop-Out (apare automat la execuția seriei, revine la normal în pauză) -->
    @if (showExecutionPopout() && currentExercise(); as curEx) {
      <div class="exec-popout-backdrop" role="dialog" aria-modal="true" [attr.aria-label]="curEx.exerciseName">
        <div
          class="sheet !p-0 flex flex-col !max-h-[92dvh] !overflow-hidden transition"
          [class]="timer.isPaused()
            ? '!border-gold/70'
            : '!border-ember/75 animate-exec-glow'">
          <div class="h-1.5 w-full hazard-ember shrink-0"></div>

          <div class="p-5 space-y-4 overflow-y-auto flex-1">
            <!-- Top Row: Live Status + Wake Lock + Minimize -->
            <div class="flex items-center justify-between gap-2">
              <div class="flex items-center gap-1.5 flex-wrap min-w-0">
                <span
                  class="chip"
                  [class]="timer.isPaused() ? 'chip-gold' : 'chip-ember'">
                  <span
                    class="w-1.5 h-1.5 rounded-full"
                    [class]="timer.isPaused() ? 'bg-gold' : 'bg-ember animate-pulse'"></span>
                  {{ timer.isPaused() ? i18n.t('wk.timerPaused') : i18n.t('wk.popoutActive') }}
                </span>
                @if (timer.wakeLockActive()) {
                  <span class="chip chip-iron">{{ i18n.t('wk.wakeLockOn') }}</span>
                }
              </div>

              <button
                type="button"
                (click)="minimizeExecutionPopout()"
                class="btn btn-ghost px-2.5 py-1.5 text-[11px] shrink-0">
                ↙ {{ i18n.t('wk.popoutMinimize') }}
              </button>
            </div>

            <!-- Exercise Title + Active Set Target Scoreboard -->
            <div class="text-center space-y-2">
              <h2 class="display text-2xl sm:text-3xl text-white leading-tight">
                {{ curEx.exerciseName }}
              </h2>

              @if (activeSetForTimer(); as activeRow) {
                <div class="flex items-center justify-center gap-1.5 flex-wrap">
                  <span class="chip chip-volt">
                    {{ setTypeBadgeLabel(curEx, activeSetIndex()) }} ·
                    {{ i18n.t('wk.popoutSetOf', { current: activeSetIndex() + 1, total: curEx.sets.length }) }}
                  </span>
                  @if (isOverloadPr(curEx, activeRow)) {
                    <span class="chip chip-ember animate-pr-badge">{{ i18n.t('wk.prBadge') }}</span>
                  }
                </div>

                <div class="card-inset px-4 py-3 flex flex-col items-center justify-center gap-1">
                  <span class="eyebrow text-[9px]">{{ i18n.t('wk.popoutTarget') }}</span>
                  @if (curEx.isTimed) {
                    <div class="num text-3xl text-volt">{{ activeRow.executionSec }}s</div>
                  } @else {
                    <div class="flex items-baseline justify-center gap-2">
                      <span class="num text-3xl text-white">{{ activeRow.weightKg }} <span class="text-lg text-iron-400">kg</span></span>
                      <span class="num text-xl text-ember">×</span>
                      <span class="num text-3xl text-volt">{{ activeRow.reps }} <span class="text-lg text-iron-400">{{ i18n.t('wk.reps') }}</span></span>
                    </div>
                  }
                  @if (activeRow.previousVolume && (activeRow.setType ?? 'working') !== 'warmup') {
                    <div class="text-[11px] text-iron-400">
                      {{ i18n.t('wk.previous') }}:
                      <strong class="text-iron-200">
                        {{ curEx.isTimed ? (activeRow.previousExecutionSec ?? activeRow.previousReps) + 's' : activeRow.previousWeightKg + ' kg × ' + activeRow.previousReps }}
                      </strong>
                    </div>
                  }
                </div>
              }
            </div>

            <!-- Giant Circular Countdown Ring -->
            <div class="flex flex-col items-center">
              <div
                class="relative w-52 h-52 flex items-center justify-center rounded-full transition-transform duration-200"
                [class.scale-[1.03]]="isLastThreeSeconds()">
                <svg class="w-full h-full -rotate-90" viewBox="0 0 120 120">
                  <circle cx="60" cy="60" r="52" fill="none" stroke="var(--color-iron-800)" stroke-width="9" />
                  <circle
                    cx="60"
                    cy="60"
                    r="52"
                    fill="none"
                    [attr.stroke]="isLastThreeSeconds() ? 'var(--color-volt)' : timerRingColor()"
                    stroke-width="9"
                    stroke-linecap="round"
                    [attr.stroke-dasharray]="326.7"
                    [attr.stroke-dashoffset]="timerStrokeOffset()"
                    class="transition-all duration-300" />
                </svg>
                <div class="absolute inset-0 flex flex-col items-center justify-center text-center px-4">
                  <span
                    class="num text-6xl tracking-tight transition-colors"
                    [class]="isLastThreeSeconds() ? 'text-volt' : timer.isPaused() ? 'text-gold' : 'text-white'">
                    {{ timer.formatClock(timer.remainingExecutionSec()) }}
                  </span>
                  <span class="text-xs mt-1.5 font-medium" [class]="isLastThreeSeconds() ? 'text-volt font-bold' : 'text-iron-400'">
                    @if (isLastThreeSeconds()) {
                      {{ i18n.t('wk.popoutLastSeconds') }}
                    } @else if (hasMoreSetsAfterActive()) {
                      {{ i18n.t('wk.execNextRest', { rest: currentRestSec() }) }}
                    } @else {
                      {{ i18n.t('wk.popoutFinalSet') }}
                    }
                  </span>
                </div>
              </div>
            </div>

            <!-- Live Rep Pacer / Tempo Indicator (pentru exerciții pe repetări) -->
            @if (repPaceInfo(); as pace) {
              <div class="card-inset px-3.5 py-2.5 space-y-2">
                <div class="flex items-center justify-between text-[11px]">
                  <span class="font-display font-bold uppercase tracking-wider text-ember-300">
                    {{ i18n.t('wk.popoutRepPace', { current: pace.currentRep, total: pace.totalReps }) }}
                  </span>
                  <span class="text-iron-400">
                    {{ i18n.t('wk.popoutTempo', { sec: pace.secPerRep }) }}
                  </span>
                </div>

                @if (pace.slots.length > 0) {
                  <div class="flex items-center gap-1">
                    @for (slot of pace.slots; track slot) {
                      <span
                        class="h-2 flex-1 rounded-full transition-all duration-300"
                        [class]="slot < pace.currentRep
                          ? 'bg-volt shadow-[0_0_8px_rgba(200,255,61,0.5)]'
                          : slot === pace.currentRep
                            ? 'bg-ember animate-pulse'
                            : 'bg-iron-800'"></span>
                    }
                  </div>
                } @else {
                  <div class="bar">
                    <span [style.width.%]="timer.executionProgressPercent()"></span>
                  </div>
                }
              </div>
            }

            <!-- Mind-Muscle Focus Chips + Toggleable Compact SVG Heatmap -->
            <div class="space-y-2">
              <div class="flex items-center justify-between gap-2 flex-wrap">
                <div class="flex flex-wrap items-center gap-1.5">
                  @for (m of curEx.muscleGroups; track m.muscleGroupId) {
                    <span class="chip" [class]="m.isPrimary ? 'chip-blood' : 'chip-ember'">
                      {{ i18n.muscleName(m.name) }} {{ m.isPrimary ? '100%' : '40%' }}
                    </span>
                  }
                </div>
                <button
                  type="button"
                  (click)="popoutShowHeatmap.set(!popoutShowHeatmap())"
                  class="text-[11px] font-display font-bold uppercase tracking-wider text-iron-400 hover:text-volt transition shrink-0">
                  {{ popoutShowHeatmap() ? i18n.t('wk.popoutHideHeatmap') : i18n.t('wk.popoutShowHeatmap') }}
                </button>
              </div>

              @if (popoutShowHeatmap()) {
                <div class="flex justify-center pt-1 animate-[rise_0.2s_ease_both]">
                  <app-muscle-heatmap [muscleGroups]="curEx.muscleGroups" [compact]="true" [showLegend]="false"></app-muscle-heatmap>
                </div>
              }
            </div>

            <!-- Giant One-Thumb Controls -->
            <div class="space-y-2.5 pt-1">
              <button
                type="button"
                (click)="finishActiveSetFromPopout()"
                class="btn btn-volt btn-shine w-full py-4 text-base tracking-wider">
                {{ hasMoreSetsAfterActive()
                  ? i18n.t('wk.popoutFinishToRest', { rest: currentRestSec() })
                  : i18n.t('wk.popoutFinishLastSet') }}
              </button>

              <div class="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  (click)="timer.togglePause()"
                  class="btn py-2.5 text-xs"
                  [class]="timer.isPaused() ? 'btn-volt' : 'btn-ghost !text-gold'">
                  {{ timer.isPaused() ? i18n.t('wk.resumeTimer') : i18n.t('wk.pauseTimer') }}
                </button>
                <button
                  type="button"
                  (click)="timer.adjustExecutionTime(10)"
                  class="btn btn-ghost !text-ember-300 py-2.5 text-xs">
                  +10s
                </button>
                <button
                  type="button"
                  (click)="stopExecutionFromPopout()"
                  class="btn btn-danger py-2.5 text-xs">
                  ⏹ {{ i18n.t('wk.stop') }}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    }

    <!-- Swap Modal -->
    @if (showSwapModal()) {
      <div class="backdrop">
        <div class="sheet !border-ember/50 space-y-3.5">
          <div class="flex items-start justify-between gap-2">
            <div>
              <span class="eyebrow text-ember">{{ i18n.t('wk.swapTag') }}</span>
              <h3 class="display text-2xl text-white mt-0.5">{{ i18n.t('wk.swapTitle') }}</h3>
              <p class="text-xs text-iron-400">{{ i18n.t('wk.swapDesc') }}</p>
            </div>
            <button type="button" (click)="showSwapModal.set(false)" class="btn btn-ghost w-8 h-8 text-base">&times;</button>
          </div>

          @if (swapLoading()) {
            <div class="py-6 text-center text-xs text-iron-400">{{ i18n.t('wk.swapLoading') }}</div>
          } @else if (swapAlternatives().length === 0) {
            <div class="py-6 text-center text-xs text-iron-400">{{ i18n.t('wk.swapEmpty') }}</div>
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
                    {{ i18n.t('wk.restLabel', { sec: alt.defaultRestSec }) }} · {{ alt.description }}
                  </div>
                </button>
              }
            </div>
          }
        </div>
      </div>
    }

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
  private readonly destroyRef = inject(DestroyRef);
  readonly timer = inject(TimerService);
  readonly offlineStore = inject(OfflineWorkoutStore);
  readonly i18n = inject(I18nService);
  readonly settings = inject(UserSettingsService);
  private readonly questNotifications = inject(QuestNotificationService);

  readonly workoutTab = signal<'sets' | 'visuals'>('sets');
  readonly loading = signal(false);
  readonly submitting = signal(false);
  readonly autoCheckOnExecEnd = signal(this.settings.autoCheckOnExecEnd());
  readonly templates = signal<WorkoutTemplateDto[]>([]);
  readonly draft = signal<ActiveWorkoutDraft | null>(null);
  readonly statusMessage = signal('');
  readonly summaryResult = signal<WorkoutSummaryDto | null>(null);

  readonly executionPopoutMinimized = signal(false);
  readonly popoutShowHeatmap = signal(false);
  private previousTimerMode: TimerMode = 'idle';

  readonly showSwapModal = signal(false);
  readonly swapLoading = signal(false);
  readonly swapAlternatives = signal<ExerciseDto[]>([]);
  readonly showCatalogPicker = signal(false);
  readonly catalogExercises = signal<ExerciseDto[]>([]);
  readonly catalogPickerSearch = signal('');
  readonly selectedFreeExIds = signal<Set<string>>(new Set());
  private readonly loggedSetKeys = new Set<string>();

  readonly filteredCatalogForFreeWorkout = computed(() => {
    const q = this.catalogPickerSearch().trim().toLowerCase();
    const list = this.catalogExercises();
    if (!q) return list;
    return list.filter((e) => e.name.toLowerCase().includes(q));
  });

  readonly currentExercise = computed<ActiveExerciseItem | null>(() => {
    const d = this.draft();
    if (!d || d.exercises.length === 0) return null;
    return d.exercises[d.selectedExerciseIndex] ?? d.exercises[0];
  });

  readonly currentRestSec = computed<number>(
    () => this.currentExercise()?.restSec || TimerService.DEFAULT_REST_SEC
  );

  readonly activeSetForTimer = computed<ActiveSetRow | null>(() => {
    const curEx = this.currentExercise();
    if (!curEx || curEx.sets.length === 0) return null;
    return curEx.sets.find((s) => !s.completed) ?? null;
  });

  readonly activeSetIndex = computed<number>(() => {
    const curEx = this.currentExercise();
    if (!curEx || curEx.sets.length === 0) return -1;
    return curEx.sets.findIndex((s) => !s.completed);
  });

  readonly hasRemainingSets = computed<boolean>(() => this.activeSetForTimer() !== null);

  readonly hasMoreSetsAfterActive = computed<boolean>(() => {
    const curEx = this.currentExercise();
    if (!curEx) return false;
    return curEx.sets.filter((s) => !s.completed).length > 1;
  });

  readonly showExecutionPopout = computed<boolean>(
    () =>
      this.draft() !== null &&
      this.currentExercise() !== null &&
      this.summaryResult() === null &&
      this.timer.mode() === 'execution' &&
      !this.executionPopoutMinimized()
  );

  readonly isLastThreeSeconds = computed<boolean>(
    () =>
      this.timer.mode() === 'execution' &&
      !this.timer.isPaused() &&
      this.timer.remainingExecutionSec() > 0 &&
      this.timer.remainingExecutionSec() <= 3
  );

  readonly repPaceInfo = computed<{
    currentRep: number;
    totalReps: number;
    secPerRep: number;
    slots: number[];
  } | null>(() => {
    const curEx = this.currentExercise();
    const activeRow = this.activeSetForTimer();
    if (!curEx || !activeRow || curEx.isTimed) return null;

    const totalReps = Math.max(1, Math.round(Number(activeRow.reps) || 1));
    const secPerRep = TimerService.getSecPerRep(curEx.effortCoeff);
    const targetSec = Math.max(1, this.timer.targetExecutionSec());
    const elapsed = this.timer.elapsedSec();
    const currentRep = Math.min(totalReps, Math.max(1, Math.floor((elapsed / targetSec) * totalReps) + 1));
    const slots = totalReps <= 15 ? Array.from({ length: totalReps }, (_, idx) => idx + 1) : [];

    return { currentRep, totalReps, secPerRep, slots };
  });

  readonly nextUnfinishedExercise = computed<{ index: number; exercise: ActiveExerciseItem } | null>(() => {
    const d = this.draft();
    if (!d || d.exercises.length <= 1) return null;
    const total = d.exercises.length;
    for (let offset = 1; offset < total; offset++) {
      const idx = (d.selectedExerciseIndex + offset) % total;
      const ex = d.exercises[idx];
      if (ex.sets.some((s) => !s.completed)) {
        return { index: idx, exercise: ex };
      }
    }
    return null;
  });

  readonly calculatedExecutionSec = computed<number>(() => {
    const curEx = this.currentExercise();
    if (!curEx) return TimerService.DEFAULT_EXECUTION_SEC;
    const row = this.activeSetForTimer() ?? curEx.sets[curEx.sets.length - 1];
    return TimerService.calculateExecutionSec({
      isTimed: curEx.isTimed,
      effortCoeff: curEx.effortCoeff,
      reps: row?.reps ?? 10,
      executionSec: row?.executionSec,
    });
  });

  constructor() {
    effect(() => {
      const execSec = this.calculatedExecutionSec();
      const moreSets = this.hasRemainingSets();
      this.timer.setNextExecutionSec(execSec);
      this.timer.setAutoCycleEnabled(moreSets);
    });

    // Deschide automat pop-out-ul de execuție când se intră în modul 'execution' (manual sau la finalul pauzei)
    effect(() => {
      const currentMode = this.timer.mode();
      if (currentMode === 'execution' && this.previousTimerMode !== 'execution') {
        this.executionPopoutMinimized.set(false);
        this.popoutShowHeatmap.set(false);
      }
      this.previousTimerMode = currentMode;
    });

    this.timer.phaseCompleted$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((phase) => {
      if (phase !== 'execution') return;
      const curEx = this.currentExercise();
      if (!curEx) return;

      const activeIdx = curEx.sets.findIndex((s) => !s.completed);
      if (activeIdx < 0) {
        this.timer.stop();
        return;
      }

      if (this.autoCheckOnExecEnd()) {
        this.completeActiveSetFromTimer(curEx, activeIdx, false);
      }
    });
  }

  readonly totalSetsCount = computed(() =>
    (this.draft()?.exercises ?? []).reduce(
      (acc, ex) => acc + ex.sets.filter((s) => (s.setType ?? 'working') !== 'warmup').length,
      0
    )
  );

  readonly completedSetsCount = computed(() =>
    (this.draft()?.exercises ?? []).reduce(
      (acc, ex) => acc + ex.sets.filter((s) => s.completed && (s.setType ?? 'working') !== 'warmup').length,
      0
    )
  );

  readonly sessionCompletedVolume = computed(() =>
    (this.draft()?.exercises ?? []).reduce(
      (acc, ex) =>
        acc +
        ex.sets
          .filter((s) => s.completed && (s.setType ?? 'working') !== 'warmup')
          .reduce((sum, s) => {
            const safeWeight = Math.max(0, Number(s.weightKg) || 0);
            const safeReps = Math.max(0, Number(s.reps) || 0);
            const safeExec = Math.max(0, Number(s.executionSec) || 0);
            return sum + (ex.isTimed ? safeExec * Math.max(50, safeWeight) : safeWeight * safeReps);
          }, 0),
      0
    )
  );

  readonly timerRingColor = computed(() => {
    if (this.timer.isPaused()) return 'var(--color-gold)';
    if (this.timer.mode() === 'execution') return 'var(--color-ember)';
    if (this.timer.mode() === 'rest') {
      if (this.timer.isInOptimalRestZone()) return 'var(--color-volt)';
      return 'var(--color-ice)';
    }
    return 'var(--color-iron-700)';
  });

  readonly timerStrokeOffset = computed(() => {
    const circumference = 326.7;
    if (this.timer.mode() === 'rest') {
      const pct = this.timer.restProgressPercent();
      return circumference * (1 - pct / 100);
    }
    if (this.timer.mode() === 'execution') {
      const pct = this.timer.executionProgressPercent();
      return circumference * (1 - pct / 100);
    }
    return circumference;
  });

  startActiveExecution(): void {
    this.executionPopoutMinimized.set(false);
    this.popoutShowHeatmap.set(false);
    this.timer.startExecution(this.calculatedExecutionSec(), this.currentRestSec());
  }

  openExecutionPopout(): void {
    this.executionPopoutMinimized.set(false);
  }

  minimizeExecutionPopout(): void {
    this.executionPopoutMinimized.set(true);
  }

  onMiniTimerClick(): void {
    if (this.timer.mode() === 'execution') {
      this.openExecutionPopout();
      return;
    }
    this.workoutTab.set('visuals');
  }

  finishActiveSetFromPopout(): void {
    const curEx = this.currentExercise();
    const activeIdx = curEx ? curEx.sets.findIndex((s) => !s.completed) : -1;
    if (curEx && activeIdx >= 0) {
      this.completeActiveSetFromTimer(curEx, activeIdx, true);
      return;
    }
    this.timer.skipPhase(this.calculatedExecutionSec(), this.currentRestSec());
  }

  stopExecutionFromPopout(): void {
    this.executionPopoutMinimized.set(false);
    this.timer.stop();
  }

  toggleAutoCheckOnExecEnd(): void {
    const next = !this.autoCheckOnExecEnd();
    this.autoCheckOnExecEnd.set(next);
    this.settings.setAutoCheckOnExecEnd(next);
  }

  skipTimerPhase(): void {
    if (this.timer.mode() === 'execution' && this.autoCheckOnExecEnd()) {
      const curEx = this.currentExercise();
      const activeIdx = curEx ? curEx.sets.findIndex((s) => !s.completed) : -1;
      if (curEx && activeIdx >= 0) {
        this.completeActiveSetFromTimer(curEx, activeIdx, true);
        return;
      }
    }
    this.timer.skipPhase(this.calculatedExecutionSec(), this.currentRestSec());
  }

  private completeActiveSetFromTimer(ex: ActiveExerciseItem, setIdx: number, transitionTimer: boolean): void {
    const row = ex.sets[setIdx];
    if (!row || row.completed) return;

    row.completed = true;
    const setKey = `${ex.exerciseId}:${row.setOrder}`;
    const nextRow = ex.sets.find((s) => !s.completed) ?? null;
    const hasMore = nextRow !== null;
    const targetRest = ex.restSec || TimerService.DEFAULT_REST_SEC;

    if (transitionTimer) {
      const nextExecSec = TimerService.calculateExecutionSec({
        isTimed: ex.isTimed,
        effortCoeff: ex.effortCoeff,
        reps: nextRow?.reps ?? row.reps,
        executionSec: nextRow?.executionSec ?? row.executionSec,
      });
      const measured = this.timer.finishSetAndStartRest(targetRest, nextExecSec, hasMore);
      if (!ex.isTimed) {
        row.executionSec = measured.executionSec;
      }
      row.restTakenSec = setIdx === 0 ? targetRest : measured.restTakenSec;
    } else {
      if (!ex.isTimed) {
        row.executionSec = this.timer.lastExecutionSec();
      }
      row.restTakenSec = setIdx === 0 ? targetRest : (this.timer.lastRestTakenSec() ?? targetRest);
      if (!hasMore) {
        this.timer.stop();
      }
    }

    this.loggedSetKeys.add(setKey);
    this.onSetFieldChanged();
  }

  ngOnInit(): void {
    this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      const userId = this.auth.currentUser()?.id ?? '';
      const templateId = params.get('templateId');

      if (templateId) {
        this.startFromTemplate(templateId);
        return;
      }

      const existing = this.offlineStore.loadDraft(userId);
      if (existing) {
        this.loggedSetKeys.clear();
        for (const ex of existing.exercises) {
          for (const s of ex.sets) {
            if (s.completed) {
              this.loggedSetKeys.add(`${ex.exerciseId}:${s.setOrder}`);
            }
          }
        }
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
          const plannedSets = ex.plannedSets ?? [];
          const count =
            plannedSets.length > 0
              ? plannedSets.length
              : Math.max(ex.targetSets, ex.previousSets.length, 1);
          const fallbackLast = ex.previousSets[ex.previousSets.length - 1];
          for (let i = 1; i <= count; i++) {
            const planned = plannedSets.find((p) => p.setOrder === i);
            const exactPrev = ex.previousSets.find((p) => p.setOrder === i);
            const prefill = exactPrev ?? fallbackLast;
            rows.push({
              setOrder: i,
              setType: 'working',
              weightKg: planned ? planned.weightKg : prefill ? prefill.weightKg : ex.isTimed ? 50 : 40,
              reps: planned ? (ex.isTimed ? 1 : planned.reps) : prefill ? prefill.reps : ex.isTimed ? 1 : ex.targetReps,
              executionSec:
                planned && ex.isTimed
                  ? planned.reps
                  : prefill && ex.isTimed
                    ? prefill.executionSec
                    : ex.isTimed
                      ? ex.targetReps || 60
                      : 32,
              restTakenSec: ex.restSec,
              completed: false,
              previousWeightKg: exactPrev?.weightKg,
              previousReps: exactPrev?.reps,
              previousExecutionSec: exactPrev?.executionSec,
              previousVolume: exactPrev?.volume,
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

        this.loggedSetKeys.clear();
        this.timer.reset();
        this.draft.set(newDraft);
        this.offlineStore.saveDraft(newDraft);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.statusMessage.set(this.i18n.t('wk.loadErr'));
        if (this.templates().length === 0) {
          this.api.getTemplates().subscribe({
            next: (tpls) => this.templates.set(tpls),
            error: () => {},
          });
        }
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

  isActiveSet(row: ActiveSetRow): boolean {
    const active = this.activeSetForTimer();
    return active !== null && active.setOrder === row.setOrder;
  }

  setTypeBadgeLabel(ex: ActiveExerciseItem, setIdx: number): string {
    const row = ex.sets[setIdx];
    const type = row?.setType ?? 'working';
    if (type === 'warmup') return 'W';
    const workingIndex = ex.sets
      .slice(0, setIdx + 1)
      .filter((s) => (s.setType ?? 'working') !== 'warmup').length;
    return type === 'failure' ? `F${workingIndex}` : `S${workingIndex}`;
  }

  setTypeBadgeClass(row: ActiveSetRow): string {
    if (row.completed) return 'bg-volt text-iron-950 border-volt';
    const type = row.setType ?? 'working';
    if (type === 'warmup') return 'bg-ice/15 text-ice border-ice/50';
    if (type === 'failure') return 'bg-blood/20 text-rose-300 border-blood/60';
    return 'bg-iron-800 text-iron-300 border-iron-700 hover:border-volt/50';
  }

  cycleSetType(ex: ActiveExerciseItem, setIdx: number): void {
    const row = ex.sets[setIdx];
    if (!row) return;
    const order: SetType[] = ['working', 'warmup', 'failure'];
    const current = row.setType ?? 'working';
    row.setType = order[(order.indexOf(current) + 1) % order.length];
    this.rebindPreviousHistory(ex);
    this.onSetFieldChanged();
  }

  getPrTarget(
    ex: ActiveExerciseItem,
    row: ActiveSetRow
  ): { weightKg?: number; reps?: number; executionSec?: number; label: string } | null {
    if ((row.setType ?? 'working') === 'warmup') return null;
    if (!row.previousVolume || row.previousVolume <= 0) return null;

    if (ex.isTimed) {
      const targetSec = Math.max(5, Math.round((row.previousExecutionSec ?? 60) + 5));
      return { executionSec: targetSec, label: `⚡ PR: ${targetSec}s` };
    }

    const prevWeight = Number(row.previousWeightKg ?? 0);
    const prevReps = Math.max(1, Math.round(Number(row.previousReps ?? 8)));
    if (prevWeight > 0) {
      const targetWeight = Number((prevWeight + this.settings.weightStepKg()).toFixed(2));
      return { weightKg: targetWeight, reps: prevReps, label: `⚡ PR: ${targetWeight}×${prevReps}` };
    }

    const targetReps = prevReps + 1;
    return { weightKg: prevWeight, reps: targetReps, label: `⚡ PR: ${targetReps} rep` };
  }

  applyPrTarget(ex: ActiveExerciseItem, row: ActiveSetRow): void {
    const target = this.getPrTarget(ex, row);
    if (!target) return;
    if (typeof target.weightKg === 'number') row.weightKg = target.weightKg;
    if (typeof target.reps === 'number') row.reps = target.reps;
    if (typeof target.executionSec === 'number') row.executionSec = target.executionSec;
    this.onSetFieldChanged();
  }

  isOverloadPr(ex: ActiveExerciseItem, row: ActiveSetRow): boolean {
    if ((row.setType ?? 'working') === 'warmup') return false;
    if (!row.previousVolume || row.previousVolume <= 0) return false;
    const safeWeight = Math.max(0, Number(row.weightKg) || 0);
    const safeReps = Math.max(0, Number(row.reps) || 0);
    const safeExec = Math.max(0, Number(row.executionSec) || 0);
    const currentVol = ex.isTimed ? safeExec * Math.max(50, safeWeight) : safeWeight * safeReps;
    return currentVol > row.previousVolume;
  }

  stepValue(row: ActiveSetRow, field: 'weightKg' | 'reps' | 'executionSec', delta: number): void {
    const min = field === 'weightKg' ? 0 : field === 'reps' ? 1 : 5;
    const next = Math.max(min, Number(((Number(row[field]) || 0) + delta).toFixed(2)));
    row[field] = field === 'weightKg' ? next : Math.round(next);
    this.onSetFieldChanged();
  }

  onSetFieldChanged(): void {
    const d = this.draft();
    if (!d) return;
    const updated: ActiveWorkoutDraft = {
      ...d,
      exercises: d.exercises.map((ex, idx) =>
        idx === d.selectedExerciseIndex ? { ...ex, sets: [...ex.sets] } : ex
      ),
    };
    this.draft.set(updated);
    this.offlineStore.saveDraft(updated);
  }

  toggleSetCompleted(ex: ActiveExerciseItem, setIdx: number): void {
    const row = ex.sets[setIdx];
    if (!row) return;

    row.completed = !row.completed;
    const setKey = `${ex.exerciseId}:${row.setOrder}`;
    if (row.completed && !this.loggedSetKeys.has(setKey)) {
      const nextRow = ex.sets.find((s) => !s.completed) ?? null;
      const hasMore = nextRow !== null;
      const nextExecSec = TimerService.calculateExecutionSec({
        isTimed: ex.isTimed,
        effortCoeff: ex.effortCoeff,
        reps: nextRow?.reps ?? row.reps,
        executionSec: nextRow?.executionSec ?? row.executionSec,
      });
      const targetRest = ex.restSec || TimerService.DEFAULT_REST_SEC;
      const measured = this.timer.finishSetAndStartRest(targetRest, nextExecSec, hasMore);
      if (!ex.isTimed) {
        row.executionSec = measured.executionSec;
      }
      row.restTakenSec = setIdx === 0 ? targetRest : measured.restTakenSec;
      this.loggedSetKeys.add(setKey);
    } else if (row.completed && !ex.sets.some((s) => !s.completed)) {
      this.timer.stop();
    }

    this.onSetFieldChanged();
  }

  addSetRow(ex: ActiveExerciseItem): void {
    const last = ex.sets[ex.sets.length - 1];
    const nextOrder = ex.sets.length + 1;
    ex.sets.push({
      setOrder: nextOrder,
      setType: 'working',
      weightKg: last?.weightKg ?? (ex.isTimed ? 50 : 40),
      reps: last?.reps ?? (ex.isTimed ? 1 : 10),
      executionSec: last?.executionSec ?? (ex.isTimed ? 60 : 32),
      restTakenSec: ex.restSec,
      completed: false,
    });
    this.rebindPreviousHistory(ex);
    this.onSetFieldChanged();
  }

  removeSetRow(ex: ActiveExerciseItem, setIdx: number): void {
    if (ex.sets.length <= 1) return;
    ex.sets.splice(setIdx, 1);

    for (const key of Array.from(this.loggedSetKeys)) {
      if (key.startsWith(`${ex.exerciseId}:`)) {
        this.loggedSetKeys.delete(key);
      }
    }

    ex.sets.forEach((s, idx) => {
      s.setOrder = idx + 1;
      if (s.completed) {
        this.loggedSetKeys.add(`${ex.exerciseId}:${s.setOrder}`);
      }
    });

    this.rebindPreviousHistory(ex);
    if (!ex.sets.some((s) => !s.completed)) {
      this.timer.stop();
    }
    this.onSetFieldChanged();
  }

  private rebindPreviousHistory(ex: ActiveExerciseItem): void {
    let workingOrder = 0;
    for (const row of ex.sets) {
      if ((row.setType ?? 'working') === 'warmup') {
        row.previousWeightKg = undefined;
        row.previousReps = undefined;
        row.previousExecutionSec = undefined;
        row.previousVolume = undefined;
      } else {
        workingOrder += 1;
        const exactPrev = ex.previousSets.find((p) => p.setOrder === workingOrder);
        row.previousWeightKg = exactPrev?.weightKg;
        row.previousReps = exactPrev?.reps;
        row.previousExecutionSec = exactPrev?.executionSec;
        row.previousVolume = exactPrev?.volume;
      }
    }
  }

  openCatalogWorkoutPicker(): void {
    this.showCatalogPicker.set(true);
    this.catalogPickerSearch.set('');
    this.selectedFreeExIds.set(new Set());
    if (this.catalogExercises().length === 0) {
      this.api.getExercises().subscribe({
        next: (list) => this.catalogExercises.set(list),
        error: () => {},
      });
    }
  }

  toggleFreeWorkoutExercise(id: string): void {
    const copy = new Set(this.selectedFreeExIds());
    if (copy.has(id)) copy.delete(id);
    else copy.add(id);
    this.selectedFreeExIds.set(copy);
  }

  startFreeWorkout(): void {
    const ids = Array.from(this.selectedFreeExIds());
    if (ids.length === 0) return;
    const userId = this.auth.currentUser()?.id ?? '';
    const exMap = new Map(this.catalogExercises().map((e) => [e.id, e] as const));

    const exercises: ActiveExerciseItem[] = ids
      .map((id) => exMap.get(id))
      .filter((e): e is ExerciseDto => !!e)
      .map((ex) => ({
        exerciseId: ex.id,
        exerciseName: ex.name,
        description: ex.description,
        effortCoeff: ex.effortCoeff,
        restSec: ex.defaultRestSec || TimerService.DEFAULT_REST_SEC,
        isTimed: ex.isTimed,
        svgMapKey: ex.svgMapKey,
        muscleGroups: ex.muscleGroups,
        previousSets: [],
        sets: [1, 2, 3].map((setOrder) => ({
          setOrder,
          setType: 'working' as const,
          weightKg: ex.isTimed ? 50 : 40,
          reps: ex.isTimed ? 1 : 10,
          executionSec: ex.isTimed ? 60 : 32,
          restTakenSec: ex.defaultRestSec || TimerService.DEFAULT_REST_SEC,
          completed: false,
        })),
      }));

    const newDraft: ActiveWorkoutDraft = {
      userId,
      templateId: null,
      name: this.i18n.t('wk.freeWorkoutTitle'),
      startedAtUtc: new Date().toISOString(),
      selectedExerciseIndex: 0,
      exercises,
      lastSavedAtIso: new Date().toISOString(),
    };

    this.loggedSetKeys.clear();
    this.timer.reset();
    this.showCatalogPicker.set(false);
    this.draft.set(newDraft);
    this.offlineStore.saveDraft(newDraft);
  }

  openSwapModal(ex: ActiveExerciseItem): void {
    this.showSwapModal.set(true);
    this.swapLoading.set(true);
    this.swapAlternatives.set([]);
    const activeIds = new Set((this.draft()?.exercises ?? []).map((item) => item.exerciseId));
    this.api.getExerciseAlternatives(ex.exerciseId).subscribe({
      next: (alts) => {
        this.swapAlternatives.set(alts.filter((a) => !activeIds.has(a.id)));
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

    const fallbackLast = prevSets[prevSets.length - 1];
    const modeChanged = alt.isTimed !== oldEx.isTimed;
    const newSets: ActiveSetRow[] = oldEx.sets.map((s, i) => {
      const exactPrev = prevSets.find((p) => p.setOrder === i + 1);
      const prefill = exactPrev ?? fallbackLast;
      return {
        setOrder: i + 1,
        setType: s.setType ?? 'working',
        weightKg: prefill ? prefill.weightKg : modeChanged ? (alt.isTimed ? 50 : 40) : s.weightKg,
        reps: prefill ? prefill.reps : modeChanged ? (alt.isTimed ? 1 : 10) : s.reps,
        executionSec: prefill && alt.isTimed ? prefill.executionSec : alt.isTimed ? 60 : 32,
        restTakenSec: alt.defaultRestSec,
        completed: false,
        previousWeightKg: exactPrev?.weightKg,
        previousReps: exactPrev?.reps,
        previousExecutionSec: exactPrev?.executionSec,
        previousVolume: exactPrev?.volume,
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
    this.rebindPreviousHistory(replaced);

    for (const key of Array.from(this.loggedSetKeys)) {
      if (key.startsWith(`${oldEx.exerciseId}:`)) {
        this.loggedSetKeys.delete(key);
      }
    }
    this.timer.stop();

    const updatedExercises = [...d.exercises];
    updatedExercises[idx] = replaced;
    const updatedDraft = { ...d, exercises: updatedExercises };
    this.draft.set(updatedDraft);
    this.offlineStore.saveDraft(updatedDraft);
  }

  finishWorkout(): void {
    const d = this.draft();
    if (!d) return;

    const orderByExercise = new Map<string, number>();
    const completedSets = d.exercises.flatMap((ex) =>
      ex.sets
        .filter((s) => s.completed && (s.setType ?? 'working') !== 'warmup')
        .map((s) => {
          const nextOrder = (orderByExercise.get(ex.exerciseId) ?? 0) + 1;
          orderByExercise.set(ex.exerciseId, nextOrder);
          const parsedWeight = Number(s.weightKg);
          const parsedReps = Number(s.reps);
          const parsedExec = Number(s.executionSec);
          const parsedRest = Number(s.restTakenSec);
          return {
            exerciseId: ex.exerciseId,
            setOrder: nextOrder,
            weightKg: Number.isFinite(parsedWeight) ? Math.max(0, parsedWeight) : 0,
            reps: ex.isTimed ? 1 : Math.max(1, Math.round(Number.isFinite(parsedReps) ? parsedReps : 1)),
            executionSec: Math.max(1, Math.round(Number.isFinite(parsedExec) ? parsedExec : ex.isTimed ? 60 : 30)),
            restTakenSec: Math.max(0, Math.round(Number.isFinite(parsedRest) ? parsedRest : ex.restSec)),
          };
        })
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
      this.offlineStore.enqueuePendingSubmission(d.userId, payload);
      this.offlineStore.clearDraft();
      this.timer.reset();
      this.draft.set(null);
      this.router.navigate(['/dashboard'], { state: { offlineSaved: true } });
      return;
    }

    this.submitting.set(true);
    this.statusMessage.set('');
    this.api.completeWorkout(payload).subscribe({
      next: (summary) => {
        this.submitting.set(false);
        this.offlineStore.clearDraft();
        this.timer.reset();
        const curUser = this.auth.currentUser();
        if (curUser) {
          this.auth.updateLocalUser({
            ...curUser,
            totalXp: summary.userTotalXp,
            currentStreak: summary.currentStreak,
            bestStreak: Math.max(curUser.bestStreak, summary.currentStreak),
            avatarTier: summary.avatarTier,
          });
        }
        if (summary.completedQuests.length > 0) {
          this.questNotifications.increment(summary.completedQuests.length);
        }
        this.summaryResult.set(summary);
      },
      error: (err) => {
        this.submitting.set(false);
        if (err?.status === 0) {
          this.offlineStore.enqueuePendingSubmission(d.userId, payload);
          this.offlineStore.clearDraft();
          this.timer.reset();
          this.draft.set(null);
          this.router.navigate(['/dashboard'], { state: { offlineSaved: true } });
        } else {
          this.statusMessage.set(err?.error?.detail ?? this.i18n.t('wk.saveErr'));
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
