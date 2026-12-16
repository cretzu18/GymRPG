using System.Text.Json;
using GymRPG.Application.DTOs.Exercises;
using GymRPG.Application.DTOs.Gamification;
using GymRPG.Application.DTOs.Profile;
using GymRPG.Application.DTOs.Workouts;
using GymRPG.Application.Services.Gamification;
using GymRPG.Domain.Entities;

namespace GymRPG.Application.Services;

internal static class DomainMappers
{
    private static readonly JsonSerializerOptions PlannedSetsJsonOptions = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
        PropertyNameCaseInsensitive = true
    };

    public static string? SerializePlannedSets(IReadOnlyList<TemplatePlannedSetDto>? plannedSets)
    {
        if (plannedSets is null || plannedSets.Count == 0)
            return null;
        return JsonSerializer.Serialize(plannedSets, PlannedSetsJsonOptions);
    }

    public static IReadOnlyList<TemplatePlannedSetDto> DeserializePlannedSets(string? json)
    {
        if (string.IsNullOrWhiteSpace(json))
            return Array.Empty<TemplatePlannedSetDto>();
        try
        {
            var list = JsonSerializer.Deserialize<List<TemplatePlannedSetDto>>(json, PlannedSetsJsonOptions);
            if (list is null || list.Count == 0)
                return Array.Empty<TemplatePlannedSetDto>();
            return list.OrderBy(s => s.SetOrder).ToList();
        }
        catch
        {
            return Array.Empty<TemplatePlannedSetDto>();
        }
    }

    public static List<ExerciseMuscleMappingDto> MapMuscleMappings(IEnumerable<ExerciseMuscleGroup> mappings)
        => mappings
            .OrderByDescending(m => m.IsPrimary)
            .ThenBy(m => m.MuscleGroupId)
            .Select(m => new ExerciseMuscleMappingDto(
                m.MuscleGroupId,
                m.MuscleGroup?.Code ?? string.Empty,
                m.MuscleGroup?.Name ?? string.Empty,
                m.MuscleGroup?.SvgZoneCode ?? string.Empty,
                m.IsPrimary,
                m.ActivationWeight))
            .ToList();

    public static ExerciseDto MapExercise(Exercise e) => new(
        e.Id,
        e.Name,
        e.Description,
        e.EffortCoeff,
        e.DefaultRestSec,
        e.IsTimed,
        e.SvgMapKey,
        e.IsActive,
        MapMuscleMappings(e.ExerciseMuscleGroups));

    public static WorkoutTemplateDto MapTemplate(WorkoutTemplate t) => new(
        t.Id,
        t.Name,
        t.Description,
        t.Exercises
            .OrderBy(te => te.SortOrder)
            .Select(te => new TemplateExerciseDto(
                te.Id,
                te.ExerciseId,
                te.Exercise.Name,
                te.SortOrder,
                te.TargetSets,
                te.TargetReps,
                te.RestSec,
                te.Exercise.EffortCoeff,
                te.Exercise.IsTimed,
                te.Exercise.SvgMapKey,
                MapMuscleMappings(te.Exercise.ExerciseMuscleGroups),
                DeserializePlannedSets(te.PlannedSetsJson)))
            .ToList());

    public static PersonalQuestDto MapQuest(PersonalQuest q) => new(
        q.Id,
        q.Title,
        q.Description,
        q.Type.ToString(),
        q.MuscleGroupId,
        q.MuscleGroup?.Name,
        q.TargetValue,
        q.CurrentProgress,
        q.TargetValue > 0 ? Math.Min(100.0, Math.Round((q.CurrentProgress / q.TargetValue) * 100.0, 1)) : 0.0,
        q.XpReward,
        q.IsCompleted,
        q.CompletedAtUtc,
        q.IsRewardClaimed,
        q.ClaimedAtUtc,
        q.IsSystemWeekly,
        q.WeekKey,
        q.ExpiresAtUtc);

    public static UnlockedBadgeDto MapBadge(SymbolicBadge b, bool isEquipped, DateTime? unlockedAtUtc) => new(
        b.Id,
        b.Code,
        b.Name,
        b.Description,
        b.Category.ToString(),
        b.Tier,
        b.SvgIconKey,
        b.AuraColorHex,
        isEquipped,
        unlockedAtUtc);

    public static WorkoutSessionHistoryDto MapSessionHistory(WorkoutSession s) => new(
        s.Id,
        s.Name,
        s.CompletedAtUtc,
        s.ActiveDurationSec,
        s.TimerCompliance,
        s.XpEarned,
        s.SymmetrySnapshot,
        s.Sets.Count,
        s.Sets.Count(x => x.IsPrOverload),
        s.RankBefore,
        s.RankAfter,
        Math.Round(s.Sets.Sum(x => XpCalculationService.CalculateRawVolume(
            x.Exercise?.IsTimed ?? false, x.WeightKg, x.Reps, x.ExecutionSec)), 0));

    public static List<RadarAxisDto> BuildRadarAxes(
        IReadOnlyList<UserMuscleProgress> progress,
        IReadOnlyList<WorkoutSession> sessionsLast30Days,
        IXpCalculationService xpService)
    {
        var xpGainedLast30Days = new Dictionary<int, double>();
        for (int mg = 1; mg <= 6; mg++) xpGainedLast30Days[mg] = 0.0;

        foreach (var session in sessionsLast30Days)
        {
            foreach (var set in session.Sets)
            {
                if (set.Exercise?.ExerciseMuscleGroups is null || set.Exercise.ExerciseMuscleGroups.Count == 0)
                    continue;

                double totalWeight = set.Exercise.ExerciseMuscleGroups.Sum(m => m.ActivationWeight);
                if (totalWeight <= 0) continue;

                foreach (var mapping in set.Exercise.ExerciseMuscleGroups)
                {
                    double share = set.XpAwardedSnapshot * (mapping.ActivationWeight / totalWeight);
                    if (xpGainedLast30Days.ContainsKey(mapping.MuscleGroupId))
                        xpGainedLast30Days[mapping.MuscleGroupId] += share;
                }
            }
        }

        return progress
            .OrderBy(p => p.MuscleGroupId)
            .Select(p =>
            {
                int gained = (int)Math.Floor(xpGainedLast30Days.GetValueOrDefault(p.MuscleGroupId, 0.0));
                int xp30DaysAgo = Math.Max(0, p.TotalXp - gained);

                int level30DaysAgo = xpService.CalculateLevel(xp30DaysAgo);
                double score30DaysAgo = xpService.CalculateRadarScore(level30DaysAgo);

                return new RadarAxisDto(
                    p.MuscleGroupId,
                    p.MuscleGroup?.Code ?? $"MG{p.MuscleGroupId}",
                    p.MuscleGroup?.Name ?? $"Grupa {p.MuscleGroupId}",
                    p.Level,
                    p.TotalXp,
                    p.RadarScore,
                    score30DaysAgo);
            })
            .ToList();
    }
}
