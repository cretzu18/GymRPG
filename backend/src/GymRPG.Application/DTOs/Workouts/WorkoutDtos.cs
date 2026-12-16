using GymRPG.Application.DTOs.Exercises;
using GymRPG.Application.DTOs.Gamification;

namespace GymRPG.Application.DTOs.Workouts;

public record TemplatePlannedSetDto(
    int SetOrder,
    double WeightKg,
    int Reps
);

public record TemplateExerciseDto(
    Guid Id,
    Guid ExerciseId,
    string ExerciseName,
    int SortOrder,
    int TargetSets,
    int TargetReps,
    int RestSec,
    double EffortCoeff,
    bool IsTimed,
    string SvgMapKey,
    IReadOnlyList<ExerciseMuscleMappingDto> MuscleGroups,
    IReadOnlyList<TemplatePlannedSetDto> PlannedSets
);

public record WorkoutTemplateDto(
    Guid Id,
    string Name,
    string Description,
    IReadOnlyList<TemplateExerciseDto> Exercises
);

public record CreateTemplateExerciseRequest(
    Guid ExerciseId,
    int TargetSets,
    int TargetReps,
    int RestSec,
    IReadOnlyList<TemplatePlannedSetDto>? PlannedSets = null
);

public record CreateWorkoutTemplateRequest(
    string Name,
    string Description,
    IReadOnlyList<CreateTemplateExerciseRequest> Exercises
);

public record PreviousSetDto(
    int SetOrder,
    double WeightKg,
    int Reps,
    int ExecutionSec,
    double Volume
);

public record PreparedTemplateExerciseDto(
    Guid ExerciseId,
    string ExerciseName,
    string Description,
    int SortOrder,
    int TargetSets,
    int TargetReps,
    int RestSec,
    double EffortCoeff,
    bool IsTimed,
    string SvgMapKey,
    IReadOnlyList<ExerciseMuscleMappingDto> MuscleGroups,
    IReadOnlyList<PreviousSetDto> PreviousSets,
    IReadOnlyList<TemplatePlannedSetDto> PlannedSets
);

public record PreparedWorkoutDto(
    Guid TemplateId,
    string TemplateName,
    string Description,
    IReadOnlyList<PreparedTemplateExerciseDto> Exercises
);

public record CompleteWorkoutSetRequest(
    Guid ExerciseId,
    int SetOrder,
    double WeightKg,
    int Reps,
    int ExecutionSec,
    int RestTakenSec
);

public record CompleteWorkoutRequest(
    Guid? TemplateId,
    string Name,
    DateTime StartedAtUtc,
    int ActiveDurationSec,
    IReadOnlyList<CompleteWorkoutSetRequest> Sets
);

public record WorkoutSummaryDto(
    Guid SessionId,
    string SessionName,
    int TotalXpEarned,
    int QuestBonusXp,
    int UserTotalXp,
    int CurrentStreak,
    string AvatarTier,
    bool AvatarTierUpgraded,
    double TimerCompliancePercent,
    int OverloadPrCount,
    double SymmetryScore,
    string StrategyName,
    IReadOnlyList<MuscleXpDeltaDto> MuscleDeltas,
    IReadOnlyList<CompletedQuestDto> CompletedQuests,
    IReadOnlyList<UnlockedBadgeDto> NewlyUnlockedBadges,
    LeaderboardShiftDto? LeaderboardShift,
    int OverloadBonusXp = 0,
    int TimerBonusXp = 0
);

public record WorkoutSessionHistoryDto(
    Guid Id,
    string Name,
    DateTime CompletedAtUtc,
    int ActiveDurationSec,
    double TimerCompliance,
    int XpEarned,
    double SymmetrySnapshot,
    int SetsCount,
    int PrCount,
    int? RankBefore,
    int? RankAfter,
    double TotalVolumeKg = 0
);
