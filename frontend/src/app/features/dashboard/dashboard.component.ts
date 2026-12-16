import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { I18nService } from '../../core/services/i18n.service';
import { OfflineWorkoutStore } from '../../core/services/offline-workout.store';
import {
  DashboardDto,
  ExerciseDto,
  MuscleGroupDto,
  QuestType,
  WorkoutTemplateDto,
} from '../../core/models/gymrpg.models';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    <div class="space-y-6 pb-4 animate-[rise_0.4s_ease_both]">
      @if (offlineNotice()) {
        <div class="p-4 rounded-2xl bg-ember/15 border border-ember/50 text-ember-300 text-xs flex items-center justify-between gap-3 font-medium">
          <span>{{ offlineNotice() }}</span>
          <button type="button" (click)="offlineNotice.set('')" class="text-ember font-bold text-base">&times;</button>
        </div>
      }

      @if (hasActiveDraft()) {
        <section class="p-4 rounded-2xl bg-volt/10 border border-volt/50 flex items-center justify-between gap-3">
          <div>
            <div class="font-display font-extrabold uppercase text-sm text-volt tracking-wide">
              {{ i18n.t('dash.activeDraftTitle') }}
            </div>
            <div class="text-xs text-iron-300 mt-0.5">{{ i18n.t('dash.activeDraftDesc') }}</div>
          </div>
          <a routerLink="/workout" class="btn btn-volt px-4 py-2.5 text-xs shrink-0">
            {{ i18n.t('dash.resume') }}
          </a>
        </section>
      }

      @if (offlineStore.pendingCount() > 0) {
        <section class="p-4 rounded-2xl bg-ember/15 border border-ember/50 space-y-2.5">
          <div class="flex items-center justify-between gap-3">
            <div>
              <div class="font-display font-extrabold uppercase text-sm text-ember-300 tracking-wide">
                {{ i18n.t('dash.pendingTitle', { count: offlineStore.pendingCount() }) }}
              </div>
              <div class="text-xs text-iron-300 mt-0.5">
                {{ offlineStore.isOnline() ? i18n.t('dash.pendingOnline') : i18n.t('dash.pendingOffline') }}
              </div>
            </div>
            <div class="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                (click)="syncPending()"
                [disabled]="!offlineStore.isOnline() || syncing()"
                class="btn btn-ember px-3.5 py-2 text-xs">
                {{ syncing() ? i18n.t('dash.syncing') : i18n.t('dash.syncNow') }}
              </button>
              @if (syncError()) {
                <button type="button" (click)="discardFirstPending()" class="btn btn-danger px-2.5 py-2 text-xs">
                  {{ i18n.t('dash.discardPending') }}
                </button>
              }
            </div>
          </div>
          @if (syncError()) {
            <div class="text-xs text-rose-200">{{ syncError() }}</div>
          }
        </section>
      }

      @if (loading()) {
        <div class="space-y-4">
          <div class="h-32 skeleton"></div>
          <div class="h-12 skeleton"></div>
          <div class="h-44 skeleton"></div>
        </div>
      } @else if (data(); as d) {
        <!-- Compact Airy Hero Strip -->
        <section class="card p-5 grid-texture">
          <div class="flex items-center justify-between gap-4">
            <div class="min-w-0">
              <div class="flex items-center gap-2 flex-wrap">
                <span class="chip"
                  [class]="d.user.visibilityMode === 'Public'
                    ? 'chip-gold'
                    : d.user.visibilityMode === 'TrainersOnly'
                      ? 'chip-ice'
                      : 'chip-volt'">
                  {{ d.activeStrategy === 'CompetitiveGamification' ? i18n.t('strategy.competitive') : i18n.t('strategy.self') }}
                </span>
                <span class="chip chip-iron">{{ i18n.visibilityLabel(d.user.visibilityMode) }}</span>
              </div>

              <h1 class="display text-3xl text-white mt-3 truncate">
                {{ d.user.fullName }}
              </h1>
              <div class="flex items-center gap-2.5 mt-1.5 text-xs text-iron-400">
                <span>{{ i18n.t('dash.avgLevel') }} <strong class="text-volt">L{{ d.averageLevel }}</strong></span>
                <span>·</span>
                <span><strong class="text-white">{{ d.user.totalXp | number }}</strong> {{ i18n.t('dash.totalXp') }}</span>
                @if (d.currentWeeklyRank) {
                  <span>·</span>
                  <span class="text-gold font-bold">#{{ d.currentWeeklyRank }}</span>
                }
              </div>
            </div>

            <div class="px-4 py-3 rounded-2xl bg-iron-950/90 border border-ember/40 text-center shrink-0 shadow-[0_0_24px_rgba(255,107,44,0.14)]">
              <div class="flex items-center justify-center gap-1">
                <span class="inline-block animate-flicker text-lg leading-none">🔥</span>
                <span class="num text-2xl text-ember">{{ d.user.currentStreak }}</span>
              </div>
              <div class="eyebrow text-[9px] text-ember-300 mt-1">{{ i18n.t('dash.streak') }}</div>
            </div>
          </div>
        </section>

        <!-- Sub-tabs Navigation -->
        <div class="segment grid-cols-3">
          <button type="button" (click)="activeTab.set('templates')" [class.on]="activeTab() === 'templates'">
            {{ i18n.t('dash.tabTemplates') }} ({{ d.templates.length }})
          </button>
          <button type="button" (click)="activeTab.set('quests')" [class.on]="activeTab() === 'quests'">
            {{ i18n.t('dash.tabQuests') }} ({{ d.quests.length }})
          </button>
          <button type="button" (click)="activeTab.set('history')" [class.on]="activeTab() === 'history'">
            {{ i18n.t('dash.tabHistory') }}
          </button>
        </div>

        <!-- Sub-tab 1: Șabloane -->
        @if (activeTab() === 'templates') {
          <section class="space-y-4 animate-[rise_0.25s_ease_both]">
            <div class="flex items-center justify-between px-1">
              <h2 class="eyebrow text-iron-300">{{ i18n.t('dash.templates') }}</h2>
              <button
                type="button"
                (click)="openTemplateModal()"
                class="font-display font-bold uppercase text-xs tracking-wider text-volt hover:text-volt-300">
                {{ i18n.t('dash.newTemplate') }}
              </button>
            </div>

            @if (d.templates.length === 0) {
              <div class="card p-8 text-center text-xs text-iron-400">
                {{ i18n.t('dash.noTemplates') }}
              </div>
            } @else {
              <div class="space-y-4">
                @for (tpl of d.templates; track tpl.id) {
                  <div class="card p-5 hover:border-volt/40 transition space-y-4">
                    <div class="flex items-start justify-between gap-3">
                      <div class="min-w-0">
                        <h3 class="display text-2xl text-white truncate">{{ tpl.name }}</h3>
                        <p class="text-xs text-iron-400 mt-1 leading-relaxed line-clamp-2">{{ tpl.description }}</p>
                      </div>
                      <div class="flex items-center gap-1.5 shrink-0">
                        <span class="chip chip-iron">{{ i18n.t('dash.exCount', { count: tpl.exercises.length }) }}</span>
                        <button
                          type="button"
                          (click)="deleteTemplate(tpl)"
                          class="w-7 h-7 rounded-lg bg-iron-950 border border-iron-800 hover:border-blood/60 hover:text-blood text-iron-500 text-xs flex items-center justify-center transition">
                          ✕
                        </button>
                      </div>
                    </div>

                    <div class="flex flex-wrap gap-2">
                      @for (ex of tpl.exercises; track ex.id) {
                        <span class="px-2.5 py-1 rounded-xl bg-iron-950/80 border border-iron-800/80 text-xs text-iron-300">
                          {{ ex.exerciseName.split('(')[0].trim() }}
                          <span class="text-volt font-semibold ml-1">{{ ex.targetSets }}×{{ ex.targetReps }}</span>
                        </span>
                      }
                    </div>

                    <button
                      type="button"
                      (click)="startTemplate(tpl.id)"
                      class="btn btn-volt btn-shine w-full py-3.5 text-sm tracking-wider">
                      {{ i18n.t('dash.startWorkout') }}
                    </button>
                  </div>
                }
              </div>
            }
          </section>
        }

        <!-- Sub-tab 2: Misiuni Personale -->
        @if (activeTab() === 'quests') {
          <section class="space-y-4 animate-[rise_0.25s_ease_both]">
            <div class="flex items-center justify-between px-1">
              <h2 class="eyebrow text-iron-300">{{ i18n.t('dash.quests') }}</h2>
              <button
                type="button"
                (click)="openQuestModal()"
                class="font-display font-bold uppercase text-xs tracking-wider text-ice hover:text-white">
                {{ i18n.t('dash.newQuest') }}
              </button>
            </div>

            @if (d.quests.length === 0) {
              <div class="card p-8 text-center text-xs text-iron-400">
                {{ i18n.t('dash.noQuests') }}
              </div>
            } @else {
              <div class="space-y-3.5">
                @for (q of d.quests; track q.id) {
                  <div class="card p-5 space-y-3.5 transition" [class]="q.isCompleted ? '!border-volt/50' : ''">
                    <div class="flex items-start justify-between gap-3">
                      <div class="min-w-0">
                        <div class="flex items-center gap-2 flex-wrap">
                          <span class="text-base font-bold text-white">{{ q.title }}</span>
                          @if (q.muscleGroupName) {
                            <span class="chip chip-ice">{{ i18n.muscleName(q.muscleGroupName) }}</span>
                          }
                        </div>
                        <p class="text-xs text-iron-400 mt-1 leading-relaxed">{{ q.description }}</p>
                      </div>
                      <span class="chip shrink-0" [class]="q.isCompleted ? 'chip-volt' : 'chip-gold'">
                        {{ q.isCompleted ? i18n.t('dash.completed') : '+' + q.xpReward + ' XP' }}
                      </span>
                    </div>

                    <div>
                      <div class="flex justify-between text-xs text-iron-400 mb-2">
                        <span>{{ i18n.t('dash.progress') }}: <strong class="text-iron-200">{{ q.currentProgress }}</strong> / {{ q.targetValue }}</span>
                        <span class="num text-base text-volt">{{ q.progressPercent }}%</span>
                      </div>
                      <div class="bar">
                        <span [style.width.%]="q.progressPercent"></span>
                      </div>
                    </div>
                  </div>
                }
              </div>
            }
          </section>
        }

        <!-- Sub-tab 3: Istoric & Statistici 30 zile -->
        @if (activeTab() === 'history') {
          <section class="space-y-5 animate-[rise_0.25s_ease_both]">
            <div class="grid grid-cols-3 gap-3">
              <div class="card p-4 text-center">
                <div class="num text-3xl" [class]="d.symmetryScore >= 85 ? 'text-volt' : 'text-gold'">
                  {{ d.symmetryScore }}%
                </div>
                <div class="eyebrow text-[9px] mt-1.5">{{ i18n.t('dash.symmetry') }}</div>
              </div>

              <div class="card p-4 text-center">
                <div class="num text-3xl text-ice">{{ d.averageTimerCompliance }}%</div>
                <div class="eyebrow text-[9px] mt-1.5">{{ i18n.t('dash.timer') }}</div>
              </div>

              <div class="card p-4 text-center">
                @if (d.currentWeeklyRank) {
                  <div class="num text-3xl text-gold">#{{ d.currentWeeklyRank }}</div>
                  <div class="eyebrow text-[9px] mt-1.5">
                    {{ d.pointsToNextRank ? '-' + d.pointsToNextRank + ' XP' : i18n.t('dash.leader1') }}
                  </div>
                } @else {
                  <div class="num text-3xl text-white">{{ d.sessionsLast30Days }}</div>
                  <div class="eyebrow text-[9px] mt-1.5">{{ i18n.t('dash.sessions30d') }}</div>
                }
              </div>
            </div>

            <div class="space-y-3">
              <h2 class="eyebrow text-iron-300 px-1">{{ i18n.t('dash.recentHistory') }}</h2>
              @if (d.recentSessions.length === 0) {
                <div class="card p-8 text-center text-xs text-iron-400">
                  {{ i18n.t('dash.noHistory') }}
                </div>
              } @else {
                @for (s of d.recentSessions; track s.id) {
                  <div class="card p-4 flex items-center justify-between gap-3">
                    <div class="min-w-0">
                      <div class="text-sm font-bold text-white truncate">{{ s.name }}</div>
                      <div class="text-xs text-iron-400 mt-1">
                        {{ s.completedAtUtc | date: 'dd MMM, HH:mm' : undefined : i18n.dateLocale() }} · ⏱ {{ s.timerCompliance }}% · {{ s.setsCount }} {{ i18n.t('dash.sets') }}
                      </div>
                    </div>
                    <div class="text-right shrink-0">
                      <div class="num text-xl text-volt">+{{ s.xpEarned }} XP</div>
                      @if (s.prCount > 0) {
                        <div class="text-[11px] font-bold text-ember-300 mt-0.5">⚡ {{ s.prCount }} {{ i18n.t('dash.prOverload') }}</div>
                      }
                    </div>
                  </div>
                }
              }
            </div>
          </section>
        }
      } @else {
        <section class="card p-6 text-center space-y-3">
          <div class="text-2xl">📡</div>
          <p class="text-xs text-iron-300">{{ loadError() || i18n.t('common.loadError') }}</p>
          <button type="button" (click)="loadDashboard()" class="btn btn-volt px-4 py-2 text-xs">
            {{ i18n.t('common.retry') }}
          </button>
        </section>
      }
    </div>

    <!-- Modal New Personal Quest -->
    @if (showQuestModal()) {
      <div class="backdrop">
        <div class="sheet space-y-4">
          <div class="flex items-center justify-between">
            <div>
              <span class="eyebrow text-volt">{{ i18n.t('dash.questModalTag') }}</span>
              <h3 class="display text-2xl text-white mt-0.5">{{ i18n.t('dash.questModalTitle') }}</h3>
            </div>
            <button type="button" (click)="showQuestModal.set(false)" class="btn btn-ghost w-8 h-8 text-base">&times;</button>
          </div>

          @if (questError()) {
            <div class="p-2.5 rounded-xl bg-blood/15 border border-blood/50 text-rose-200 text-xs">
              {{ questError() }}
            </div>
          }

          <div class="space-y-3">
            <div>
              <label class="field-label">{{ i18n.t('dash.questTitle') }}</label>
              <input [(ngModel)]="questTitle" [placeholder]="i18n.t('dash.questTitlePh')" class="field" />
            </div>
            <div>
              <label class="field-label">{{ i18n.t('dash.desc') }}</label>
              <input [(ngModel)]="questDesc" [placeholder]="i18n.t('dash.questDescPh')" class="field" />
            </div>
            <div class="grid grid-cols-2 gap-2.5">
              <div>
                <label class="field-label">{{ i18n.t('dash.questType') }}</label>
                <select [(ngModel)]="questType" (ngModelChange)="onQuestTypeChange()" class="field">
                  <option value="Volume">{{ i18n.t('dash.typeVolume') }}</option>
                  <option value="Timer">{{ i18n.t('dash.typeTimer') }}</option>
                  <option value="Streak">{{ i18n.t('dash.typeStreak') }}</option>
                </select>
              </div>
              <div>
                <label class="field-label">{{ i18n.t('dash.target') }}</label>
                <input type="number" min="1" [(ngModel)]="questTarget" class="field" />
              </div>
            </div>
            @if (questType === 'Volume') {
              <div>
                <label class="field-label">{{ i18n.t('dash.targetMuscle') }}</label>
                <select [(ngModel)]="questMuscleGroupId" class="field">
                  <option [ngValue]="null">{{ i18n.t('dash.allMuscles') }}</option>
                  @for (mg of muscleGroups(); track mg.id) {
                    <option [ngValue]="mg.id">{{ i18n.muscleName(mg.name) }}</option>
                  }
                </select>
              </div>
            }
          </div>

          <button
            type="button"
            (click)="saveQuest()"
            [disabled]="savingQuest() || !questTitle.trim() || !(questTarget > 0)"
            class="btn btn-volt w-full py-3 text-sm">
            {{ i18n.t('dash.saveQuest') }}
          </button>
        </div>
      </div>
    }

    <!-- Modal New Template -->
    @if (showTemplateModal()) {
      <div class="backdrop">
        <div class="sheet space-y-4">
          <div class="flex items-center justify-between">
            <div>
              <span class="eyebrow text-volt">{{ i18n.t('dash.tplModalTag') }}</span>
              <h3 class="display text-2xl text-white mt-0.5">{{ i18n.t('dash.tplModalTitle') }}</h3>
            </div>
            <button type="button" (click)="showTemplateModal.set(false)" class="btn btn-ghost w-8 h-8 text-base">&times;</button>
          </div>

          @if (tplError()) {
            <div class="p-2.5 rounded-xl bg-blood/15 border border-blood/50 text-rose-200 text-xs">
              {{ tplError() }}
            </div>
          }

          <div class="space-y-3">
            <div>
              <label class="field-label">{{ i18n.t('dash.tplName') }}</label>
              <input [(ngModel)]="tplName" [placeholder]="i18n.t('dash.tplNamePh')" class="field" />
            </div>
            <div>
              <label class="field-label">{{ i18n.t('dash.desc') }}</label>
              <input [(ngModel)]="tplDesc" [placeholder]="i18n.t('dash.tplDescPh')" class="field" />
            </div>

            <div>
              <label class="field-label">{{ i18n.t('dash.selectExercises', { count: selectedExIds().size }) }}</label>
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
            [disabled]="savingTemplate() || !tplName.trim() || selectedExIds().size === 0"
            class="btn btn-volt w-full py-3 text-sm">
            {{ i18n.t('dash.saveTemplate') }}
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
  readonly i18n = inject(I18nService);

  readonly activeTab = signal<'templates' | 'quests' | 'history'>('templates');
  readonly loading = signal(true);
  readonly loadError = signal('');
  readonly offlineNotice = signal('');
  readonly data = signal<DashboardDto | null>(null);
  readonly hasActiveDraft = signal(false);
  readonly syncing = signal(false);
  readonly syncError = signal('');

  readonly showQuestModal = signal(false);
  readonly savingQuest = signal(false);
  readonly questError = signal('');
  readonly muscleGroups = signal<MuscleGroupDto[]>([]);
  questTitle = '';
  questDesc = '';
  questType: QuestType = 'Volume';
  questMuscleGroupId: number | null = 3;
  questTarget = 2500;

  readonly showTemplateModal = signal(false);
  readonly savingTemplate = signal(false);
  readonly tplError = signal('');
  readonly catalogExercises = signal<ExerciseDto[]>([]);
  readonly selectedExIds = signal<Set<string>>(new Set());
  tplName = '';
  tplDesc = '';

  ngOnInit(): void {
    const uid = this.auth.currentUser()?.id;
    if (uid) {
      this.offlineStore.setCurrentUser(uid);
      this.hasActiveDraft.set(!!this.offlineStore.loadDraft(uid));
    }
    if (typeof history !== 'undefined' && history.state?.offlineSaved) {
      this.offlineNotice.set(this.i18n.t('wk.offlineSavedMsg'));
    }
    this.loadDashboard();
  }

  loadDashboard(silent = false): void {
    if (!silent) this.loading.set(true);
    this.loadError.set('');
    this.api.getDashboard().subscribe({
      next: (res) => {
        this.data.set(res);
        this.auth.updateLocalUser(res.user);
        this.loading.set(false);
      },
      error: (err) => {
        this.loading.set(false);
        this.loadError.set(err?.error?.detail ?? this.i18n.t('common.loadError'));
      },
    });
  }

  startTemplate(templateId: string): void {
    this.router.navigate(['/workout', templateId]);
  }

  deleteTemplate(tpl: WorkoutTemplateDto): void {
    if (typeof window !== 'undefined' && !window.confirm(this.i18n.t('dash.deleteTemplateConfirm', { name: tpl.name }))) {
      return;
    }
    this.api.deleteTemplate(tpl.id).subscribe({
      next: () => this.loadDashboard(true),
      error: (err) => this.loadError.set(err?.error?.detail ?? this.i18n.t('common.saveError')),
    });
  }

  syncPending(): void {
    const uid = this.auth.currentUser()?.id;
    if (!uid) return;
    const pending = this.offlineStore.getPendingSubmissions(uid);
    if (pending.length === 0) return;
    this.syncing.set(true);
    this.syncError.set('');
    this.api.completeWorkout(pending[0]).subscribe({
      next: () => {
        this.offlineStore.shiftPendingSubmission(uid);
        this.syncing.set(false);
        if (this.offlineStore.pendingCount() > 0) {
          this.syncPending();
        } else {
          this.loadDashboard(true);
        }
      },
      error: (err) => {
        this.syncing.set(false);
        this.syncError.set(err?.error?.detail ?? this.i18n.t('dash.syncErr'));
      },
    });
  }

  discardFirstPending(): void {
    const uid = this.auth.currentUser()?.id;
    if (!uid) return;
    this.offlineStore.shiftPendingSubmission(uid);
    this.syncError.set('');
  }

  openQuestModal(): void {
    if (this.muscleGroups().length === 0) {
      this.api.getMuscleGroups().subscribe({
        next: (mgs) => this.muscleGroups.set(mgs),
        error: () => {},
      });
    }
    this.questTitle = '';
    this.questDesc = '';
    this.questType = 'Volume';
    this.questMuscleGroupId = 3;
    this.questTarget = 2500;
    this.questError.set('');
    this.showQuestModal.set(true);
  }

  onQuestTypeChange(): void {
    if (this.questType === 'Timer') this.questTarget = 85;
    else if (this.questType === 'Streak') this.questTarget = 4;
    else this.questTarget = 2500;
  }

  saveQuest(): void {
    if (this.savingQuest() || !this.questTitle.trim()) return;
    const numericTarget = Number(this.questTarget);
    if (!Number.isFinite(numericTarget) || numericTarget <= 0) {
      this.questError.set(this.i18n.t('common.saveError'));
      return;
    }

    this.savingQuest.set(true);
    this.questError.set('');
    this.api
      .createPersonalQuest({
        title: this.questTitle.trim(),
        description: this.questDesc.trim() || 'GymRPG Quest',
        type: this.questType,
        muscleGroupId: this.questType === 'Volume' ? this.questMuscleGroupId : null,
        targetValue: numericTarget,
        xpReward: 250,
      })
      .subscribe({
        next: () => {
          this.savingQuest.set(false);
          this.showQuestModal.set(false);
          this.activeTab.set('quests');
          this.loadDashboard(true);
        },
        error: (err) => {
          this.savingQuest.set(false);
          this.questError.set(err?.error?.detail ?? this.i18n.t('common.saveError'));
        },
      });
  }

  openTemplateModal(): void {
    if (this.catalogExercises().length === 0) {
      this.api.getExercises().subscribe({
        next: (exs) => this.catalogExercises.set(exs),
        error: () => {},
      });
    }
    this.tplName = '';
    this.tplDesc = '';
    this.tplError.set('');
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
    if (this.savingTemplate() || !this.tplName.trim() || this.selectedExIds().size === 0) return;

    const exMap = new Map<string, ExerciseDto>(this.catalogExercises().map((e) => [e.id, e] as const));
    const exercises = Array.from(this.selectedExIds()).map((id) => ({
      exerciseId: id,
      targetSets: 3,
      targetReps: 10,
      restSec: exMap.get(id)?.defaultRestSec ?? 75,
    }));

    this.savingTemplate.set(true);
    this.tplError.set('');
    this.api
      .createTemplate({
        name: this.tplName.trim(),
        description: this.tplDesc.trim() || 'Custom template',
        exercises,
      })
      .subscribe({
        next: () => {
          this.savingTemplate.set(false);
          this.showTemplateModal.set(false);
          this.activeTab.set('templates');
          this.loadDashboard(true);
        },
        error: (err) => {
          this.savingTemplate.set(false);
          this.tplError.set(err?.error?.detail ?? this.i18n.t('common.saveError'));
        },
      });
  }
}
