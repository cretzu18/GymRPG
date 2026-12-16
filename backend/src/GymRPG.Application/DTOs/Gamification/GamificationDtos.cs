namespace GymRPG.Application.DTOs.Gamification;

public record SetCalculationInput(
    Guid ExerciseId,
    int SetOrder,
    double WeightKg,
    int Reps,
    int ExecutionSec,
    int RestTakenSec
);

public record SetCalculationResult(
    Guid ExerciseId,
    int SetOrder,
    double RawVolume,
    bool IsPrOverload,
    bool IsTimerCompliant,
    double XpAwarded
);

public record MuscleXpDeltaDto(
    int MuscleGroupId,
    string Code,
    string Name,
    string SvgZoneCode,
    int DeltaXp,
    int PreviousLevel,
    int NewLevel,
    int TotalXp,
    double RadarScore,
    bool LeveledUp
);

public record XpSessionCalculationResult(
    IReadOnlyList<SetCalculationResult> Sets,
    IReadOnlyDictionary<int, int> DeltaXpByMuscleGroup,
    IReadOnlyDictionary<int, double> SessionVolumeByPrimaryMuscle,
    int TotalSessionXp,
    double TimerCompliancePercent,
    int OverloadPrCount,
    int OverloadBonusXp = 0,
    int TimerBonusXp = 0
);

public record UnlockedBadgeDto(
    Guid BadgeId,
    string Code,
    string Name,
    string Description,
    string Category,
    int Tier,
    string SvgIconKey,
    string AuraColorHex,
    bool IsEquipped,
    DateTime? UnlockedAtUtc
);

public record CompletedQuestDto(
    Guid QuestId,
    string Title,
    int XpReward
);

public record LeaderboardShiftDto(
    int? RankBefore,
    int? RankAfter,
    int RankDelta,
    int WeeklyXp,
    double SymmetryScore,
    int? SymmetryRank,
    int? PointsToNextRank,
    string? NextRivalName,
    string? BannerMessage
);

public record StrategyExecutionResult(
    string StrategyName,
    IReadOnlyList<CompletedQuestDto> CompletedQuests,
    int QuestBonusXp,
    LeaderboardShiftDto? LeaderboardShift
);

public record XpPreviewRequest(
    double EffortCoeff,
    double WeightKg,
    int Reps,
    bool IsTimed,
    int ExecutionSec,
    int SecondaryMuscleCount,
    bool IncludeOverloadBonus = false,
    bool IncludeTimerBonus = true
);

public record XpPreviewResponse(
    double RawVolume,
    double PrimaryMuscleXp,
    double SecondaryMuscleXpEach,
    double TotalXpAllMuscles
);
