using GymRPG.Application.DTOs.Auth;
using GymRPG.Application.DTOs.Gamification;
using GymRPG.Application.DTOs.Workouts;
using GymRPG.Domain.Enums;

namespace GymRPG.Application.DTOs.Profile;

public record RadarAxisDto(
    int MuscleGroupId,
    string Code,
    string Name,
    int Level,
    int TotalXp,
    double CurrentScore,
    double Score30DaysAgo
);

public record PersonalQuestDto(
    Guid Id,
    string Title,
    string Description,
    string Type,
    int? MuscleGroupId,
    string? MuscleGroupName,
    double TargetValue,
    double CurrentProgress,
    double ProgressPercent,
    int XpReward,
    bool IsCompleted,
    DateTime? CompletedAtUtc,
    bool IsRewardClaimed = false,
    DateTime? ClaimedAtUtc = null,
    bool IsSystemWeekly = false,
    string? WeekKey = null,
    DateTime? ExpiresAtUtc = null
);

public record ClaimQuestRewardResponse(
    PersonalQuestDto Quest,
    CurrentUserDto User,
    int XpAwarded,
    bool AvatarTierUpgraded
);

public record CreatePersonalQuestRequest(
    string Title,
    string Description,
    QuestType Type,
    int? MuscleGroupId,
    double TargetValue,
    int XpReward = 200
);

public record TrainerSummaryDto(
    Guid Id,
    string Username,
    string FullName,
    string Email,
    bool IsAuthorized,
    DateTime? GrantedAtUtc
);

public record UpdateVisibilityRequest(ProfileVisibility VisibilityMode);

public record DashboardDto(
    CurrentUserDto User,
    string ActiveStrategy,
    int AverageLevel,
    double SymmetryScore,
    int SessionsLast30Days,
    double AverageTimerCompliance,
    int? CurrentWeeklyRank,
    int? PointsToNextRank,
    IReadOnlyList<PersonalQuestDto> Quests,
    IReadOnlyList<WorkoutTemplateDto> Templates,
    IReadOnlyList<WorkoutSessionHistoryDto> RecentSessions
);

public record ProfileDetailDto(
    CurrentUserDto User,
    string ActiveStrategy,
    double SymmetryScore,
    string WeakestMuscleGroup,
    IReadOnlyList<RadarAxisDto> RadarAxes,
    IReadOnlyList<UnlockedBadgeDto> UnlockedBadges,
    IReadOnlyList<UnlockedBadgeDto> LockedBadges,
    IReadOnlyList<TrainerSummaryDto> AvailableTrainers
);
