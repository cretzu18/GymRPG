using GymRPG.Application.DTOs.Gamification;
using GymRPG.Domain.Entities;
using GymRPG.Domain.Exceptions;

namespace GymRPG.Application.Services.Gamification;

public interface IXpCalculationService
{
    XpSessionCalculationResult CalculateSessionXp(
        IReadOnlyList<SetCalculationInput> sets,
        IReadOnlyDictionary<Guid, Exercise> exercisesById,
        IReadOnlyDictionary<(Guid ExerciseId, int SetOrder), double> previousSetVolumes,
        IReadOnlyDictionary<Guid, int>? targetRestByExerciseId = null);

    int CalculateLevel(int totalXp);
    double CalculateRadarScore(int level);
    double CalculateSymmetryIndex(IReadOnlyCollection<int> sixGroupLevels);
    XpPreviewResponse PreviewSetXp(XpPreviewRequest request);
}

public class XpCalculationService : IXpCalculationService
{
    public const double OverloadMultiplier = 1.15;
    public const double TimerMultiplier = 1.10;
    public const int TimerToleranceSec = 15;
    public const double TimedEquivalentWeightKg = 50.0;
    private const int MaxMuscleSessionXp = 1_000_000;

    public static double CalculateRawVolume(bool isTimed, double weightKg, int reps, int executionSec)
    {
        double safeWeight = double.IsFinite(weightKg) ? Math.Max(0.0, weightKg) : 0.0;
        int safeReps = Math.Max(0, reps);
        int safeExecSec = Math.Max(0, executionSec);

        return isTimed
            ? safeExecSec * Math.Max(TimedEquivalentWeightKg, safeWeight)
            : safeWeight * safeReps;
    }

    public XpSessionCalculationResult CalculateSessionXp(
        IReadOnlyList<SetCalculationInput> sets,
        IReadOnlyDictionary<Guid, Exercise> exercisesById,
        IReadOnlyDictionary<(Guid ExerciseId, int SetOrder), double> previousSetVolumes,
        IReadOnlyDictionary<Guid, int>? targetRestByExerciseId = null)
    {
        var rawDeltaByMuscle = new Dictionary<int, double>();
        for (int mg = 1; mg <= 6; mg++) rawDeltaByMuscle[mg] = 0.0;

        var primaryVolumeByMuscle = new Dictionary<int, double>();
        for (int mg = 1; mg <= 6; mg++) primaryVolumeByMuscle[mg] = 0.0;

        var setResults = new List<SetCalculationResult>(sets.Count);
        int timerCompliantSets = 0;
        int overloadPrCount = 0;
        double rawOverloadBonusXp = 0.0;
        double rawTimerBonusXp = 0.0;

        foreach (var set in sets)
        {
            if (!exercisesById.TryGetValue(set.ExerciseId, out var exercise))
                throw new ValidationException($"Exercițiul '{set.ExerciseId}' nu a fost găsit în catalog.");

            var rawVolume = CalculateRawVolume(exercise.IsTimed, set.WeightKg, set.Reps, set.ExecutionSec);

            bool isOverload = rawVolume > 0
                && previousSetVolumes.TryGetValue((set.ExerciseId, set.SetOrder), out var prevVol)
                && rawVolume > prevVol;
            double overloadBonus = isOverload ? OverloadMultiplier : 1.0;
            if (isOverload) overloadPrCount++;

            int targetRestSec = targetRestByExerciseId is not null
                && targetRestByExerciseId.TryGetValue(set.ExerciseId, out var customRest)
                && customRest > 0
                    ? customRest
                    : exercise.DefaultRestSec;

            bool isTimerCompliant = rawVolume > 0
                && Math.Abs(set.RestTakenSec - targetRestSec) <= TimerToleranceSec;
            double timerBonus = isTimerCompliant ? TimerMultiplier : 1.0;
            if (isTimerCompliant) timerCompliantSets++;

            double weightedVolume = rawVolume * overloadBonus * timerBonus;
            double baseXp = weightedVolume * exercise.EffortCoeff * 0.1;
            double weightSum = exercise.ExerciseMuscleGroups.Sum(m => m.ActivationWeight);
            double pureBaseXp = rawVolume * exercise.EffortCoeff * 0.1 * weightSum;
            if (isOverload) rawOverloadBonusXp += pureBaseXp * (OverloadMultiplier - 1.0);
            if (isTimerCompliant) rawTimerBonusXp += pureBaseXp * overloadBonus * (TimerMultiplier - 1.0);

            double totalSetXpDistributed = 0.0;
            foreach (var mapping in exercise.ExerciseMuscleGroups)
            {
                var share = baseXp * mapping.ActivationWeight;
                if (!rawDeltaByMuscle.ContainsKey(mapping.MuscleGroupId))
                    rawDeltaByMuscle[mapping.MuscleGroupId] = 0.0;

                rawDeltaByMuscle[mapping.MuscleGroupId] += share;
                totalSetXpDistributed += share;

                if (mapping.IsPrimary)
                {
                    if (!primaryVolumeByMuscle.ContainsKey(mapping.MuscleGroupId))
                        primaryVolumeByMuscle[mapping.MuscleGroupId] = 0.0;
                    primaryVolumeByMuscle[mapping.MuscleGroupId] += rawVolume;
                }
            }

            setResults.Add(new SetCalculationResult(
                set.ExerciseId,
                set.SetOrder,
                Math.Round(rawVolume, 2),
                isOverload,
                isTimerCompliant,
                Math.Round(totalSetXpDistributed, 2)));
        }

        var deltaXpByMuscle = rawDeltaByMuscle.ToDictionary(
            kvp => kvp.Key,
            kvp => double.IsFinite(kvp.Value)
                ? (int)Math.Clamp(Math.Floor(kvp.Value), 0, MaxMuscleSessionXp)
                : 0);

        int totalSessionXp = deltaXpByMuscle.Values.Sum();
        double timerCompliance = setResults.Count > 0
            ? Math.Round((timerCompliantSets / (double)setResults.Count) * 100.0, 1)
            : 0.0;

        return new XpSessionCalculationResult(
            setResults,
            deltaXpByMuscle,
            primaryVolumeByMuscle,
            totalSessionXp,
            timerCompliance,
            overloadPrCount,
            (int)Math.Floor(rawOverloadBonusXp),
            (int)Math.Floor(rawTimerBonusXp));
    }

