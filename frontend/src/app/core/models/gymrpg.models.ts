export type UserRole = 'Athlete' | 'Trainer' | 'Admin';
export type ProfileVisibility = 'Private' | 'TrainersOnly' | 'Public';
export type AvatarTier = 'NoviceBorder' | 'SilverAthlete' | 'GoldSpartanAura';
export type QuestType = 'Volume' | 'Timer' | 'Streak';

export interface CurrentUser {
  id: string;
  username: string;
  email: string;
  fullName: string;
  role: UserRole;
  visibilityMode: ProfileVisibility;
  avatarTier: AvatarTier;
  currentStreak: number;
  bestStreak: number;
  totalXp: number;
}

export interface AuthResponse {
  token: string;
  expiresAtUtc: string;
  user: CurrentUser;
}

export interface MuscleGroupDto {
  id: number;
  code: string;
  name: string;
  svgZoneCode: string;
}

export interface ExerciseMuscleMappingDto {
  muscleGroupId: number;
  code: string;
  name: string;
  svgZoneCode: string;
  isPrimary: boolean;
  activationWeight: number;
}

export interface ExerciseDto {
  id: string;
  name: string;
  description: string;
  effortCoeff: number;
  defaultRestSec: number;
  isTimed: boolean;
  svgMapKey: string;
  isActive: boolean;
  muscleGroups: ExerciseMuscleMappingDto[];
}

export interface AdminExerciseAnalyticsDto extends ExerciseDto {
  sessionsCount: number;
  setsCount: number;
  avgXpPerSession: number;
  primaryGroupAvgXp: number;
  isXpAnomaly: boolean;
  anomalyReason?: string | null;
}

export interface SaveExerciseRequest {
  name: string;
  description: string;
  effortCoeff: number;
  defaultRestSec: number;
  isTimed: boolean;
  svgMapKey: string;
  primaryMuscleGroupId: number;
  secondaryMuscleGroupIds: number[];
}

export interface XpPreviewRequest {
  effortCoeff: number;
  weightKg: number;
  reps: number;
  isTimed: boolean;
  executionSec: number;
  secondaryMuscleCount: number;
  includeOverloadBonus?: boolean;
  includeTimerBonus?: boolean;
}

export interface XpPreviewResponse {
  rawVolume: number;
  primaryMuscleXp: number;
  secondaryMuscleXpEach: number;
  totalXpAllMuscles: number;
}

export interface TemplatePlannedSetDto {
  setOrder: number;
  weightKg: number;
  reps: number;
}

export interface TemplateExerciseDto {
  id: string;
  exerciseId: string;
  exerciseName: string;
  sortOrder: number;
  targetSets: number;
  targetReps: number;
  restSec: number;
  effortCoeff: number;
  isTimed: boolean;
  svgMapKey: string;
  muscleGroups: ExerciseMuscleMappingDto[];
  plannedSets: TemplatePlannedSetDto[];
}

export interface WorkoutTemplateDto {
  id: string;
  name: string;
  description: string;
  exercises: TemplateExerciseDto[];
}

export interface CreateWorkoutTemplateRequest {
  name: string;
  description: string;
  exercises: {
    exerciseId: string;
    targetSets: number;
    targetReps: number;
    restSec: number;
    plannedSets?: TemplatePlannedSetDto[];
  }[];
}

export interface PreviousSetDto {
  setOrder: number;
  weightKg: number;
  reps: number;
  executionSec: number;
  volume: number;
}

export interface PreparedTemplateExerciseDto {
  exerciseId: string;
  exerciseName: string;
  description: string;
  sortOrder: number;
  targetSets: number;
  targetReps: number;
  restSec: number;
  effortCoeff: number;
  isTimed: boolean;
  svgMapKey: string;
  muscleGroups: ExerciseMuscleMappingDto[];
  previousSets: PreviousSetDto[];
  plannedSets: TemplatePlannedSetDto[];
}

export interface PreparedWorkoutDto {
  templateId: string;
  templateName: string;
  description: string;
  exercises: PreparedTemplateExerciseDto[];
}

export interface CompleteWorkoutSetRequest {
  exerciseId: string;
  setOrder: number;
  weightKg: number;
  reps: number;
  executionSec: number;
  restTakenSec: number;
}

export interface CompleteWorkoutRequest {
  templateId?: string | null;
  name: string;
  startedAtUtc: string;
  activeDurationSec: number;
  sets: CompleteWorkoutSetRequest[];
}

export interface MuscleXpDeltaDto {
  muscleGroupId: number;
  code: string;
  name: string;
  svgZoneCode: string;
  deltaXp: number;
  previousLevel: number;
  newLevel: number;
  totalXp: number;
  radarScore: number;
  leveledUp: boolean;
}

export interface CompletedQuestDto {
  questId: string;
  title: string;
  xpReward: number;
}

export interface UnlockedBadgeDto {
  badgeId: string;
  code: string;
  name: string;
  description: string;
  category: string;
  tier: number;
  svgIconKey: string;
  auraColorHex: string;
  isEquipped: boolean;
  unlockedAtUtc?: string | null;
}

