using GymRPG.Application.DTOs.Gamification;
using GymRPG.Domain.Entities;
using GymRPG.Domain.Enums;
using GymRPG.Domain.Exceptions;

namespace GymRPG.Application.Services.Gamification;

public record GamificationContext(
    User User,
    WorkoutSession CompletedSession,
    IReadOnlyDictionary<int, double> SessionVolumeByPrimaryMuscle,
    double NewSymmetryScore,
    IList<PersonalQuest> ActiveQuests,
    int? RankBefore,
    int? RankAfter,
    int WeeklyXpAfter,
    int? SymmetryRankAfter,
    int? PointsToNextRank,
    string? NextRivalName,
    DateTime? LastSessionCompletedAtUtc = null
);

public interface IGamificationStrategy
{
    string StrategyName { get; }
    bool Supports(ProfileVisibility visibility);
    StrategyExecutionResult Apply(GamificationContext context);
}

public class SelfGamificationStrategy : IGamificationStrategy
{
    public string StrategyName => "SelfGamification";

    public bool Supports(ProfileVisibility visibility)
        => visibility is ProfileVisibility.Private or ProfileVisibility.TrainersOnly;

    public StrategyExecutionResult Apply(GamificationContext context)
    {
        var (completedQuests, questBonusXp) = UpdateStreakAndQuests(context);
        return new StrategyExecutionResult(StrategyName, completedQuests, questBonusXp, null);
    }

    internal static int ComputeNextStreak(int currentStreak, DateTime? lastSessionCompletedAtUtc, DateTime completedAtUtc)
    {
        if (!lastSessionCompletedAtUtc.HasValue)
            return 1;
        if (lastSessionCompletedAtUtc.Value.Date == completedAtUtc.Date)
            return Math.Max(1, currentStreak);
        if ((completedAtUtc - lastSessionCompletedAtUtc.Value).TotalDays > 7.0)
            return 1;
        return currentStreak + 1;
    }

    internal static int PreviewQuestBonusXp(
        int currentStreak,
        DateTime? lastSessionCompletedAtUtc,
        DateTime completedAtUtc,
        IEnumerable<PersonalQuest> activeQuests,
        double sessionTimerCompliance,
        IReadOnlyDictionary<int, double> sessionVolumeByPrimaryMuscle)
    {
        int nextStreak = ComputeNextStreak(currentStreak, lastSessionCompletedAtUtc, completedAtUtc);
        int bonusXp = 0;

        foreach (var quest in activeQuests.Where(q => !q.IsCompleted))
        {
            double projectedProgress = quest.Type switch
            {
                QuestType.Volume => Math.Round(
                    quest.CurrentProgress + (quest.MuscleGroupId.HasValue
                        ? (sessionVolumeByPrimaryMuscle.TryGetValue(quest.MuscleGroupId.Value, out var v) ? v : 0)
                        : sessionVolumeByPrimaryMuscle.Values.Sum()), 1),
                QuestType.Timer => Math.Max(quest.CurrentProgress, sessionTimerCompliance),
                QuestType.Streak => nextStreak,
                _ => quest.CurrentProgress
            };

            if (projectedProgress >= quest.TargetValue)
                bonusXp += quest.XpReward;
        }

        return bonusXp;
    }

    internal static (List<CompletedQuestDto> Completed, int BonusXp) UpdateStreakAndQuests(GamificationContext context)
    {
        var user = context.User;
        user.CurrentStreak = ComputeNextStreak(user.CurrentStreak, context.LastSessionCompletedAtUtc, context.CompletedSession.CompletedAtUtc);

        if (user.CurrentStreak > user.BestStreak)
            user.BestStreak = user.CurrentStreak;

        var completed = new List<CompletedQuestDto>();
        int bonusXp = 0;

        foreach (var quest in context.ActiveQuests.Where(q => !q.IsCompleted))
        {
            switch (quest.Type)
            {
                case QuestType.Volume:
                    double addedVolume = quest.MuscleGroupId.HasValue
                        ? (context.SessionVolumeByPrimaryMuscle.TryGetValue(quest.MuscleGroupId.Value, out var v) ? v : 0)
                        : context.SessionVolumeByPrimaryMuscle.Values.Sum();
                    quest.CurrentProgress = Math.Round(quest.CurrentProgress + addedVolume, 1);
                    break;
                case QuestType.Timer:
                    quest.CurrentProgress = Math.Max(quest.CurrentProgress, context.CompletedSession.TimerCompliance);
                    break;
                case QuestType.Streak:
                    quest.CurrentProgress = user.CurrentStreak;
                    break;
            }

            if (quest.CurrentProgress >= quest.TargetValue)
            {
                quest.CurrentProgress = quest.TargetValue;
                quest.IsCompleted = true;
                quest.CompletedAtUtc = DateTime.UtcNow;
                bonusXp += quest.XpReward;
                completed.Add(new CompletedQuestDto(quest.Id, quest.Title, quest.XpReward));
            }
        }

        return (completed, bonusXp);
    }
}

public class CompetitiveGamificationStrategy : IGamificationStrategy
{
    public string StrategyName => "CompetitiveGamification";

    public bool Supports(ProfileVisibility visibility)
        => visibility == ProfileVisibility.Public;

    public StrategyExecutionResult Apply(GamificationContext context)
    {
        var (completedQuests, questBonusXp) = SelfGamificationStrategy.UpdateStreakAndQuests(context);

        int rankDelta = context.RankBefore.HasValue && context.RankAfter.HasValue
            ? context.RankBefore.Value - context.RankAfter.Value
            : 0;

        string? banner = null;
        if (context.RankAfter.HasValue)
        {
            if (rankDelta > 0)
            {
                var podiumNote = context.RankAfter.Value <= 3 ? " (pe podium!)" : "";
                banner = $"Ai urcat de pe locul #{context.RankBefore} pe locul #{context.RankAfter}{podiumNote}";
            }
            else if (context.RankAfter.Value == 1)
            {
                banner = "Ești liderul clasamentului săptămânal (#1)!";
            }
            else if (context.PointsToNextRank.HasValue && context.PointsToNextRank.Value > 0)
            {
                banner = $"Locul #{context.RankAfter} — mai ai {context.PointsToNextRank} XP până la #{context.RankAfter - 1}.";
            }
        }

        var shift = new LeaderboardShiftDto(
            context.RankBefore,
            context.RankAfter,
            rankDelta,
            context.WeeklyXpAfter,
            context.NewSymmetryScore,
            context.SymmetryRankAfter,
            context.PointsToNextRank,
            context.NextRivalName,
            banner);

        return new StrategyExecutionResult(StrategyName, completedQuests, questBonusXp, shift);
    }
}

public interface IGamificationStrategyResolver
{
    IGamificationStrategy Resolve(ProfileVisibility visibility);
}

public class GamificationStrategyResolver : IGamificationStrategyResolver
{
    private readonly IEnumerable<IGamificationStrategy> _strategies;

    public GamificationStrategyResolver(IEnumerable<IGamificationStrategy> strategies)
    {
        _strategies = strategies;
    }

    public IGamificationStrategy Resolve(ProfileVisibility visibility)
        => _strategies.FirstOrDefault(s => s.Supports(visibility))
            ?? throw new ValidationException($"Modul de vizibilitate '{visibility}' nu este suportat.");
}
