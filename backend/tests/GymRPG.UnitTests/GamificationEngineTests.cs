using GymRPG.Application.DTOs.Gamification;
using GymRPG.Application.Services.Gamification;
using GymRPG.Domain.Entities;
using GymRPG.Domain.Enums;
using GymRPG.Domain.Exceptions;

namespace GymRPG.UnitTests;

public class GamificationEngineTests
{
    private readonly XpCalculationService _xpService = new();
    private readonly SymbolicRewardService _rewardService = new();
    private readonly ProfilePrivacyGuard _privacyGuard = new();

    [Fact]
    public void CalculateSessionXp_AppliesPrimarySecondaryWeightsAndBonusesAccurately()
    {
        var exId = Guid.NewGuid();
        var bench = new Exercise
        {
            Id = exId,
            Name = "Bench Press",
            EffortCoeff = 1.2,
            DefaultRestSec = 90,
            IsTimed = false,
            ExerciseMuscleGroups = new List<ExerciseMuscleGroup>
            {
                new() { ExerciseId = exId, MuscleGroupId = 1, IsPrimary = true },  // Chest 1.0
                new() { ExerciseId = exId, MuscleGroupId = 5, IsPrimary = false }  // Arms 0.4
            }
        };

        // Set 1: 80kg x 10 = 800, prev = 750 (overload +15%), rest = 85s (within 90+-15 -> timer +10%)
        // Weighted = 800 * 1.15 * 1.10 = 1012; BaseXP = 1012 * 1.2 * 0.1 = 121.44
        // Chest += 121.44 -> floor 121; Arms += 48.576 -> floor 48
        var inputs = new List<SetCalculationInput>
        {
            new(exId, 1, 80, 10, 35, 85)
        };
        var prevVolumes = new Dictionary<(Guid, int), double> { [(exId, 1)] = 750 };

        var result = _xpService.CalculateSessionXp(inputs, new Dictionary<Guid, Exercise> { [exId] = bench }, prevVolumes);

        Assert.Equal(1, result.OverloadPrCount);
        Assert.Equal(100.0, result.TimerCompliancePercent);
        Assert.Equal(121, result.DeltaXpByMuscleGroup[1]);
        Assert.Equal(48, result.DeltaXpByMuscleGroup[5]);
        Assert.Equal(169, result.TotalSessionXp);
        Assert.True(result.Sets[0].IsPrOverload);
        Assert.True(result.Sets[0].IsTimerCompliant);
    }

    [Fact]
    public void CalculateSessionXp_TimedExercise_UsesExecutionSecondsAndEquivalentWeight()
    {
        var exId = Guid.NewGuid();
        var plank = new Exercise
        {
            Id = exId,
            Name = "Plank",
            EffortCoeff = 1.0,
            DefaultRestSec = 60,
            IsTimed = true,
            ExerciseMuscleGroups = new List<ExerciseMuscleGroup>
            {
                new() { ExerciseId = exId, MuscleGroupId = 6, IsPrimary = true }
            }
        };

        // 60 sec * 50 kg = 3000 raw, rest 100s (outside 60+-15 -> no timer bonus)
        // BaseXP = 3000 * 1.0 * 0.1 = 300
        var inputs = new List<SetCalculationInput> { new(exId, 1, 0, 1, 60, 100) };
        var result = _xpService.CalculateSessionXp(inputs, new Dictionary<Guid, Exercise> { [exId] = plank }, new Dictionary<(Guid, int), double>());

        Assert.Equal(0.0, result.TimerCompliancePercent);
        Assert.Equal(300, result.DeltaXpByMuscleGroup[6]);
    }

