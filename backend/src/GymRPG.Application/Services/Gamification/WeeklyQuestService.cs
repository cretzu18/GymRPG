using System.Collections.Concurrent;
using System.Globalization;
using GymRPG.Application.Interfaces;
using GymRPG.Domain.Entities;
using GymRPG.Domain.Enums;

namespace GymRPG.Application.Services.Gamification;

public interface IWeeklyQuestService
{
    Task EnsureWeeklyQuestsForUserAsync(Guid userId, CancellationToken ct = default);
}

public class WeeklyQuestService : IWeeklyQuestService
{
    private static readonly ConcurrentDictionary<Guid, SemaphoreSlim> UserLocks = new();
    private readonly IUnitOfWork _uow;
    private readonly IGymRpgQueries _queries;

    public WeeklyQuestService(IUnitOfWork uow, IGymRpgQueries queries)
    {
        _uow = uow;
        _queries = queries;
    }

    public static (string WeekKey, DateTime ExpiresAtUtc) GetCurrentIsoWeekWindow(DateTime utcNow)
    {
        var utc = utcNow.Kind == DateTimeKind.Utc ? utcNow : utcNow.ToUniversalTime();
        int isoYear = ISOWeek.GetYear(utc);
        int isoWeek = ISOWeek.GetWeekOfYear(utc);
        string weekKey = $"{isoYear}-W{isoWeek:00}";

        int daysUntilNextMonday = ((int)DayOfWeek.Monday - (int)utc.DayOfWeek + 7) % 7;
        if (daysUntilNextMonday == 0)
            daysUntilNextMonday = 7;

        var expiresAtUtc = DateTime.SpecifyKind(utc.Date.AddDays(daysUntilNextMonday), DateTimeKind.Utc);
        return (weekKey, expiresAtUtc);
    }

    public async Task EnsureWeeklyQuestsForUserAsync(Guid userId, CancellationToken ct = default)
    {
        var userLock = UserLocks.GetOrAdd(userId, _ => new SemaphoreSlim(1, 1));
        await userLock.WaitAsync(ct);
        try
        {
            var now = DateTime.UtcNow;
            var (weekKey, expiresAtUtc) = GetCurrentIsoWeekWindow(now);

            var existingWeekly = await _uow.PersonalQuests.ListAsync(
                q => q.UserId == userId && q.IsSystemWeekly, ct);

            // Curățăm misiunile săptămânale din săptămâni trecute (păstrăm doar pe cele finalizate dar nerevendicate încă)
            var stale = existingWeekly
                .Where(q => q.WeekKey != weekKey && (!q.IsCompleted || q.IsRewardClaimed))
                .ToList();

            bool hasCurrentWeek = existingWeekly.Any(q => q.WeekKey == weekKey);

            if (stale.Count > 0)
            {
                _uow.PersonalQuests.RemoveRange(stale);
            }

            if (hasCurrentWeek)
            {
                if (stale.Count > 0)
                    await _uow.SaveChangesAsync(ct);
                return;
            }

            var progress = await _queries.GetUserMuscleProgressAsync(userId, track: false, ct);
            var weakest = progress
                .OrderBy(p => p.Level)
                .ThenBy(p => p.TotalXp)
                .FirstOrDefault();

            int weakestMuscleId = weakest?.MuscleGroupId ?? 3;
            string weakestMuscleName = weakest?.MuscleGroup?.Name ?? "Picioare";
            int weakestLevel = weakest?.Level ?? 1;
            int avgLevel = progress.Count > 0 ? (int)Math.Round(progress.Average(p => p.Level)) : 1;

            // Ținte adaptate dinamic la nivelul curent al sportivului
            double weakestTargetKg = Math.Clamp(Math.Round((1500 + weakestLevel * 300) / 100.0) * 100, 1500, 6000);
            double totalVolumeTargetKg = Math.Clamp(Math.Round((4000 + avgLevel * 600) / 500.0) * 500, 4000, 15000);

            var weeklyQuests = new List<PersonalQuest>
            {
                new()
                {
                    UserId = userId,
                    Title = $"Echilibru săptămânal: {weakestMuscleName}",
                    Description = $"Acumulează {weakestTargetKg:N0} kg volum pe grupa cea mai slabă din Radar ({weakestMuscleName}) săptămâna aceasta.",
                    Type = QuestType.Volume,
                    MuscleGroupId = weakestMuscleId,
                    TargetValue = weakestTargetKg,
                    CurrentProgress = 0,
                    XpReward = 300,
                    IsCompleted = false,
                    IsRewardClaimed = false,
                    IsSystemWeekly = true,
                    WeekKey = weekKey,
                    ExpiresAtUtc = expiresAtUtc,
                    CreatedAtUtc = now
                },
                new()
                {
                    UserId = userId,
                    Title = "Disciplină de fier pe cronometru",
                    Description = "Finalizează cel puțin o sesiune cu ≥85% respectare a pauzelor recomandate.",
                    Type = QuestType.Timer,
                    MuscleGroupId = null,
                    TargetValue = 85,
                    CurrentProgress = 0,
                    XpReward = 200,
                    IsCompleted = false,
                    IsRewardClaimed = false,
                    IsSystemWeekly = true,
                    WeekKey = weekKey,
                    ExpiresAtUtc = expiresAtUtc,
                    CreatedAtUtc = now
                },
                new()
                {
                    UserId = userId,
                    Title = "Forță constantă săptămânală",
                    Description = $"Ridică {totalVolumeTargetKg:N0} kg volum total cumulat la toate grupele musculare săptămâna aceasta.",
                    Type = QuestType.Volume,
                    MuscleGroupId = null,
                    TargetValue = totalVolumeTargetKg,
                    CurrentProgress = 0,
                    XpReward = 250,
                    IsCompleted = false,
                    IsRewardClaimed = false,
                    IsSystemWeekly = true,
                    WeekKey = weekKey,
                    ExpiresAtUtc = expiresAtUtc,
                    CreatedAtUtc = now
                }
            };

            await _uow.PersonalQuests.AddRangeAsync(weeklyQuests, ct);
            await _uow.SaveChangesAsync(ct);
        }
        finally
        {
            userLock.Release();
        }
    }
}
