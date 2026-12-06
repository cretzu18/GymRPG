using GymRPG.Application.DTOs.Leaderboard;
using GymRPG.Application.Interfaces;
using GymRPG.Application.Services.Gamification;
using GymRPG.Domain.Enums;

namespace GymRPG.Application.Services;

public interface ILeaderboardService
{
    Task<LeaderboardResponseDto> GetLeaderboardAsync(Guid currentUserId, string sortBy = "xp", CancellationToken ct = default);
}

public class LeaderboardService : ILeaderboardService
{
    private readonly IUnitOfWork _uow;
    private readonly IGymRpgQueries _queries;
    private readonly IXpCalculationService _xpService;

    public LeaderboardService(IUnitOfWork uow, IGymRpgQueries queries, IXpCalculationService xpService)
    {
        _uow = uow;
        _queries = queries;
        _xpService = xpService;
    }

    public async Task<LeaderboardResponseDto> GetLeaderboardAsync(Guid currentUserId, string sortBy = "xp", CancellationToken ct = default)
    {
        var currentUser = await _uow.Users.GetByIdAsync(currentUserId, ct);
        bool currentUserIsPublic = currentUser?.VisibilityMode == ProfileVisibility.Public;

        var weekStartUtc = DateTime.UtcNow.AddDays(-7);
        var publicAthletes = await _queries.GetPublicAthletesWithProgressAndBadgesAsync(ct);
        var userIds = publicAthletes.Select(a => a.Id).ToList();

        var weeklyXpByUser = await _queries.GetWeeklyXpByUserIdsAsync(userIds, weekStartUtc, ct);
        var rankShiftsByUser = await _queries.GetLatestRankShiftsAsync(userIds, weekStartUtc, ct);

        var normalizedSort = sortBy?.Trim().ToLowerInvariant() == "symmetry" ? "symmetry" : "xp";

        var enriched = publicAthletes.Select(u =>
        {
            int weeklyXp = weeklyXpByUser.GetValueOrDefault(u.Id, 0);
            double symmetry = _xpService.CalculateSymmetryIndex(u.MuscleProgress.Select(p => p.Level).ToList());
            var equippedUb = u.UserBadges.FirstOrDefault(b => b.IsEquipped) ?? u.UserBadges.OrderByDescending(b => b.UnlockedAtUtc).FirstOrDefault();
            var equippedBadge = equippedUb is not null
                ? DomainMappers.MapBadge(equippedUb.Badge, equippedUb.IsEquipped, equippedUb.UnlockedAtUtc)
                : null;
            rankShiftsByUser.TryGetValue(u.Id, out var shift);

            return new
            {
                User = u,
                WeeklyXp = weeklyXp,
                Symmetry = symmetry,
                EquippedBadge = equippedBadge,
                Shift = shift
            };
        });

        var ordered = normalizedSort == "symmetry"
            ? enriched.OrderByDescending(x => x.Symmetry).ThenByDescending(x => x.WeeklyXp).ToList()
            : enriched.OrderByDescending(x => x.WeeklyXp).ThenByDescending(x => x.User.TotalXp).ToList();

        var entries = ordered.Select((item, idx) =>
        {
            int rank = idx + 1;
            int? prevRank = normalizedSort == "xp" ? item.Shift?.RankBefore : null;
            int rankDelta = prevRank.HasValue ? prevRank.Value - rank : 0;

            return new LeaderboardEntryDto(
                rank,
                prevRank,
                rankDelta,
                item.User.Id,
                item.User.Username,
                item.User.FullName,
                item.User.AvatarTier.ToString(),
                item.User.CurrentStreak,
                item.WeeklyXp,
                item.User.TotalXp,
                item.Symmetry,
                item.EquippedBadge,
                item.User.Id == currentUserId);
        }).ToList();

        var meIdx = entries.FindIndex(e => e.IsCurrentUser);
        int? myRank = meIdx >= 0 ? entries[meIdx].Rank : null;
        int? myDelta = meIdx >= 0 ? entries[meIdx].RankDelta : null;
        int? pointsToNext = null;
        string? nextRivalName = null;

        if (meIdx > 0 && normalizedSort == "xp")
        {
            var above = entries[meIdx - 1];
            pointsToNext = Math.Max(0, above.WeeklyXp - entries[meIdx].WeeklyXp + 1);
            nextRivalName = above.FullName;
        }

        return new LeaderboardResponseDto(
            normalizedSort,
            weekStartUtc,
            currentUserIsPublic,
            myRank,
            myDelta,
            pointsToNext,
            nextRivalName,
            entries);
    }
}