    [Fact]
    public void LevelAndSymmetryFormulas_MatchDesignReportSpecification()
    {
        Assert.Equal(1, _xpService.CalculateLevel(0));
        Assert.Equal(2, _xpService.CalculateLevel(500));   // floor((500/500)^(2/3)) + 1 = 2
        Assert.Equal(5, _xpService.CalculateLevel(4000));  // floor((8)^(2/3)) + 1 = 4 + 1 = 5

        Assert.Equal(100.0, _xpService.CalculateSymmetryIndex(new[] { 10, 10, 10, 10, 10, 10 }));
        double asym = _xpService.CalculateSymmetryIndex(new[] { 16, 15, 14, 10, 4, 3 });
        Assert.InRange(asym, 40.0, 60.0);
    }

    [Fact]
    public void SymbolicRewardService_UnlocksQualifyingBadgesAndUpgradesAvatarTier()
    {
        var user = new User { CurrentStreak = 8, TotalXp = 60_000, AvatarTier = AvatarTier.NoviceBorder };
        var b1 = new SymbolicBadge { Id = Guid.NewGuid(), Code = "CHEST_1", Category = BadgeCategory.MuscleTier, MuscleGroupId = 1, ThresholdValue = 2500 };
        var b2 = new SymbolicBadge { Id = Guid.NewGuid(), Code = "TIMER_90", Category = BadgeCategory.Timer, ThresholdValue = 90 };
        var b3 = new SymbolicBadge { Id = Guid.NewGuid(), Code = "SYM_90", Category = BadgeCategory.Symmetry, ThresholdValue = 90 };
        var b4 = new SymbolicBadge { Id = Guid.NewGuid(), Code = "STREAK_8", Category = BadgeCategory.Streak, ThresholdValue = 8 };

        var unlocked = _rewardService.EvaluateNewBadges(
            user,
            sessionTimerCompliance: 92.0,
            sessionVolumeByPrimaryMuscle: new Dictionary<int, double> { [1] = 3000 },
            symmetryScore: 86.0,
            allBadges: new[] { b1, b2, b3, b4 },
            ownedBadgeIds: new HashSet<Guid> { b1.Id });

        Assert.Equal(2, unlocked.Count);
        Assert.Contains(unlocked, b => b.Code == "TIMER_90");
        Assert.Contains(unlocked, b => b.Code == "STREAK_8");
        Assert.Equal(AvatarTier.GoldSpartanAura, _rewardService.EvaluateAvatarTier(user));
    }

    [Fact]
    public void ProfilePrivacyGuard_EnforcesThreeTierVisibilityRules()
    {
        var privateAthlete = new User { VisibilityMode = ProfileVisibility.Private };
        var trainersOnlyAthlete = new User { VisibilityMode = ProfileVisibility.TrainersOnly };
        var publicAthlete = new User { VisibilityMode = ProfileVisibility.Public };

        Assert.Throws<ForbiddenAccessException>(() => _privacyGuard.EnsureTrainerCanViewAthlete(privateAthlete, isTrainerWhitelisted: true));
        Assert.Throws<ForbiddenAccessException>(() => _privacyGuard.EnsureTrainerCanViewAthlete(trainersOnlyAthlete, isTrainerWhitelisted: false));

        _privacyGuard.EnsureTrainerCanViewAthlete(trainersOnlyAthlete, isTrainerWhitelisted: true);
        _privacyGuard.EnsureTrainerCanViewAthlete(publicAthlete, isTrainerWhitelisted: false);
    }

    [Fact]
    public void StrategyResolver_SelectsCorrectStrategyByProfileVisibility()
    {
        var resolver = new GamificationStrategyResolver(new IGamificationStrategy[]
        {
            new SelfGamificationStrategy(),
            new CompetitiveGamificationStrategy()
        });

        Assert.Equal("SelfGamification", resolver.Resolve(ProfileVisibility.Private).StrategyName);
        Assert.Equal("SelfGamification", resolver.Resolve(ProfileVisibility.TrainersOnly).StrategyName);
        Assert.Equal("CompetitiveGamification", resolver.Resolve(ProfileVisibility.Public).StrategyName);
    }
}
