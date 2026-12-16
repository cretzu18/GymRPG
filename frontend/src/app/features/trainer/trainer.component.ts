import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { I18nService } from '../../core/services/i18n.service';
import {
  MuscleGroupDto,
  QuestType,
  TrainerAthleteDetailDto,
  TrainerAthleteListItemDto,
} from '../../core/models/gymrpg.models';
import { RadarChartComponent } from '../../shared/components/radar-chart.component';

@Component({
  selector: 'app-trainer',
  standalone: true,
  imports: [CommonModule, FormsModule, RadarChartComponent],
  template: `
    <div class="space-y-5 pb-6 animate-[rise_0.4s_ease_both]">
      @if (toastMsg()) {
        <div class="p-3 rounded-2xl bg-volt/15 border border-volt/50 text-volt-300 text-xs flex items-center justify-between gap-2 font-medium">
          <span>✓ {{ toastMsg() }}</span>
          <button type="button" (click)="toastMsg.set('')" class="text-volt font-bold text-base">&times;</button>
        </div>
      }

      @if (errorMsg()) {
        <div class="p-3.5 rounded-2xl bg-blood/15 border border-blood/50 text-rose-200 text-xs font-medium flex items-center justify-between gap-2">
          <span>🚫 {{ errorMsg() }}</span>
          <button type="button" (click)="errorMsg.set('')" class="text-rose-200 font-bold text-base">&times;</button>
        </div>
      }

      @if (!selectedDetail() && loadingDetail()) {
        <div class="space-y-4">
          <div class="h-32 skeleton"></div>
          <div class="h-64 skeleton"></div>
        </div>
      } @else if (!selectedDetail()) {
        <section class="card overflow-hidden">
          <div class="h-1 w-full bg-gradient-to-r from-ice via-volt to-ice"></div>
          <div class="p-4 grid-texture space-y-3.5">
            <div>
              <span class="chip chip-ice">{{ i18n.t('tr.tag') }}</span>
              <h1 class="display text-3xl text-white mt-2">{{ i18n.t('tr.title') }}</h1>
              <p class="text-xs text-iron-400 mt-0.5">{{ i18n.t('tr.subtitle') }}</p>
            </div>

            <div class="flex gap-2">
              <input
                [(ngModel)]="searchTerm"
                (keyup.enter)="loadAthletes()"
                [placeholder]="i18n.t('tr.searchPh')"
                class="field !py-2.5 text-xs flex-1" />
              <button type="button" (click)="loadAthletes()" class="btn btn-volt px-4 text-xs shrink-0">
                {{ i18n.t('tr.searchBtn') }}
              </button>
            </div>

            <div class="segment grid-cols-3">
              <button type="button" (click)="accessFilter.set('all')" [class.on]="accessFilter() === 'all'">
                {{ i18n.t('tr.filterAll', { count: athletes().length }) }}
              </button>
              <button type="button" (click)="accessFilter.set('whitelist')" [class.on]="accessFilter() === 'whitelist'">
                {{ i18n.t('tr.filterWhitelist', { count: whitelistCount() }) }}
              </button>
              <button type="button" (click)="accessFilter.set('public')" [class.on]="accessFilter() === 'public'">
                {{ i18n.t('tr.filterPublic', { count: publicCount() }) }}
              </button>
            </div>
          </div>
        </section>

        @if (loadingList()) {
          <div class="space-y-3">
            <div class="h-28 skeleton"></div>
            <div class="h-28 skeleton"></div>
          </div>
        } @else if (filteredAthletes().length === 0) {
          <div class="card p-6 text-center space-y-2">
            <div class="text-3xl">🔒</div>
            <div class="display text-xl text-white">{{ i18n.t('tr.emptyTitle') }}</div>
            <p class="text-xs text-iron-400">{{ i18n.t('tr.emptyDesc') }}</p>
          </div>
        } @else {
          <div class="space-y-2.5">
            @for (ath of filteredAthletes(); track ath.athleteId) {
              <button
                type="button"
                (click)="openDiagnostic(ath.athleteId)"
                class="card w-full text-left p-4 hover:border-volt/60 transition group"
                [class]="ath.accessSource.startsWith('Acces explicit') ? '!border-ice/50' : ''">
                <div class="flex items-start justify-between gap-2">
                  <div class="min-w-0">
                    <div class="flex items-center gap-2 flex-wrap">
                      <span class="display text-xl text-white group-hover:text-volt transition">{{ ath.fullName }}</span>
                      <span class="chip" [class]="ath.accessSource.startsWith('Acces explicit') ? 'chip-ice' : 'chip-gold'">
                        {{ i18n.accessSourceLabel(ath.accessSource) }}
                      </span>
                    </div>
                    <div class="text-xs text-iron-400 mt-1">
                      @{{ ath.username }} · {{ ath.sessionsLast30Days }} {{ i18n.t('dash.sessions30d') }} · 🔥 {{ ath.currentStreak }}
                    </div>
                  </div>
                  <span class="text-iron-400 group-hover:text-volt text-base font-bold">→</span>
                </div>

                <div class="grid grid-cols-3 gap-2 mt-3">
                  <div class="card-inset p-2 text-center">
                    <div class="num text-xl" [class]="ath.symmetryScore < 80 ? 'text-gold' : 'text-volt'">
                      {{ ath.symmetryScore }}%
                    </div>
                    <div class="eyebrow text-[8px] mt-0.5">{{ i18n.t('dash.symmetry') }}</div>
                  </div>
                  <div class="card-inset p-2 text-center">
                    <div class="num text-xl" [class]="ath.averageTimerCompliance < 80 ? 'text-blood' : 'text-ice'">
                      {{ ath.averageTimerCompliance }}%
                    </div>
                    <div class="eyebrow text-[8px] mt-0.5">{{ i18n.t('dash.timer') }}</div>
                  </div>
                  <div class="card-inset p-2 text-center">
                    <div class="font-display font-extrabold uppercase text-sm text-ember-300 truncate leading-tight pt-0.5">
                      {{ i18n.muscleName(ath.weakestMuscleGroup) }}
                    </div>
                    <div class="eyebrow text-[8px] mt-0.5">{{ i18n.t('tr.neglected') }}</div>
                  </div>
                </div>
              </button>
            }
          </div>
        }
      } @else if (selectedDetail(); as det) {
        <div class="flex items-center justify-between gap-2">
          <button type="button" (click)="selectedDetail.set(null)" class="btn btn-ghost px-3 py-1.5 text-xs">
            {{ i18n.t('tr.backToList') }}
          </button>
          <button
            type="button"
            [disabled]="loadingDetail()"
            (click)="openDiagnostic(det.athleteId)"
            class="btn btn-ghost !text-volt px-3 py-1.5 text-xs">
            {{ loadingDetail() ? i18n.t('tr.loadingDetail') : i18n.t('tr.refresh') }}
          </button>
        </div>

        <section class="card p-5 !border-ice/40 space-y-4">
          <div>
            <span class="chip chip-ice">{{ i18n.accessSourceLabel(det.accessSource) }}</span>
            <h1 class="display text-3xl text-white mt-2">{{ det.fullName }}</h1>
            <p class="text-xs text-iron-400 mt-1">
              @{{ det.username }} · <strong class="text-volt">{{ det.totalXp | number }} XP</strong> · 🔥 {{ i18n.t('dash.streak') }} {{ det.currentStreak }}
            </p>
          </div>

          <div class="grid grid-cols-3 gap-2.5">
            <div class="card-inset p-3 text-center">
              <div class="num text-2xl text-white">{{ det.sessionsLast30Days }}</div>
              <div class="eyebrow text-[9px] mt-1">{{ i18n.t('dash.sessions30d') }}</div>
            </div>
            <div class="card-inset p-3 text-center">
              <div class="num text-2xl" [class]="det.averageTimerCompliance < 80 ? 'text-blood' : 'text-ice'">
                {{ det.averageTimerCompliance }}%
              </div>
              <div class="eyebrow text-[9px] mt-1">{{ i18n.t('dash.timer') }}</div>
            </div>
            <div class="card-inset p-3 text-center">
              <div class="num text-2xl" [class]="det.symmetryScore < 80 ? 'text-gold' : 'text-volt'">
                {{ det.symmetryScore }}%
              </div>
              <div class="eyebrow text-[9px] mt-1">{{ i18n.t('dash.symmetry') }}</div>
            </div>
          </div>
        </section>

        <!-- 3 Sub-tabs Diagnostic: Radar | Obiective | Istoric -->
        <div class="segment grid-cols-3">
          <button type="button" (click)="detailTab.set('radar')" [class.on]="detailTab() === 'radar'">
            {{ i18n.t('tr.tabRadar') }}
          </button>
          <button type="button" (click)="detailTab.set('quests')" [class.on]="detailTab() === 'quests'">
            {{ i18n.t('tr.tabQuests') }} ({{ det.activeQuests.length }})
          </button>
          <button type="button" (click)="detailTab.set('history')" [class.on]="detailTab() === 'history'">
            {{ i18n.t('tr.tabHistory') }}
          </button>
        </div>

        <!-- SUB-TAB 1: RADAR & DIAGNOSTIC -->
        @if (detailTab() === 'radar') {
          <div class="space-y-4 animate-[rise_0.25s_ease_both]">
            <div class="p-4 rounded-2xl bg-ember/10 border border-ember/45">
              <div class="eyebrow text-ember-300 mb-1.5">{{ i18n.t('tr.diagTitle') }}</div>
              <p class="text-xs text-iron-200 leading-relaxed">{{ det.diagnosticNote }}</p>
            </div>

            <section class="card p-5 space-y-4">
              <div class="flex items-start justify-between gap-2">
                <div>
                  <h2 class="eyebrow text-iron-300">{{ i18n.t('tr.radarTitle') }}</h2>
                  <p class="text-xs text-iron-400 mt-1">{{ i18n.t('tr.radarSubtitle') }}</p>
                </div>
                <span class="chip chip-blood shrink-0">{{ i18n.t('tr.focus', { muscle: i18n.muscleName(det.weakestMuscleGroup) }) }}</span>
              </div>

              <app-radar-chart [axes]="det.radarAxes" [symmetryScore]="det.symmetryScore"></app-radar-chart>

              <div class="grid grid-cols-2 gap-2.5">
                @for (ax of det.radarAxes; track ax.muscleGroupId) {
                  <div class="card-inset p-3 flex items-center justify-between"
                    [class]="ax.name === det.weakestMuscleGroup ? '!border-blood/60 bg-blood/5' : ''">
                    <div>
                      <div class="text-xs font-bold text-white">{{ i18n.muscleName(ax.name) }}</div>
                      <div class="text-[11px] text-iron-400 mt-0.5">{{ ax.totalXp | number }} XP</div>
                    </div>
                    <span class="num text-2xl" [class]="ax.name === det.weakestMuscleGroup ? 'text-blood' : 'text-volt'">
                      L{{ ax.level }}
                    </span>
                  </div>
                }
              </div>
            </section>
          </div>
        }

        <!-- SUB-TAB 2: OBIECTIVE & MISIUNI -->
        @if (detailTab() === 'quests') {
          <section class="card p-5 space-y-3.5 animate-[rise_0.25s_ease_both]">
            <div class="flex items-center justify-between gap-2">
              <h2 class="eyebrow text-iron-300">{{ i18n.t('tr.questsTitle') }}</h2>
              @if (isWhitelistedDetail(det)) {
                <button
                  type="button"
                  (click)="openQuestModal(det)"
                  class="btn btn-volt px-3.5 py-2 text-xs shrink-0">
                  {{ i18n.t('tr.addQuestBtn') }}
                </button>
              }
            </div>

            @if (!isWhitelistedDetail(det)) {
              <p class="text-xs text-iron-400 leading-relaxed">{{ i18n.t('tr.whitelistQuestHint') }}</p>
            }

            @if (det.activeQuests.length === 0) {
              <p class="text-xs text-iron-500 py-4 text-center">{{ i18n.t('tr.noQuests') }}</p>
            } @else {
              <div class="space-y-3">
                @for (q of det.activeQuests; track q.id) {
                  <div class="card-inset p-3.5">
                    <div class="flex items-center justify-between gap-2 text-xs">
                      <div class="flex items-center gap-2 flex-wrap min-w-0">
                        <span class="text-sm font-bold text-white">{{ q.title }}</span>
                        @if (q.muscleGroupName) {
                          <span class="chip chip-ice">{{ i18n.muscleName(q.muscleGroupName) }}</span>
                        }
                      </div>
                      <span class="chip shrink-0" [class]="q.isCompleted ? 'chip-volt' : 'chip-ice'">
                        {{ q.isCompleted ? i18n.t('dash.completed') : q.progressPercent + '%' }}
                      </span>
                    </div>
                    @if (q.description) {
                      <p class="text-xs text-iron-400 mt-1">{{ q.description }}</p>
                    }
                    <div class="flex justify-between text-[11px] text-iron-400 mt-2">
                      <span>{{ i18n.t('dash.progress') }}: {{ q.currentProgress }} / {{ q.targetValue }}</span>
                      <span class="text-gold font-bold">+{{ q.xpReward }} XP</span>
                    </div>
                    <div class="bar mt-2">
                      <span [style.width.%]="q.progressPercent"></span>
                    </div>
                  </div>
                }
              </div>
            }
          </section>
        }

        <!-- SUB-TAB 3: ISTORIC SESIUNI -->
        @if (detailTab() === 'history') {
          <section class="card p-5 space-y-3 animate-[rise_0.25s_ease_both]">
            <h2 class="eyebrow text-iron-300">{{ i18n.t('tr.historyTitle') }}</h2>
            @if (det.recentSessions.length === 0) {
              <p class="text-xs text-iron-500 py-4 text-center">{{ i18n.t('tr.noSessions') }}</p>
            } @else {
              <div class="space-y-2.5">
                @for (s of det.recentSessions; track s.id) {
                  <div class="card-inset p-3.5 flex items-center justify-between gap-2 text-xs">
                    <div class="min-w-0">
                      <div class="text-sm font-bold text-white truncate">{{ s.name }}</div>
                      <div class="text-[11px] text-iron-400 mt-1">
                        {{ s.completedAtUtc | date: 'dd MMM yyyy, HH:mm' : undefined : i18n.dateLocale() }} · {{ s.setsCount }} {{ i18n.t('dash.sets') }}
                        @if ((s.totalVolumeKg ?? 0) > 0) {
                          · {{ s.totalVolumeKg | number: '1.0-0' }} kg
                        }
                        · Sym {{ s.symmetrySnapshot }}%
                      </div>
                    </div>
                    <div class="text-right shrink-0">
                      <div class="font-bold" [class]="s.timerCompliance < 80 ? 'text-blood' : 'text-volt'">
                        ⏱ {{ s.timerCompliance }}%
                      </div>
                      <div class="num text-base text-ice mt-0.5">+{{ s.xpEarned }} XP</div>
                    </div>
                  </div>
                }
              </div>
            }
          </section>
        }
      }
    </div>

    <!-- Modal Setare Obiectiv pentru Sportiv (Whitelist) -->
    @if (showQuestModal() && selectedDetail(); as det) {
      <div class="backdrop">
        <div class="sheet space-y-4">
          <div class="flex items-start justify-between gap-2">
            <div>
              <span class="eyebrow text-ice">{{ i18n.t('tr.questModalTag') }}</span>
              <h3 class="display text-2xl text-white mt-0.5">{{ i18n.t('tr.questModalTitle', { name: det.fullName }) }}</h3>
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
              <input [(ngModel)]="questTitle" [placeholder]="i18n.t('tr.questTitlePh')" class="field" />
            </div>
            <div>
              <label class="field-label">{{ i18n.t('dash.desc') }}</label>
              <input [(ngModel)]="questDesc" [placeholder]="i18n.t('tr.questDescPh')" class="field" />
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
            <div class="grid grid-cols-2 gap-2.5">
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
              <div [class]="questType === 'Volume' ? '' : 'col-span-2'">
                <label class="field-label">{{ i18n.t('tr.xpReward') }}</label>
                <input type="number" min="50" max="1000" step="50" [(ngModel)]="questXpReward" class="field" />
              </div>
            </div>
          </div>

          <button
            type="button"
            (click)="saveAthleteQuest(det)"
            [disabled]="savingQuest() || !questTitle.trim() || !(questTarget > 0)"
            class="btn btn-volt w-full py-3 text-sm">
            {{ savingQuest() ? i18n.t('adm.saving') : i18n.t('tr.saveQuestBtn') }}
          </button>
        </div>
      </div>
    }
  `,
})
export class TrainerComponent implements OnInit {
  private readonly api = inject(ApiService);
  readonly auth = inject(AuthService);
  readonly i18n = inject(I18nService);

