using GymRPG.Application.DTOs.Gamification;

namespace GymRPG.Application.DTOs.Leaderboard;

public record LeaderboardEntryDto(
    int Rank,
    int? PreviousRank,
    int RankDelta,
    Guid UserId,
    string Username,
    string FullName,
    string AvatarTier,
    int CurrentStreak,
    int WeeklyXp,
    int TotalXp,
    double SymmetryScore,
    UnlockedBadgeDto? EquippedBadge,
    bool IsCurrentUser
);

public record LeaderboardResponseDto(
    string SortBy,
    DateTime WeekStartUtc,
    bool CurrentUserIsPublic,
    int? CurrentUserRank,
    int? CurrentUserRankDelta,
    int? PointsToNextRank,
    string? NextRivalName,
    IReadOnlyList<LeaderboardEntryDto> Entries
);
