import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { I18nService } from '../../core/services/i18n.service';
import { OfflineWorkoutStore } from '../../core/services/offline-workout.store';
import { QuestNotificationService } from '../../core/services/quest-notification.service';
import { UserSettingsService } from '../../core/services/user-settings.service';
import { PaginationComponent } from '../../shared/components/pagination.component';
import { WorkoutSummaryModalComponent } from '../workout/workout-summary-modal.component';
import {
  DashboardDto,
  ExerciseDto,
  MuscleGroupDto,
  PersonalQuestDto,
  QuestType,
  TemplateExerciseDto,
  WorkoutSessionHistoryDto,
  WorkoutSummaryDto,
  WorkoutTemplateDto,
} from '../../core/models/gymrpg.models';

interface TemplateDraftSet {
  weightKg: number;
  reps: number;
}

interface TemplateDraftExercise {
  exerciseId: string;
  name: string;
  isTimed: boolean;
  restSec: number;
  sets: TemplateDraftSet[];
}

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, PaginationComponent, WorkoutSummaryModalComponent],
  template: `
    <div class="space-y-6 pb-4 animate-[rise_0.4s_ease_both]">
      @if (actionError()) {
        <div class="p-4 rounded-2xl bg-blood/15 border border-blood/50 text-rose-200 text-xs flex items-center justify-between gap-3 font-medium">
          <span>🚫 {{ actionError() }}</span>
          <button type="button" (click)="actionError.set('')" class="text-rose-200 font-bold text-base">&times;</button>
        </div>
      }

      @if (questToast()) {
        <div class="p-4 rounded-2xl bg-volt/15 border border-volt/50 text-volt-300 text-xs flex items-center justify-between gap-3 font-semibold animate-[pop_0.35s_ease_both]">
          <span>{{ questToast() }}</span>
          <button type="button" (click)="questToast.set('')" class="text-volt font-bold text-base">&times;</button>
        </div>
      }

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

          <div class="mt-4 pt-3.5 border-t border-iron-800/70 space-y-1.5">
            <div class="flex items-center justify-between text-[11px] text-iron-400">
              <span>{{ i18n.t('dash.avgLevel') }} <strong class="text-volt">L{{ d.averageLevel }}</strong> → <strong class="text-iron-200">L{{ d.averageLevel + 1 }}</strong></span>
              <span class="num text-sm text-volt">{{ rpgLevelProgressPercent() }}%</span>
            </div>
            <div class="bar">
              <span [style.width.%]="rpgLevelProgressPercent()"></span>
            </div>
          </div>
        </section>

        @if (unclaimedQuestsCount() > 0 && activeTab() !== 'quests') {
          <section class="p-4 rounded-2xl bg-gradient-to-r from-gold/18 via-ember/10 to-iron-900 border border-gold/55 flex items-center justify-between gap-3 shadow-[0_0_24px_rgba(255,200,61,0.16)] animate-[rise_0.3s_ease_both]">
            <div class="min-w-0">
              <div class="font-display font-extrabold uppercase text-sm text-gold tracking-wide">
                🏆 {{ i18n.t('dash.unclaimedBanner', { count: unclaimedQuestsCount() }) }}
              </div>
            </div>
            <button
              type="button"
              (click)="activeTab.set('quests')"
              class="btn btn-gold px-3.5 py-2 text-xs shrink-0">
              {{ i18n.t('dash.unclaimedCta') }}
            </button>
          </section>
        }

        <!-- Sub-tabs Navigation -->
        <div class="segment grid-cols-3">
          <button type="button" (click)="activeTab.set('templates')" [class.on]="activeTab() === 'templates'">
            {{ i18n.t('dash.tabTemplates') }} ({{ d.templates.length }})
          </button>
          <button type="button" (click)="activeTab.set('quests')" [class.on]="activeTab() === 'quests'" class="relative inline-flex items-center justify-center gap-1.5">
            <span>{{ i18n.t('dash.tabQuests') }} ({{ d.quests.length }})</span>
            @if (unclaimedQuestsCount() > 0) {
              <span class="min-w-[18px] h-[18px] px-1 rounded-full bg-gold text-iron-950 font-display font-extrabold text-[10px] leading-none inline-flex items-center justify-center animate-pulse">
                {{ unclaimedQuestsCount() }}
              </span>
            }
          </button>
          <button type="button" (click)="openHistoryTab()" [class.on]="activeTab() === 'history'">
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

            @if (d.templates.length > 3) {
              <input
                [ngModel]="templateSearch()"
                (ngModelChange)="onTemplateSearchChange($event)"
                [placeholder]="i18n.t('dash.searchTemplatesPh')"
                class="field !py-2 text-xs" />
            }

            @if (d.templates.length === 0) {
              <div class="card p-8 text-center text-xs text-iron-400">
                {{ i18n.t('dash.noTemplates') }}
              </div>
            } @else if (filteredTemplates().length === 0) {
              <div class="card p-7 text-center text-xs text-iron-400">
                {{ i18n.t('dash.noFilterMatches') }}
              </div>
            } @else {
              <div class="space-y-4">
                @for (tpl of pagedTemplates(); track tpl.id) {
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
                          (click)="openEditTemplateModal(tpl)"
                          [title]="i18n.t('dash.editTemplate')"
                          class="px-2.5 py-1 rounded-lg bg-iron-950 border border-iron-800 hover:border-volt/60 hover:text-volt text-iron-300 font-display font-bold uppercase text-[10px] tracking-wider transition">
                          ✎ {{ i18n.t('dash.editTemplate') }}
                        </button>
                        <button
                          type="button"
                          [disabled]="deletingTemplateId() === tpl.id"
                          (click)="deleteTemplate(tpl)"
                          [title]="i18n.t('dash.deleteTemplate')"
                          class="w-7 h-7 rounded-lg bg-iron-950 border border-iron-800 hover:border-blood/60 hover:text-blood text-iron-500 text-xs flex items-center justify-center transition">
                          ✕
                        </button>
                      </div>
                    </div>

                    <div class="flex flex-wrap gap-2">
                      @for (ex of tpl.exercises; track ex.id) {
                        <span class="px-2.5 py-1 rounded-xl bg-iron-950/80 border border-iron-800/80 text-xs text-iron-300">
                          {{ ex.exerciseName.split('(')[0].trim() }}
                          <span class="text-volt font-semibold ml-1">{{ formatTemplateExerciseSummary(ex) }}</span>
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

              <app-pagination
                [totalItems]="filteredTemplates().length"
                [pageSize]="settings.pageSize()"
                [currentPage]="clampedTemplatePage()"
                (pageChange)="templatePage.set($event)">
              </app-pagination>
            }
          </section>
        }

        <!-- Sub-tab 2: Misiuni (Săptămânale Aplicație + Personale) -->
        @if (activeTab() === 'quests') {
          <section class="space-y-6 animate-[rise_0.25s_ease_both]">
            <!-- Weekly App Quests -->
            @if (weeklyQuests().length > 0) {
              <div class="space-y-3.5">
                <div class="flex items-center justify-between px-1 gap-2">
                  <h2 class="eyebrow text-ice">{{ i18n.t('dash.weeklyQuestsTitle') }}</h2>
                  @if (weeklyQuests()[0].expiresAtUtc; as exp) {
                    <span class="chip chip-ice">⏱ {{ formatExpiry(exp) }}</span>
                  }
                </div>

                @for (q of weeklyQuests(); track q.id) {
                  <div
                    class="card p-5 space-y-3.5 transition"
                    [class]="q.isCompleted && !q.isRewardClaimed
                      ? '!border-gold/70 shadow-[0_0_26px_-8px_rgba(255,200,61,0.35)]'
                      : q.isCompleted
                        ? '!border-volt/45'
                        : '!border-ice/30'">
                    <div class="flex items-start justify-between gap-3">
                      <div class="min-w-0">
                        <div class="flex items-center gap-1.5 flex-wrap">
                          <span class="chip chip-ice">{{ i18n.t('dash.weeklyBadge') }}</span>
                          @if (q.muscleGroupName) {
                            <span class="chip chip-iron">{{ i18n.muscleName(q.muscleGroupName) }}</span>
                          }
                        </div>
                        <div class="text-base font-bold text-white mt-2">{{ q.title }}</div>
                        <p class="text-xs text-iron-400 mt-1 leading-relaxed">{{ q.description }}</p>
                      </div>
                      <div class="shrink-0">
                        @if (q.isCompleted && !q.isRewardClaimed) {
                          <span class="chip chip-gold">{{ i18n.t('dash.readyToClaim') }}</span>
                        } @else if (q.isCompleted && q.isRewardClaimed) {
                          <span class="chip chip-volt">{{ i18n.t('dash.claimed', { xp: q.xpReward }) }}</span>
                        } @else {
                          <span class="chip chip-gold">+{{ q.xpReward }} XP</span>
                        }
                      </div>
                    </div>

                    <div>
                      <div class="flex justify-between text-xs text-iron-400 mb-2">
                        <span>{{ i18n.t('dash.progress') }}: <strong class="text-iron-200">{{ q.currentProgress }}</strong> / {{ q.targetValue }}</span>
                        <span class="num text-base" [class]="q.isCompleted && !q.isRewardClaimed ? 'text-gold' : 'text-ice'">
                          {{ q.progressPercent }}%
                        </span>
                      </div>
                      <div class="bar">
                        <span [style.width.%]="q.progressPercent"></span>
                      </div>
                    </div>

                    @if (q.isCompleted && !q.isRewardClaimed) {
                      <button
                        type="button"
                        [disabled]="claimingQuestId() === q.id"
                        (click)="claimQuestReward(q)"
                        class="btn btn-gold btn-shine w-full py-3 text-sm tracking-wider">
                        {{ claimingQuestId() === q.id ? i18n.t('dash.claiming') : i18n.t('dash.claimXpBtn', { xp: q.xpReward }) }}
                      </button>
                    }
                  </div>
                }
              </div>
            }

            <!-- Personal & Coach Quests -->
            <div class="space-y-3.5">
              <div class="flex items-center justify-between px-1">
                <h2 class="eyebrow text-iron-300">{{ i18n.t('dash.personalQuestsTitle') }}</h2>
                <button
                  type="button"
                  (click)="openQuestModal()"
                  class="font-display font-bold uppercase text-xs tracking-wider text-volt hover:text-volt-300">
                  {{ i18n.t('dash.newQuest') }}
                </button>
              </div>

              @if (personalQuests().length > 0) {
                <div class="segment grid-cols-3">
                  <button type="button" (click)="setQuestFilter('all')" [class.on]="questFilter() === 'all'">
                    {{ i18n.t('dash.filterAll') }} ({{ personalQuests().length }})
                  </button>
                  <button type="button" (click)="setQuestFilter('active')" [class.on]="questFilter() === 'active'">
                    {{ i18n.t('dash.filterActive') }}
                  </button>
                  <button type="button" (click)="setQuestFilter('done')" [class.on]="questFilter() === 'done'">
                    {{ i18n.t('dash.filterDone') }}
                  </button>
                </div>
              }

              @if (personalQuests().length === 0) {
                <div class="card p-7 text-center text-xs text-iron-400">
                  {{ i18n.t('dash.noPersonalQuests') }}
                </div>
              } @else if (filteredPersonalQuests().length === 0) {
                <div class="card p-7 text-center text-xs text-iron-400">
                  {{ i18n.t('dash.noFilterMatches') }}
                </div>
              } @else {
                @for (q of pagedPersonalQuests(); track q.id) {
                  <div
                    class="card p-5 space-y-3.5 transition"
                    [class]="q.isCompleted && !q.isRewardClaimed
                      ? '!border-gold/70 shadow-[0_0_26px_-8px_rgba(255,200,61,0.35)]'
                      : q.isCompleted
                        ? '!border-volt/45'
                        : ''">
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
                      <div class="flex items-center gap-1.5 shrink-0">
                        @if (q.isCompleted && !q.isRewardClaimed) {
                          <span class="chip chip-gold">{{ i18n.t('dash.readyToClaim') }}</span>
                        } @else if (q.isCompleted && q.isRewardClaimed) {
                          <span class="chip chip-volt">{{ i18n.t('dash.claimed', { xp: q.xpReward }) }}</span>
                        } @else {
                          <span class="chip chip-gold">+{{ q.xpReward }} XP</span>
                        }
                        <button
                          type="button"
                          (click)="promptDeleteQuest(q)"
                          [title]="i18n.t('dash.deleteQuest')"
                          class="w-7 h-7 rounded-lg bg-iron-950 border border-iron-800 hover:border-blood/60 hover:text-blood text-iron-500 text-xs flex items-center justify-center transition">
                          ✕
                        </button>
                      </div>
                    </div>

                    <div>
                      <div class="flex justify-between text-xs text-iron-400 mb-2">
                        <span>{{ i18n.t('dash.progress') }}: <strong class="text-iron-200">{{ q.currentProgress }}</strong> / {{ q.targetValue }}</span>
                        <span class="num text-base" [class]="q.isCompleted && !q.isRewardClaimed ? 'text-gold' : 'text-volt'">
                          {{ q.progressPercent }}%
                        </span>
                      </div>
                      <div class="bar">
                        <span [style.width.%]="q.progressPercent"></span>
                      </div>
                    </div>

                    @if (q.isCompleted && !q.isRewardClaimed) {
                      <button
                        type="button"
                        [disabled]="claimingQuestId() === q.id"
                        (click)="claimQuestReward(q)"
                        class="btn btn-gold btn-shine w-full py-3 text-sm tracking-wider">
                        {{ claimingQuestId() === q.id ? i18n.t('dash.claiming') : i18n.t('dash.claimXpBtn', { xp: q.xpReward }) }}
                      </button>
                    }
                  </div>
                }

                <app-pagination
                  [totalItems]="filteredPersonalQuests().length"
                  [pageSize]="settings.pageSize()"
                  [currentPage]="clampedQuestPage()"
                  (pageChange)="questPage.set($event)">
                </app-pagination>
              }
            </div>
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
              <div class="flex items-center justify-between px-1">
                <h2 class="eyebrow text-iron-300">{{ i18n.t('dash.recentHistory') }} ({{ allHistorySessions().length }})</h2>
              </div>

              @if (allHistorySessions().length > 3) {
                <input
                  [ngModel]="historySearch()"
                  (ngModelChange)="onHistorySearchChange($event)"
                  [placeholder]="i18n.t('dash.searchHistoryPh')"
                  class="field !py-2 text-xs" />
              }

              @if (loadingHistory() && fullHistory().length === 0) {
                <div class="space-y-2.5">
                  <div class="h-18 skeleton"></div>
                  <div class="h-18 skeleton"></div>
                </div>
              } @else if (allHistorySessions().length === 0) {
                <div class="card p-8 text-center text-xs text-iron-400">
                  {{ i18n.t('dash.noHistory') }}
                </div>
              } @else if (filteredHistory().length === 0) {
                <div class="card p-7 text-center text-xs text-iron-400">
                  {{ i18n.t('dash.noFilterMatches') }}
                </div>
              } @else {
                @for (s of pagedHistory(); track s.id) {
                  <div class="card p-4 flex items-center justify-between gap-3">
                    <div class="min-w-0">
                      <div class="text-sm font-bold text-white truncate">{{ s.name }}</div>
                      <div class="text-xs text-iron-400 mt-1">
                        {{ s.completedAtUtc | date: 'dd MMM, HH:mm' : undefined : i18n.dateLocale() }} · ⏱ {{ s.timerCompliance }}% · {{ s.setsCount }} {{ i18n.t('dash.sets') }}
                        @if ((s.totalVolumeKg ?? 0) > 0) {
                          · {{ s.totalVolumeKg | number: '1.0-0' }} kg
                        }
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

                <app-pagination
                  [totalItems]="filteredHistory().length"
                  [pageSize]="settings.pageSize()"
                  [currentPage]="clampedHistoryPage()"
                  (pageChange)="historyPage.set($event)">
                </app-pagination>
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

    <!-- Modal Create / Edit Template (Accordion + 2 Sub-tabs + Sticky Footer) -->
    @if (showTemplateModal()) {
      <div class="backdrop">
        <div class="sheet !max-w-lg !p-0 flex flex-col !max-h-[88dvh] !overflow-hidden">
          <!-- Fixed Header -->
          <div class="px-5 pt-5 pb-3.5 border-b border-iron-800/80 space-y-3 shrink-0">
            <div class="flex items-center justify-between gap-2">
              <div>
                <span class="eyebrow text-volt">{{ i18n.t('dash.tplModalTag') }}</span>
                <h3 class="display text-2xl text-white mt-0.5">
                  {{ editingTemplateId() ? i18n.t('dash.tplModalEditTitle') : i18n.t('dash.tplModalTitle') }}
                </h3>
              </div>
              <button type="button" (click)="closeTemplateModal()" class="btn btn-ghost w-8 h-8 text-base">&times;</button>
            </div>

            @if (tplError()) {
              <div class="p-2.5 rounded-xl bg-blood/15 border border-blood/50 text-rose-200 text-xs">
                {{ tplError() }}
              </div>
            }

            <div class="segment grid-cols-2">
              <button type="button" (click)="tplModalTab.set('plan')" [class.on]="tplModalTab() === 'plan'">
                {{ i18n.t('dash.tplTabPlan', { count: templateDraftExercises().length }) }}
              </button>
              <button type="button" (click)="tplModalTab.set('catalog')" [class.on]="tplModalTab() === 'catalog'">
                {{ i18n.t('dash.tplTabCatalog') }}
              </button>
            </div>
          </div>

          <!-- Scrollable Middle Body -->
          <div class="flex-1 overflow-y-auto px-5 py-4 space-y-4">
            @if (tplModalTab() === 'plan') {
              <div class="space-y-2.5">
                <div>
                  <label class="field-label">{{ i18n.t('dash.tplName') }}</label>
                  <input [(ngModel)]="tplName" [placeholder]="i18n.t('dash.tplNamePh')" class="field !py-2" />
                </div>
                <div>
                  <label class="field-label">{{ i18n.t('dash.desc') }}</label>
                  <input [(ngModel)]="tplDesc" [placeholder]="i18n.t('dash.tplDescPh')" class="field !py-2" />
                </div>
              </div>

              <!-- Accordion Exercises -->
              <div class="space-y-2.5">
                @if (templateDraftExercises().length === 0) {
                  <div class="card-inset p-6 text-center space-y-3">
                    <p class="text-xs text-iron-400">{{ i18n.t('dash.tplNoExercisesYet') }}</p>
                    <button
                      type="button"
                      (click)="tplModalTab.set('catalog')"
                      class="btn btn-ghost !border-volt/50 !text-volt px-4 py-2 text-xs">
                      {{ i18n.t('dash.tplPickFromCatalog') }}
                    </button>
                  </div>
                } @else {
                  @for (ex of templateDraftExercises(); track ex.exerciseId; let ei = $index) {
                    <div
                      class="card-inset overflow-hidden transition"
                      [class]="expandedDraftExId() === ex.exerciseId ? '!border-volt/50' : ''">
                      <!-- Compact Accordion Header -->
                      <button
                        type="button"
                        (click)="toggleExpandedDraftExercise(ex.exerciseId)"
                        class="w-full p-3.5 text-left flex items-center justify-between gap-2.5 hover:bg-iron-900/50 transition">
                        <div class="min-w-0">
                          <div class="text-xs font-bold text-white truncate">
                            <span class="text-volt mr-1.5">#{{ ei + 1 }}</span>{{ ex.name }}
                          </div>
                          <div class="text-[11px] text-iron-400 mt-0.5 flex items-center gap-1.5 flex-wrap">
                            <span class="text-volt font-semibold">{{ formatDraftExerciseSummary(ex) }}</span>
                            <span>·</span>
                            <span class="text-ice">{{ ex.restSec }}s</span>
                          </div>
                        </div>
                        <span class="text-iron-400 text-xs shrink-0 px-1">
                          {{ expandedDraftExId() === ex.exerciseId ? '▾' : '▸' }}
                        </span>
                      </button>

                      <!-- Expanded Per-Set Editor -->
                      @if (expandedDraftExId() === ex.exerciseId) {
                        <div class="px-3.5 pb-3.5 pt-2.5 border-t border-iron-800/80 space-y-3 bg-iron-950/50">
                          <!-- Exercise Controls Toolbar -->
                          <div class="flex items-center justify-between gap-2 flex-wrap">
                            <div class="flex items-center gap-1.5">
                              <label class="text-[10px] text-iron-400 font-display uppercase tracking-wider">
                                {{ i18n.t('dash.tplRestSec') }}
                              </label>
                              <input
                                type="number"
                                min="15"
                                max="300"
                                step="15"
                                [(ngModel)]="ex.restSec"
                                class="w-14 px-1.5 py-1 rounded-lg bg-iron-950 border border-iron-700 text-center num text-sm text-ice focus:border-volt focus:outline-none" />
                            </div>

                            <div class="flex items-center gap-1">
                              @if (ex.sets.length > 1) {
                                <button
                                  type="button"
                                  (click)="applyFirstSetToAll(ei)"
                                  class="px-2 py-1 rounded-lg bg-iron-900 border border-iron-700 hover:border-volt/60 hover:text-volt text-[10px] font-display font-bold uppercase tracking-wider text-iron-300 transition">
                                  {{ i18n.t('dash.tplApplyFirstToAll') }}
                                </button>
                              }
                              <button
                                type="button"
                                [disabled]="ei === 0"
                                (click)="moveDraftExercise(ei, -1)"
                                class="w-6 h-6 rounded-md bg-iron-900 border border-iron-800 text-iron-400 hover:text-white disabled:opacity-30 text-xs">
                                ↑
                              </button>
                              <button
                                type="button"
                                [disabled]="ei === templateDraftExercises().length - 1"
                                (click)="moveDraftExercise(ei, 1)"
                                class="w-6 h-6 rounded-md bg-iron-900 border border-iron-800 text-iron-400 hover:text-white disabled:opacity-30 text-xs">
                                ↓
                              </button>
                              <button
                                type="button"
                                (click)="removeDraftExercise(ex.exerciseId)"
                                class="w-6 h-6 rounded-md bg-iron-900 border border-iron-800 text-iron-400 hover:border-blood/60 hover:text-blood text-xs">
                                ✕
                              </button>
                            </div>
                          </div>

                          <!-- Per-Set Rows -->
                          <div class="space-y-1.5">
                            <div class="grid grid-cols-[2rem_1fr_1fr_1.75rem] gap-2 px-1 text-[10px] font-display font-bold uppercase tracking-wider text-iron-400">
                              <span>{{ i18n.t('dash.tplSetCol') }}</span>
                              <span class="text-center">{{ i18n.t('dash.tplWeightCol') }}</span>
                              <span class="text-center">{{ ex.isTimed ? i18n.t('dash.tplSecCol') : i18n.t('dash.tplRepsCol') }}</span>
                              <span></span>
                            </div>

                            @for (s of ex.sets; track $index; let si = $index) {
                              <div class="grid grid-cols-[2rem_1fr_1fr_1.75rem] gap-2 items-center">
                                <span class="num text-base text-iron-400 text-center">{{ si + 1 }}</span>
                                <input
                                  type="number"
                                  min="0"
                                  max="1000"
                                  [attr.step]="settings.weightStepKg()"
                                  [(ngModel)]="s.weightKg"
                                  class="field !py-1.5 !px-2 text-center num text-base" />
                                <input
                                  type="number"
                                  min="1"
                                  max="300"
                                  step="1"
                                  [(ngModel)]="s.reps"
                                  class="field !py-1.5 !px-2 text-center num text-base" />
                                <button
                                  type="button"
                                  [disabled]="ex.sets.length <= 1"
                                  (click)="removeDraftSet(ei, si)"
                                  class="w-7 h-7 rounded-lg bg-iron-950 border border-iron-800 text-iron-500 hover:text-blood hover:border-blood/50 disabled:opacity-30 text-xs flex items-center justify-center">
                                  ✕
                                </button>
                              </div>
                            }
                          </div>

                          <button
                            type="button"
                            [disabled]="ex.sets.length >= 10"
                            (click)="addDraftSet(ei)"
                            class="w-full py-1.5 rounded-xl border border-dashed border-iron-700 hover:border-volt/60 text-[11px] font-display font-bold uppercase tracking-wider text-iron-300 hover:text-volt disabled:opacity-35 transition">
                            {{ i18n.t('dash.tplAddSet') }}
                          </button>
                        </div>
                      }
                    </div>
                  }

                  <button
                    type="button"
                    (click)="tplModalTab.set('catalog')"
                    class="w-full py-2.5 rounded-xl border border-dashed border-iron-700 hover:border-volt/60 text-xs font-display font-bold uppercase tracking-wider text-iron-300 hover:text-volt transition">
                    {{ i18n.t('dash.tplAddAnotherEx') }}
                  </button>
                }
              </div>
            } @else {
              <!-- Catalog Tab -->
              <div class="space-y-3">
                <input
                  [ngModel]="catalogSearch()"
                  (ngModelChange)="catalogSearch.set($event)"
                  [placeholder]="i18n.t('dash.tplSearchExPh')"
                  class="field !py-2 text-xs" />
                <div class="space-y-1.5">
                  @for (ex of filteredCatalogExercises(); track ex.id) {
                    <button
                      type="button"
                      (click)="toggleDraftExercise(ex)"
                      class="w-full text-left p-3 rounded-xl border text-xs flex items-center justify-between gap-2 transition"
                      [class]="selectedDraftExIds().has(ex.id)
                        ? 'bg-volt/12 border-volt/60 text-white font-semibold'
                        : 'bg-iron-950 border-iron-800 text-iron-300 hover:border-iron-600'">
                      <div class="min-w-0">
                        <div class="truncate">{{ ex.name }}</div>
                        <div class="text-[10px] text-iron-400 mt-0.5">{{ ex.defaultRestSec }}s</div>
                      </div>
                      <span class="chip shrink-0" [class]="selectedDraftExIds().has(ex.id) ? 'chip-volt' : 'chip-iron'">
                        {{ selectedDraftExIds().has(ex.id) ? i18n.t('dash.tplAdded') : i18n.t('dash.tplAddExBtn') }}
                      </span>
                    </button>
                  }
                </div>
              </div>
            }
          </div>

          <!-- Fixed Bottom Footer -->
          <div class="px-5 py-3.5 border-t border-iron-800/80 bg-iron-900/95 shrink-0 flex items-center gap-2">
            @if (tplModalTab() === 'catalog' && templateDraftExercises().length > 0) {
              <button
                type="button"
                (click)="tplModalTab.set('plan')"
                class="btn btn-ghost px-3.5 py-3 text-xs shrink-0">
                ← {{ i18n.t('dash.tplTabPlan', { count: templateDraftExercises().length }) }}
              </button>
            }
            <button
              type="button"
              (click)="saveTemplate()"
              [disabled]="savingTemplate() || !tplName.trim() || templateDraftExercises().length === 0"
              class="btn btn-volt flex-1 py-3 text-sm">
              {{ editingTemplateId() ? i18n.t('dash.updateTemplate') : i18n.t('dash.saveTemplate') }}
            </button>
          </div>
        </div>
      </div>
    }

    <!-- Modal Confirm Delete Quest -->
    @if (questToDelete(); as delQ) {
      <div class="backdrop">
        <div
          class="sheet space-y-4"
          [class]="!delQ.isCompleted || !delQ.isRewardClaimed ? '!border-blood/60' : '!border-iron-700'">
          <div class="flex items-start justify-between gap-2">
            <div>
              <span
                class="eyebrow"
                [class]="!delQ.isCompleted || !delQ.isRewardClaimed ? 'text-blood' : 'text-iron-400'">
                {{ !delQ.isCompleted || !delQ.isRewardClaimed ? i18n.t('dash.deleteQuestWarnTag') : i18n.t('dash.deleteClaimedTag') }}
              </span>
              <h3 class="display text-2xl text-white mt-0.5">
                {{ !delQ.isCompleted || !delQ.isRewardClaimed ? i18n.t('dash.deleteQuestWarnTitle') : i18n.t('dash.deleteClaimedTitle') }}
              </h3>
            </div>
            <button type="button" (click)="questToDelete.set(null)" class="btn btn-ghost w-8 h-8 text-base">&times;</button>
          </div>

          <div
            class="p-3.5 rounded-xl border text-xs leading-relaxed"
            [class]="!delQ.isCompleted || !delQ.isRewardClaimed
              ? 'bg-blood/12 border-blood/45 text-rose-100'
              : 'bg-iron-950 border-iron-800 text-iron-300'">
            @if (!delQ.isCompleted) {
              {{ i18n.t('dash.deleteQuestWarnBody', { title: delQ.title, current: delQ.currentProgress, target: delQ.targetValue, xp: delQ.xpReward }) }}
            } @else if (!delQ.isRewardClaimed) {
              {{ i18n.t('dash.deleteUnclaimedWarnBody', { title: delQ.title, xp: delQ.xpReward }) }}
            } @else {
              {{ i18n.t('dash.deleteClaimedBody', { title: delQ.title }) }}
            }
          </div>

          <div class="grid grid-cols-2 gap-2.5 pt-1">
            <button
              type="button"
              (click)="questToDelete.set(null)"
              class="btn btn-ghost py-3 text-xs">
              {{ i18n.t('dash.cancelAction') }}
            </button>
            <button
              type="button"
              [disabled]="deletingQuest()"
              (click)="confirmDeleteQuest()"
              class="btn btn-danger py-3 text-xs">
              {{ i18n.t('dash.confirmDeleteQuest') }}
            </button>
          </div>
        </div>
      </div>
    }

    @if (syncedSummary(); as sum) {
      <app-workout-summary-modal [summary]="sum" (navigate)="onSyncedSummaryNavigate($event)"></app-workout-summary-modal>
    }
  `,
})
export class DashboardComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  readonly offlineStore = inject(OfflineWorkoutStore);
  readonly i18n = inject(I18nService);
  readonly settings = inject(UserSettingsService);
  private readonly questNotifications = inject(QuestNotificationService);

  readonly activeTab = signal<'templates' | 'quests' | 'history'>('templates');
  readonly loading = signal(true);
  readonly loadError = signal('');
  readonly actionError = signal('');
  readonly offlineNotice = signal('');
  readonly questToast = signal('');
  readonly syncedSummary = signal<WorkoutSummaryDto | null>(null);
  readonly data = signal<DashboardDto | null>(null);

  readonly rpgLevelProgressPercent = computed(() => {
    const d = this.data();
    if (!d) return 0;
    const avgXp = d.user.totalXp / 6;
    const lvl = Math.max(1, d.averageLevel);
    const curFloor = 500 * Math.pow(lvl - 1, 1.5);
    const nextFloor = 500 * Math.pow(lvl, 1.5);
    const span = Math.max(1, nextFloor - curFloor);
    return Math.min(100, Math.max(4, Math.round(((avgXp - curFloor) / span) * 100)));
  });
  readonly hasActiveDraft = signal(false);
  readonly syncing = signal(false);
  readonly syncError = signal('');

  // Search, Filters & Pagination state
  readonly templateSearch = signal('');
  readonly templatePage = signal(1);
  readonly questFilter = signal<'all' | 'active' | 'done'>('all');
  readonly questPage = signal(1);
  readonly fullHistory = signal<WorkoutSessionHistoryDto[]>([]);
  readonly historyLoaded = signal(false);
  readonly loadingHistory = signal(false);
  readonly historySearch = signal('');
  readonly historyPage = signal(1);

  readonly filteredTemplates = computed(() => {
    const q = this.templateSearch().trim().toLowerCase();
    const list = this.data()?.templates ?? [];
    if (!q) return list;
    return list.filter(
      (t) =>
        t.name.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q) ||
        t.exercises.some((e) => e.exerciseName.toLowerCase().includes(q))
    );
  });

  readonly clampedTemplatePage = computed(() => {
    const totalPages = Math.max(1, Math.ceil(this.filteredTemplates().length / this.settings.pageSize()));
    return Math.min(this.templatePage(), totalPages);
  });

  readonly pagedTemplates = computed(() => {
    const size = this.settings.pageSize();
    const start = (this.clampedTemplatePage() - 1) * size;
    return this.filteredTemplates().slice(start, start + size);
  });

  readonly claimingQuestId = signal<string | null>(null);
  readonly questToDelete = signal<PersonalQuestDto | null>(null);
  readonly deletingQuest = signal(false);

  readonly unclaimedQuestsCount = computed(
    () => (this.data()?.quests ?? []).filter((q) => q.isCompleted && !q.isRewardClaimed).length
  );

  readonly weeklyQuests = computed(() => this.sortQuestList((this.data()?.quests ?? []).filter((q) => q.isSystemWeekly)));
  readonly personalQuests = computed(() => this.sortQuestList((this.data()?.quests ?? []).filter((q) => !q.isSystemWeekly)));

  readonly filteredPersonalQuests = computed(() => {
    const mode = this.questFilter();
    const list = this.personalQuests();
    if (mode === 'active') return list.filter((q) => !q.isCompleted || !q.isRewardClaimed);
    if (mode === 'done') return list.filter((q) => q.isCompleted && q.isRewardClaimed);
    return list;
  });

  readonly clampedQuestPage = computed(() => {
    const totalPages = Math.max(1, Math.ceil(this.filteredPersonalQuests().length / this.settings.pageSize()));
    return Math.min(this.questPage(), totalPages);
  });

  readonly pagedPersonalQuests = computed(() => {
    const size = this.settings.pageSize();
    const start = (this.clampedQuestPage() - 1) * size;
    return this.filteredPersonalQuests().slice(start, start + size);
  });

  readonly allHistorySessions = computed(() =>
    this.historyLoaded() ? this.fullHistory() : (this.data()?.recentSessions ?? [])
  );

  readonly filteredHistory = computed(() => {
    const q = this.historySearch().trim().toLowerCase();
    const list = this.allHistorySessions();
    if (!q) return list;
    return list.filter((s) => s.name.toLowerCase().includes(q));
  });

  readonly clampedHistoryPage = computed(() => {
    const totalPages = Math.max(1, Math.ceil(this.filteredHistory().length / this.settings.pageSize()));
    return Math.min(this.historyPage(), totalPages);
  });

  readonly pagedHistory = computed(() => {
    const size = this.settings.pageSize();
    const start = (this.clampedHistoryPage() - 1) * size;
    return this.filteredHistory().slice(start, start + size);
  });

  private sortQuestList(list: PersonalQuestDto[]): PersonalQuestDto[] {
    return [...list].sort((a, b) => {
      const rank = (q: PersonalQuestDto) => (q.isCompleted && !q.isRewardClaimed ? 0 : !q.isCompleted ? 1 : 2);
      return rank(a) - rank(b);
    });
  }

  formatExpiry(expiresAtUtc?: string | null): string {
    if (!expiresAtUtc) return '';
    const diffMs = Math.max(0, new Date(expiresAtUtc).getTime() - Date.now());
    const hours = Math.max(1, Math.ceil(diffMs / (1000 * 60 * 60)));
    if (hours < 24) {
      return this.i18n.t('dash.weeklyExpiresHours', { hours });
    }
    const days = Math.ceil(hours / 24);
    return this.i18n.t('dash.weeklyExpiresDays', { days });
  }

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
  readonly tplModalTab = signal<'plan' | 'catalog'>('plan');
  readonly expandedDraftExId = signal<string | null>(null);
  readonly editingTemplateId = signal<string | null>(null);
  readonly deletingTemplateId = signal<string | null>(null);
  readonly savingTemplate = signal(false);
  readonly tplError = signal('');
  readonly catalogExercises = signal<ExerciseDto[]>([]);
  readonly catalogSearch = signal('');
  readonly templateDraftExercises = signal<TemplateDraftExercise[]>([]);
  tplName = '';
  tplDesc = '';

  readonly selectedDraftExIds = computed(() => new Set(this.templateDraftExercises().map((e) => e.exerciseId)));

  readonly filteredCatalogExercises = computed(() => {
    const q = this.catalogSearch().trim().toLowerCase();
    const list = this.catalogExercises();
    if (!q) return list;
    return list.filter((e) => e.name.toLowerCase().includes(q));
  });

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
        this.questNotifications.syncFromQuests(res.quests);
        this.loading.set(false);
        if (this.historyLoaded()) {
          this.loadFullHistory(true);
        }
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

  onTemplateSearchChange(val: string): void {
    this.templateSearch.set(val);
    this.templatePage.set(1);
  }

  setQuestFilter(mode: 'all' | 'active' | 'done'): void {
    this.questFilter.set(mode);
    this.questPage.set(1);
  }

  openHistoryTab(): void {
    this.activeTab.set('history');
    if (!this.historyLoaded()) {
      this.loadFullHistory(false);
    }
  }

  onHistorySearchChange(val: string): void {
    this.historySearch.set(val);
    this.historyPage.set(1);
  }

  private loadFullHistory(silent = false): void {
    if (!silent) this.loadingHistory.set(true);
    this.api.getWorkoutHistory(50).subscribe({
      next: (sessions) => {
        this.fullHistory.set(sessions);
        this.historyLoaded.set(true);
        this.loadingHistory.set(false);
      },
      error: () => {
        this.loadingHistory.set(false);
      },
    });
  }

  deleteTemplate(tpl: WorkoutTemplateDto): void {
    if (this.deletingTemplateId()) return;
    if (typeof window !== 'undefined' && !window.confirm(this.i18n.t('dash.deleteTemplateConfirm', { name: tpl.name }))) {
      return;
    }
    this.deletingTemplateId.set(tpl.id);
    this.api.deleteTemplate(tpl.id).subscribe({
      next: () => {
        this.deletingTemplateId.set(null);
        this.loadDashboard(true);
      },
      error: (err) => {
        this.deletingTemplateId.set(null);
        this.actionError.set(err?.error?.detail ?? this.i18n.t('common.saveError'));
      },
    });
  }

  formatTemplateExerciseSummary(ex: TemplateExerciseDto): string {
    const unit = ex.isTimed ? 's' : '';
    const planned = ex.plannedSets ?? [];
    if (planned.length === 0) {
      return `${ex.targetSets}×${ex.targetReps}${unit}`;
    }

    const repsVals = planned.map((s) => s.reps);
    const minReps = Math.min(...repsVals);
    const maxReps = Math.max(...repsVals);
    const repsPart = minReps === maxReps ? `${minReps}${unit}` : `${minReps}-${maxReps}${unit}`;

    const weights = planned.map((s) => s.weightKg).filter((w) => w > 0);
    if (weights.length === 0) {
      return `${planned.length}×${repsPart}`;
    }
    const minW = Math.min(...weights);
    const maxW = Math.max(...weights);
    const weightPart = minW === maxW ? `${minW}kg` : `${minW}-${maxW}kg`;
    return `${planned.length}×${repsPart} · ${weightPart}`;
  }

  syncPending(syncedAny = false): void {
    const uid = this.auth.currentUser()?.id;
    if (!uid) return;
    const pending = this.offlineStore.getPendingSubmissions(uid);
    if (pending.length === 0) return;
    this.syncing.set(true);
    this.syncError.set('');
    this.api.completeWorkout(pending[0]).subscribe({
      next: (summary) => {
        this.offlineStore.shiftPendingSubmission(uid);
        this.syncing.set(false);
        if (summary.completedQuests.length > 0) {
          this.questNotifications.increment(summary.completedQuests.length);
        }
        if (this.offlineStore.pendingCount() > 0) {
          this.syncPending(true);
        } else {
          this.syncedSummary.set(summary);
          this.loadDashboard(true);
        }
      },
      error: (err) => {
        this.syncing.set(false);
        this.syncError.set(err?.error?.detail ?? this.i18n.t('dash.syncErr'));
        if (syncedAny) {
          this.loadDashboard(true);
        }
      },
    });
  }

  onSyncedSummaryNavigate(path: string): void {
    this.syncedSummary.set(null);
    if (path !== '/dashboard') {
      this.router.navigate([path]);
    }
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

  claimQuestReward(q: PersonalQuestDto): void {
    if (this.claimingQuestId() || !q.isCompleted || q.isRewardClaimed) return;
    this.claimingQuestId.set(q.id);
    this.api.claimPersonalQuestReward(q.id).subscribe({
      next: (res) => {
        this.claimingQuestId.set(null);
        this.auth.updateLocalUser(res.user);
        this.questToast.set(this.i18n.t('dash.claimedToast', { xp: res.xpAwarded, title: q.title }));
        this.loadDashboard(true);
      },
      error: (err) => {
        this.claimingQuestId.set(null);
        this.actionError.set(err?.error?.detail ?? this.i18n.t('common.saveError'));
      },
    });
  }

  promptDeleteQuest(q: PersonalQuestDto): void {
    this.questToDelete.set(q);
  }

  confirmDeleteQuest(): void {
    const q = this.questToDelete();
    if (!q || this.deletingQuest()) return;
    this.deletingQuest.set(true);
    this.api.deletePersonalQuest(q.id).subscribe({
      next: () => {
        this.deletingQuest.set(false);
        this.questToDelete.set(null);
        this.loadDashboard(true);
      },
      error: (err) => {
        this.deletingQuest.set(false);
        this.questToDelete.set(null);
        this.actionError.set(err?.error?.detail ?? this.i18n.t('common.saveError'));
      },
    });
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

  private ensureCatalogLoaded(): void {
    if (this.catalogExercises().length === 0) {
      this.api.getExercises().subscribe({
        next: (exs) => this.catalogExercises.set(exs),
        error: () => {},
      });
    }
  }

  openTemplateModal(): void {
    this.ensureCatalogLoaded();
    this.editingTemplateId.set(null);
    this.tplModalTab.set('plan');
    this.expandedDraftExId.set(null);
    this.tplName = '';
    this.tplDesc = '';
    this.catalogSearch.set('');
    this.tplError.set('');
    this.templateDraftExercises.set([]);
    this.showTemplateModal.set(true);
  }

  openEditTemplateModal(tpl: WorkoutTemplateDto): void {
    this.ensureCatalogLoaded();
    this.editingTemplateId.set(tpl.id);
    this.tplModalTab.set('plan');
    this.tplName = tpl.name;
    this.tplDesc = tpl.description;
    this.catalogSearch.set('');
    this.tplError.set('');

    const mapped: TemplateDraftExercise[] = tpl.exercises.map((ex) => {
      const planned = ex.plannedSets ?? [];
      const sets: TemplateDraftSet[] =
        planned.length > 0
          ? planned.map((s) => ({ weightKg: s.weightKg, reps: s.reps }))
          : Array.from({ length: Math.max(1, ex.targetSets) }, () => ({
              weightKg: ex.isTimed ? 0 : 40,
              reps: ex.targetReps || (ex.isTimed ? 60 : 10),
            }));
      return {
        exerciseId: ex.exerciseId,
        name: ex.exerciseName,
        isTimed: ex.isTimed,
        restSec: ex.restSec || 75,
        sets,
      };
    });

    this.templateDraftExercises.set(mapped);
    this.expandedDraftExId.set(mapped[0]?.exerciseId ?? null);
    this.showTemplateModal.set(true);
  }

  closeTemplateModal(): void {
    this.showTemplateModal.set(false);
    this.editingTemplateId.set(null);
    this.expandedDraftExId.set(null);
  }

  toggleExpandedDraftExercise(exerciseId: string): void {
    this.expandedDraftExId.set(this.expandedDraftExId() === exerciseId ? null : exerciseId);
  }

  formatDraftExerciseSummary(ex: TemplateDraftExercise): string {
    const unit = ex.isTimed ? 's' : '';
    if (ex.sets.length === 0) return '0';
    const repsVals = ex.sets.map((s) => Math.max(1, Math.round(Number(s.reps) || 1)));
    const minReps = Math.min(...repsVals);
    const maxReps = Math.max(...repsVals);
    const repsPart = minReps === maxReps ? `${minReps}${unit}` : `${minReps}-${maxReps}${unit}`;

    const weights = ex.sets.map((s) => Number(s.weightKg) || 0).filter((w) => w > 0);
    if (weights.length === 0) {
      return `${ex.sets.length}×${repsPart}`;
    }
    const minW = Math.min(...weights);
    const maxW = Math.max(...weights);
    const weightPart = minW === maxW ? `${minW}kg` : `${minW}-${maxW}kg`;
    return `${ex.sets.length}×${repsPart} · ${weightPart}`;
  }

  applyFirstSetToAll(exerciseIndex: number): void {
    const list = this.templateDraftExercises();
    const target = list[exerciseIndex];
    if (!target || target.sets.length <= 1) return;
    const first = target.sets[0];
    const updated = list.map((ex, i) =>
      i === exerciseIndex
        ? { ...ex, sets: ex.sets.map(() => ({ weightKg: first.weightKg, reps: first.reps })) }
        : ex
    );
    this.templateDraftExercises.set(updated);
  }

  toggleDraftExercise(ex: ExerciseDto): void {
    const list = this.templateDraftExercises();
    if (list.some((item) => item.exerciseId === ex.id)) {
      const remaining = list.filter((item) => item.exerciseId !== ex.id);
      this.templateDraftExercises.set(remaining);
      if (this.expandedDraftExId() === ex.id) {
        this.expandedDraftExId.set(remaining[0]?.exerciseId ?? null);
      }
      return;
    }

    const defaultSet: TemplateDraftSet = {
      weightKg: ex.isTimed ? 0 : 40,
      reps: ex.isTimed ? 60 : 10,
    };
    this.templateDraftExercises.set([
      ...list,
      {
        exerciseId: ex.id,
        name: ex.name,
        isTimed: ex.isTimed,
        restSec: ex.defaultRestSec || 75,
        sets: [
          { ...defaultSet },
          { ...defaultSet },
          { ...defaultSet },
        ],
      },
    ]);
    this.expandedDraftExId.set(ex.id);
  }

  removeDraftExercise(exerciseId: string): void {
    const remaining = this.templateDraftExercises().filter((e) => e.exerciseId !== exerciseId);
    this.templateDraftExercises.set(remaining);
    if (this.expandedDraftExId() === exerciseId) {
      this.expandedDraftExId.set(remaining[0]?.exerciseId ?? null);
    }
  }

  moveDraftExercise(index: number, delta: -1 | 1): void {
    const list = [...this.templateDraftExercises()];
    const target = index + delta;
    if (target < 0 || target >= list.length) return;
    [list[index], list[target]] = [list[target], list[index]];
    this.templateDraftExercises.set(list);
  }

  addDraftSet(exerciseIndex: number): void {
    const list = this.templateDraftExercises();
    const target = list[exerciseIndex];
    if (!target || target.sets.length >= 10) return;
    const last = target.sets[target.sets.length - 1] ?? { weightKg: target.isTimed ? 0 : 40, reps: target.isTimed ? 60 : 10 };
    const updated = list.map((ex, i) =>
      i === exerciseIndex ? { ...ex, sets: [...ex.sets, { weightKg: last.weightKg, reps: last.reps }] } : ex
    );
    this.templateDraftExercises.set(updated);
  }

  removeDraftSet(exerciseIndex: number, setIndex: number): void {
    const list = this.templateDraftExercises();
    const target = list[exerciseIndex];
    if (!target || target.sets.length <= 1) return;
    const updated = list.map((ex, i) =>
      i === exerciseIndex ? { ...ex, sets: ex.sets.filter((_, si) => si !== setIndex) } : ex
    );
    this.templateDraftExercises.set(updated);
  }

  saveTemplate(): void {
    const draftExercises = this.templateDraftExercises();
    if (this.savingTemplate() || !this.tplName.trim() || draftExercises.length === 0) return;

    const exercises = draftExercises.map((ex) => {
      const plannedSets = ex.sets.map((s, idx) => ({
        setOrder: idx + 1,
        weightKg: Math.max(0, Math.min(1000, Number(s.weightKg) || 0)),
        reps: Math.max(1, Math.min(300, Math.round(Number(s.reps) || 1))),
      }));
      return {
        exerciseId: ex.exerciseId,
        targetSets: plannedSets.length,
        targetReps: plannedSets[0]?.reps ?? 10,
        restSec: Math.max(15, Math.min(300, Math.round(Number(ex.restSec) || 75))),
        plannedSets,
      };
    });

    const payload = {
      name: this.tplName.trim(),
      description: this.tplDesc.trim() || 'Custom template',
      exercises,
    };

    const editId = this.editingTemplateId();
    const req$ = editId ? this.api.updateTemplate(editId, payload) : this.api.createTemplate(payload);

    this.savingTemplate.set(true);
    this.tplError.set('');
    req$.subscribe({
      next: () => {
        this.savingTemplate.set(false);
        this.closeTemplateModal();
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