  readonly detailTab = signal<'radar' | 'quests' | 'history'>('radar');
  readonly loadingList = signal(true);
  readonly loadingDetail = signal(false);
  readonly athletes = signal<TrainerAthleteListItemDto[]>([]);
  readonly selectedDetail = signal<TrainerAthleteDetailDto | null>(null);
  readonly accessFilter = signal<'all' | 'whitelist' | 'public'>('all');
  readonly errorMsg = signal('');
  readonly toastMsg = signal('');

  readonly showQuestModal = signal(false);
  readonly savingQuest = signal(false);
  readonly questError = signal('');
  readonly muscleGroups = signal<MuscleGroupDto[]>([]);

  questTitle = '';
  questDesc = '';
  questType: QuestType = 'Volume';
  questMuscleGroupId: number | null = 3;
  questTarget = 2500;
  questXpReward = 250;

  searchTerm = '';

  readonly whitelistCount = computed(
    () => this.athletes().filter((a) => a.accessSource.startsWith('Acces explicit')).length
  );

  readonly publicCount = computed(
    () => this.athletes().filter((a) => !a.accessSource.startsWith('Acces explicit')).length
  );

  readonly filteredAthletes = computed(() => {
    const mode = this.accessFilter();
    const list = this.athletes();
    if (mode === 'whitelist') return list.filter((a) => a.accessSource.startsWith('Acces explicit'));
    if (mode === 'public') return list.filter((a) => !a.accessSource.startsWith('Acces explicit'));
    return list;
  });