    public int CalculateLevel(int totalXp)
    {
        if (totalXp <= 0) return 1;
        return (int)Math.Floor(Math.Pow(totalXp / 500.0, 2.0 / 3.0) + 1e-9) + 1;
    }

    public double CalculateRadarScore(int level)
    {
        return Math.Round(Math.Min(100.0, (level / 50.0) * 100.0), 2);
    }

    public double CalculateSymmetryIndex(IReadOnlyCollection<int> sixGroupLevels)
    {
        if (sixGroupLevels.Count == 0 || sixGroupLevels.All(l => l <= 1)) return 0.0;
        double mean = sixGroupLevels.Average();
        if (mean <= 0) return 0.0;

        double variance = sixGroupLevels.Average(l => Math.Pow(l - mean, 2));
        double stdDev = Math.Sqrt(variance);
        double sym = 100.0 * (1.0 - (stdDev / mean));
        return Math.Round(Math.Max(0.0, Math.Min(100.0, sym)), 1);
    }

    public XpPreviewResponse PreviewSetXp(XpPreviewRequest request)
    {
        double rawVol = CalculateRawVolume(request.IsTimed, request.WeightKg, request.Reps, request.ExecutionSec);

        double mult = (request.IncludeOverloadBonus ? OverloadMultiplier : 1.0)
                    * (request.IncludeTimerBonus ? TimerMultiplier : 1.0);

        double baseXp = rawVol * mult * request.EffortCoeff * 0.1;
        double primaryXp = Math.Round(baseXp * ExerciseMuscleGroup.PrimaryWeight, 1);
        double secondaryEach = Math.Round(baseXp * ExerciseMuscleGroup.SecondaryWeight, 1);
        double total = Math.Round(primaryXp + secondaryEach * Math.Max(0, request.SecondaryMuscleCount), 1);

        return new XpPreviewResponse(Math.Round(rawVol, 1), primaryXp, secondaryEach, total);
    }
}
