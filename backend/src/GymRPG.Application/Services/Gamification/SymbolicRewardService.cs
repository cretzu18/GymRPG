using GymRPG.Domain.Entities;
using GymRPG.Domain.Enums;

namespace GymRPG.Application.Services.Gamification;

public interface ISymbolicRewardService
{
    IReadOnlyList<SymbolicBadge> EvaluateNewBadges(
        User user,
        double sessionTimerCompliance,
        IReadOnlyDictionary<int, double> sessionVolumeByPrimaryMuscle,
        double symmetryScore,
        IReadOnlyCollection<SymbolicBadge> allBadges,
        IReadOnlySet<Guid> ownedBadgeIds);

    AvatarTier EvaluateAvatarTier(User user);
}

public class SymbolicRewardService : ISymbolicRewardService
{
    public IReadOnlyList<SymbolicBadge> EvaluateNewBadges(
        User user,
        double sessionTimerCompliance,
        IReadOnlyDictionary<int, double> sessionVolumeByPrimaryMuscle,
        double symmetryScore,
        IReadOnlyCollection<SymbolicBadge> allBadges,
        IReadOnlySet<Guid> ownedBadgeIds)
    {
        var newlyUnlocked = new List<SymbolicBadge>();

        foreach (var badge in allBadges)
        {
            if (ownedBadgeIds.Contains(badge.Id))
                continue;

            bool qualifies = badge.Category switch
            {
                BadgeCategory.MuscleTier => badge.MuscleGroupId.HasValue
                    && sessionVolumeByPrimaryMuscle.TryGetValue(badge.MuscleGroupId.Value, out var vol)
                    && vol >= badge.ThresholdValue,
                BadgeCategory.Timer => sessionTimerCompliance >= badge.ThresholdValue,
                BadgeCategory.Symmetry => symmetryScore >= badge.ThresholdValue,
                BadgeCategory.Streak => user.CurrentStreak >= badge.ThresholdValue,
                _ => false
            };

            if (qualifies)
                newlyUnlocked.Add(badge);
        }

        return newlyUnlocked;
    }

    public AvatarTier EvaluateAvatarTier(User user)
    {
        var computed = user.CurrentStreak >= 8 || user.TotalXp >= 150_000
            ? AvatarTier.GoldSpartanAura
            : user.CurrentStreak >= 4 || user.TotalXp >= 80_000
                ? AvatarTier.SilverAthlete
                : AvatarTier.NoviceBorder;

        return computed > user.AvatarTier ? computed : user.AvatarTier;
    }
}