export interface LeaderboardShiftDto {
  rankBefore?: number | null;
  rankAfter?: number | null;
  rankDelta: number;
  weeklyXp: number;
  symmetryScore: number;
  symmetryRank?: number | null;
  pointsToNextRank?: number | null;
  nextRivalName?: string | null;
  bannerMessage?: string | null;
}

export interface WorkoutSummaryDto {
  sessionId: string;
  sessionName: string;
  totalXpEarned: number;
  questBonusXp: number;
  userTotalXp: number;
  currentStreak: number;
  avatarTier: AvatarTier;
  avatarTierUpgraded: boolean;
  timerCompliancePercent: number;
  overloadPrCount: number;
  symmetryScore: number;
  strategyName: string;
  muscleDeltas: MuscleXpDeltaDto[];
  completedQuests: CompletedQuestDto[];
  newlyUnlockedBadges: UnlockedBadgeDto[];
  leaderboardShift?: LeaderboardShiftDto | null;
  overloadBonusXp?: number;
  timerBonusXp?: number;
}

export interface WorkoutSessionHistoryDto {
  id: string;
  name: string;
  completedAtUtc: string;
  activeDurationSec: number;
  timerCompliance: number;
  xpEarned: number;
  symmetrySnapshot: number;
  setsCount: number;
  prCount: number;
  rankBefore?: number | null;
  rankAfter?: number | null;
  totalVolumeKg?: number;
}

export interface PersonalQuestDto {
  id: string;
  title: string;
  description: string;
  type: QuestType;
  muscleGroupId?: number | null;
  muscleGroupName?: string | null;
  targetValue: number;
  currentProgress: number;
  progressPercent: number;
  xpReward: number;
  isCompleted: boolean;
  completedAtUtc?: string | null;
  isRewardClaimed: boolean;
  claimedAtUtc?: string | null;
  isSystemWeekly: boolean;
  weekKey?: string | null;
  expiresAtUtc?: string | null;
}

export interface ClaimQuestRewardResponse {
  quest: PersonalQuestDto;
  user: CurrentUser;
  xpAwarded: number;
  avatarTierUpgraded: boolean;
}

export interface CreatePersonalQuestRequest {
  title: string;
  description: string;
  type: QuestType;
  muscleGroupId?: number | null;
  targetValue: number;
  xpReward: number;
}

export interface RadarAxisDto {
  muscleGroupId: number;
  code: string;
  name: string;
  level: number;
  totalXp: number;
  currentScore: number;
  score30DaysAgo: number;
}

export interface TrainerSummaryDto {
  id: string;
  username: string;
  fullName: string;
  email: string;
  isAuthorized: boolean;
  grantedAtUtc?: string | null;
}

export interface DashboardDto {
  user: CurrentUser;
  activeStrategy: string;
  averageLevel: number;
  symmetryScore: number;
  sessionsLast30Days: number;
  averageTimerCompliance: number;
  currentWeeklyRank?: number | null;
  pointsToNextRank?: number | null;
  quests: PersonalQuestDto[];
  templates: WorkoutTemplateDto[];
  recentSessions: WorkoutSessionHistoryDto[];
}

export interface ProfileDetailDto {
  user: CurrentUser;
  activeStrategy: string;
  symmetryScore: number;
  weakestMuscleGroup: string;
  radarAxes: RadarAxisDto[];
  unlockedBadges: UnlockedBadgeDto[];
  lockedBadges: UnlockedBadgeDto[];
  availableTrainers: TrainerSummaryDto[];
}

export interface LeaderboardEntryDto {
  rank: number;
  previousRank?: number | null;
  rankDelta: number;
  userId: string;
  username: string;
  fullName: string;
  avatarTier: AvatarTier;
  currentStreak: number;
  weeklyXp: number;
  totalXp: number;
  symmetryScore: number;
  equippedBadge?: UnlockedBadgeDto | null;
  isCurrentUser: boolean;
}

export interface LeaderboardResponseDto {
  sortBy: string;
  weekStartUtc: string;
  currentUserIsPublic: boolean;
  currentUserRank?: number | null;
  currentUserRankDelta?: number | null;
  pointsToNextRank?: number | null;
  nextRivalName?: string | null;
  entries: LeaderboardEntryDto[];
}

export interface TrainerAthleteListItemDto {
  athleteId: string;
  username: string;
  fullName: string;
  visibilityMode: ProfileVisibility;
  accessSource: string;
  currentStreak: number;
  totalXp: number;
  sessionsLast30Days: number;
  averageTimerCompliance: number;
  symmetryScore: number;
  weakestMuscleGroup: string;
  lastWorkoutAtUtc?: string | null;
}

export interface TrainerAthleteDetailDto {
  athleteId: string;
  username: string;
  fullName: string;
  visibilityMode: ProfileVisibility;
  accessSource: string;
  avatarTier: AvatarTier;
  currentStreak: number;
  totalXp: number;
  sessionsLast30Days: number;
  averageTimerCompliance: number;
  symmetryScore: number;
  weakestMuscleGroup: string;
  diagnosticNote: string;
  radarAxes: RadarAxisDto[];
  activeQuests: PersonalQuestDto[];
  recentSessions: WorkoutSessionHistoryDto[];
}