  ngOnInit(): void {
    this.loadAthletes();
  }

  loadAthletes(): void {
    this.loadingList.set(true);
    this.errorMsg.set('');
    this.api.getTrainerAthletes(this.searchTerm).subscribe({
      next: (list) => {
        this.athletes.set(list);
        this.loadingList.set(false);
      },
      error: (err) => {
        this.loadingList.set(false);
        this.errorMsg.set(err?.error?.detail ?? this.i18n.t('tr.loadErr'));
      },
    });
  }

  openDiagnostic(athleteId: string, preserveTab = false): void {
    if (!preserveTab) this.detailTab.set('radar');
    this.loadingDetail.set(true);
    this.errorMsg.set('');
    this.api.getTrainerAthleteDiagnostic(athleteId).subscribe({
      next: (det) => {
        this.selectedDetail.set(det);
        this.loadingDetail.set(false);
      },
      error: (err) => {
        this.loadingDetail.set(false);
        if (err?.status === 403 || err?.status === 404) {
          this.selectedDetail.set(null);
          this.showQuestModal.set(false);
          this.loadAthletes();
        }
        this.errorMsg.set(
          err?.status === 403
            ? err?.error?.detail ?? 'HTTP 403 Forbidden'
            : err?.error?.detail ?? this.i18n.t('tr.diagErr')
        );
      },
    });
  }

