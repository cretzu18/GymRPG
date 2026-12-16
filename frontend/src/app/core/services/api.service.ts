import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import {
  AdminExerciseAnalyticsDto,
  ClaimQuestRewardResponse,
  CompleteWorkoutRequest,
  CreatePersonalQuestRequest,
  CreateWorkoutTemplateRequest,
  CurrentUser,
  DashboardDto,
  ExerciseDto,
  LeaderboardResponseDto,
  MuscleGroupDto,
  PersonalQuestDto,
  PreparedWorkoutDto,
  PreviousSetDto,
  ProfileDetailDto,
  ProfileVisibility,
  SaveExerciseRequest,
  TrainerAthleteDetailDto,
  TrainerAthleteListItemDto,
  WorkoutSessionHistoryDto,
  WorkoutSummaryDto,
  WorkoutTemplateDto,
  XpPreviewRequest,
  XpPreviewResponse,
} from '../models/gymrpg.models';

@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);

  // Exercises
  getMuscleGroups(): Observable<MuscleGroupDto[]> {
    return this.http.get<MuscleGroupDto[]>('/api/exercises/muscle-groups');
  }

  getExercises(): Observable<ExerciseDto[]> {
    return this.http.get<ExerciseDto[]>('/api/exercises');
  }

  getExerciseAlternatives(exerciseId: string): Observable<ExerciseDto[]> {
    return this.http.get<ExerciseDto[]>(`/api/exercises/${exerciseId}/alternatives`);
  }

  // Templates
  getTemplates(): Observable<WorkoutTemplateDto[]> {
    return this.http.get<WorkoutTemplateDto[]>('/api/templates');
  }

  prepareWorkout(templateId: string): Observable<PreparedWorkoutDto> {
    return this.http.get<PreparedWorkoutDto>(`/api/templates/${templateId}/prepare`);
  }

  createTemplate(req: CreateWorkoutTemplateRequest): Observable<WorkoutTemplateDto> {
    return this.http.post<WorkoutTemplateDto>('/api/templates', req);
  }

  updateTemplate(templateId: string, req: CreateWorkoutTemplateRequest): Observable<WorkoutTemplateDto> {
    return this.http.put<WorkoutTemplateDto>(`/api/templates/${templateId}`, req);
  }

  deleteTemplate(templateId: string): Observable<void> {
    return this.http.delete<void>(`/api/templates/${templateId}`);
  }

  // Workouts
  getLastSets(exerciseId: string): Observable<PreviousSetDto[]> {
    return this.http.get<PreviousSetDto[]>(`/api/workouts/exercises/${exerciseId}/last-sets`);
  }

  completeWorkout(req: CompleteWorkoutRequest): Observable<WorkoutSummaryDto> {
    return this.http.post<WorkoutSummaryDto>('/api/workouts/complete', req);
  }

  getWorkoutHistory(take = 20): Observable<WorkoutSessionHistoryDto[]> {
    return this.http.get<WorkoutSessionHistoryDto[]>(`/api/workouts/history?take=${take}`);
  }

  // Profile & Privacy
  getDashboard(): Observable<DashboardDto> {
    return this.http.get<DashboardDto>('/api/profile/dashboard');
  }

  getProfileDetail(): Observable<ProfileDetailDto> {
    return this.http.get<ProfileDetailDto>('/api/profile/me');
  }

  updateVisibility(visibilityMode: ProfileVisibility): Observable<CurrentUser> {
    return this.http.put<CurrentUser>('/api/profile/visibility', { visibilityMode });
  }

  grantTrainerAccess(trainerId: string): Observable<void> {
    return this.http.post<void>(`/api/profile/trainers/${trainerId}`, {});
  }

  revokeTrainerAccess(trainerId: string): Observable<void> {
    return this.http.delete<void>(`/api/profile/trainers/${trainerId}`);
  }

  createPersonalQuest(req: CreatePersonalQuestRequest): Observable<PersonalQuestDto> {
    return this.http.post<PersonalQuestDto>('/api/profile/quests', req);
  }

  claimPersonalQuestReward(questId: string): Observable<ClaimQuestRewardResponse> {
    return this.http.post<ClaimQuestRewardResponse>(`/api/profile/quests/${questId}/claim`, {});
  }

  deletePersonalQuest(questId: string): Observable<void> {
    return this.http.delete<void>(`/api/profile/quests/${questId}`);
  }

  equipBadge(badgeId: string): Observable<void> {
    return this.http.put<void>(`/api/profile/badges/${badgeId}/equip`, {});
  }

  // Leaderboard
  getLeaderboard(sortBy: 'xp' | 'symmetry' = 'xp'): Observable<LeaderboardResponseDto> {
    return this.http.get<LeaderboardResponseDto>(`/api/leaderboard?sortBy=${sortBy}`);
  }

  // Trainers
  getTrainerAthletes(search?: string): Observable<TrainerAthleteListItemDto[]> {
    let params = new HttpParams();
    if (search && search.trim()) {
      params = params.set('search', search.trim());
    }
    return this.http.get<TrainerAthleteListItemDto[]>('/api/trainers/athletes', { params });
  }

  getTrainerAthleteDiagnostic(athleteId: string): Observable<TrainerAthleteDetailDto> {
    return this.http.get<TrainerAthleteDetailDto>(`/api/trainers/athletes/${athleteId}`);
  }

  createTrainerAthleteQuest(athleteId: string, req: CreatePersonalQuestRequest): Observable<PersonalQuestDto> {
    return this.http.post<PersonalQuestDto>(`/api/trainers/athletes/${athleteId}/quests`, req);
  }

  // Admin Exercises
  getAdminExercises(): Observable<AdminExerciseAnalyticsDto[]> {
    return this.http.get<AdminExerciseAnalyticsDto[]>('/api/admin/exercises');
  }

  createExercise(req: SaveExerciseRequest): Observable<ExerciseDto> {
    return this.http.post<ExerciseDto>('/api/admin/exercises', req);
  }

  updateExercise(id: string, req: SaveExerciseRequest): Observable<ExerciseDto> {
    return this.http.put<ExerciseDto>(`/api/admin/exercises/${id}`, req);
  }

  reactivateExercise(id: string): Observable<ExerciseDto> {
    return this.http.put<ExerciseDto>(`/api/admin/exercises/${id}/reactivate`, {});
  }

  deleteExercise(id: string): Observable<void> {
    return this.http.delete<void>(`/api/admin/exercises/${id}`);
  }

  previewXp(req: XpPreviewRequest): Observable<XpPreviewResponse> {
    return this.http.post<XpPreviewResponse>('/api/admin/exercises/preview-xp', req);
  }
}