  isWhitelistedDetail(det: TrainerAthleteDetailDto): boolean {
    return det.accessSource.startsWith('Acces explicit');
  }

  openQuestModal(det: TrainerAthleteDetailDto): void {
    if (!this.isWhitelistedDetail(det)) return;

    if (this.muscleGroups().length === 0) {
      this.api.getMuscleGroups().subscribe({
        next: (mgs) => this.muscleGroups.set(mgs),
        error: () => {},
      });
    }

    const weakestAxis = det.radarAxes.find((ax) => ax.name === det.weakestMuscleGroup);
    this.questTitle = '';
    this.questDesc = '';
    this.questType = 'Volume';
    this.questMuscleGroupId = weakestAxis?.muscleGroupId ?? 3;
    this.questTarget = 2500;
    this.questXpReward = 250;
    this.questError.set('');
    this.showQuestModal.set(true);
  }

  onQuestTypeChange(): void {
    if (this.questType === 'Timer') this.questTarget = 85;
    else if (this.questType === 'Streak') this.questTarget = 4;
    else this.questTarget = 2500;
  }

  saveAthleteQuest(det: TrainerAthleteDetailDto): void {
    if (this.savingQuest() || !this.questTitle.trim() || !this.isWhitelistedDetail(det)) return;
    const numericTarget = Number(this.questTarget);
    if (!Number.isFinite(numericTarget) || numericTarget <= 0) {
      this.questError.set(this.i18n.t('common.saveError'));
      return;
    }

    const numericXp = Math.min(1000, Math.max(50, Math.round(Number(this.questXpReward) || 250)));

    this.savingQuest.set(true);
    this.questError.set('');
    this.api
      .createTrainerAthleteQuest(det.athleteId, {
        title: this.questTitle.trim(),
        description: this.questDesc.trim() || this.i18n.t('tr.defaultQuestDesc'),
        type: this.questType,
        muscleGroupId: this.questType === 'Volume' ? this.questMuscleGroupId : null,
        targetValue: numericTarget,
        xpReward: numericXp,
      })
      .subscribe({
        next: (created) => {
          this.savingQuest.set(false);
          this.showQuestModal.set(false);
          this.toastMsg.set(this.i18n.t('tr.questCreatedToast', { title: created.title, name: det.fullName }));
          this.openDiagnostic(det.athleteId, true);
        },
        error: (err) => {
          this.savingQuest.set(false);
          if (err?.status === 403) {
            this.showQuestModal.set(false);
            this.selectedDetail.set(null);
            this.loadAthletes();
            this.errorMsg.set(err?.error?.detail ?? 'HTTP 403 Forbidden');
            return;
          }
          this.questError.set(err?.error?.detail ?? this.i18n.t('common.saveError'));
        },
      });
  }
}
