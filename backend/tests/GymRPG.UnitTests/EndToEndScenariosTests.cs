using GymRPG.Application.DTOs.Exercises;
using GymRPG.Application.DTOs.Gamification;
using GymRPG.Application.DTOs.Profile;
using GymRPG.Application.DTOs.Workouts;
using GymRPG.Application.Services;
using GymRPG.Application.Services.Gamification;
using GymRPG.Domain.Enums;
using GymRPG.Domain.Exceptions;
using GymRPG.Infrastructure.Persistence;
using GymRPG.Infrastructure.Security;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;

namespace GymRPG.UnitTests;

public class EndToEndScenariosTests : IDisposable
{
    private readonly SqliteConnection _connection;
    private readonly AppDbContext _db;
    private readonly UnitOfWork _uow;
    private readonly GymRpgQueries _queries;
    private readonly WorkoutService _workoutService;
    private readonly ProfileService _profileService;
    private readonly LeaderboardService _leaderboardService;
    private readonly TrainerService _trainerService;
    private readonly AdminExerciseService _adminService;

    public EndToEndScenariosTests()
    {
        _connection = new SqliteConnection("Data Source=:memory:");
        _connection.Open();

        var options = new DbContextOptionsBuilder<AppDbContext>().UseSqlite(_connection).Options;
        _db = new AppDbContext(options);
        _db.Database.EnsureCreated();

        _uow = new UnitOfWork(_db);
        _queries = new GymRpgQueries(_db);
        var xpService = new XpCalculationService();
        var rewardService = new SymbolicRewardService();
        var privacyGuard = new ProfilePrivacyGuard();
        var strategyResolver = new GamificationStrategyResolver(new IGamificationStrategy[]
        {
            new SelfGamificationStrategy(),
            new CompetitiveGamificationStrategy()
        });

        _leaderboardService = new LeaderboardService(_uow, _queries, xpService);
        _workoutService = new WorkoutService(_uow, _queries, xpService, rewardService, strategyResolver);
        _profileService = new ProfileService(_uow, _queries, xpService, strategyResolver, _leaderboardService);
        _trainerService = new TrainerService(_uow, _queries, privacyGuard, xpService);
        _adminService = new AdminExerciseService(_uow, _queries, xpService);

        var seeder = new DbSeeder(_db, new PasswordHasherService());
        seeder.SeedAsync().GetAwaiter().GetResult();
    }

    [Fact]
    public async Task Scenario1_PrivateAthlete_TemplatePrefillSwapAndSelfGamificationCompletion()
    {
        var athlete = await _db.Users.FirstAsync(u => u.Email == "sportiv.privat@gymrpg.ro");
        var dashboard = await _profileService.GetDashboardAsync(athlete.Id);

        Assert.Equal("SelfGamification", dashboard.ActiveStrategy);
        Assert.NotEmpty(dashboard.Templates);

        // 1. Încarcă șablonul Push Day cu pre-completare istorică (CF4)
        var pushTemplate = dashboard.Templates.First(t => t.Name.Contains("Push Day"));
        var prepared = await _workoutService.PrepareWorkoutFromTemplateAsync(athlete.Id, pushTemplate.Id);
        var benchEx = prepared.Exercises.First();
        Assert.NotEmpty(benchEx.PreviousSets); // 70kg x 8 din istoric

        // 2. Simulează aparat ocupat -> cere alternative pe aceeași grupă principală (CF2)
        var alternatives = await _workoutService.GetAlternativeExercisesAsync(benchEx.ExerciseId);
        Assert.NotEmpty(alternatives);
        var chestPressSwap = alternatives.First(a => a.Name.Contains("Chest Press"));

        // 3. Finalizează sesiunea depășind greutățile anterioare și respectând cronometrul
        var inclineEx = prepared.Exercises[1];
        var summary = await _workoutService.CompleteWorkoutAsync(athlete.Id, new CompleteWorkoutRequest(
            pushTemplate.Id,
            pushTemplate.Name,
            DateTime.UtcNow.AddMinutes(-45),
            2700,
            new List<CompleteWorkoutSetRequest>
            {
                new(benchEx.ExerciseId, 1, 75, 8, 32, 90),     // > 70x8 -> PR!
                new(benchEx.ExerciseId, 2, 75, 8, 34, 88),     // > 70x8 -> PR!
                new(chestPressSwap.Id, 1, 70, 10, 30, 75),     // exercițiu înlocuit
                new(chestPressSwap.Id, 2, 70, 10, 31, 75),
                new(inclineEx.ExerciseId, 1, 26, 10, 35, 75)   // > 24x10 -> PR!
            }));

        Assert.Equal("SelfGamification", summary.StrategyName);
        Assert.Null(summary.LeaderboardShift); // profil privat -> exclus din clasamente
        Assert.True(summary.TotalXpEarned > 0);
        Assert.Equal(3, summary.OverloadPrCount);
        Assert.Equal(100.0, summary.TimerCompliancePercent);
        Assert.NotEmpty(summary.CompletedQuests);      // Misiunea de piept/cronometru/streak se completează!
        Assert.NotEmpty(summary.NewlyUnlockedBadges);  // Deblochează cel puțin o insignă de cronometru/streak

        var lb = await _leaderboardService.GetLeaderboardAsync(athlete.Id, "xp");
        Assert.DoesNotContain(lb.Entries, e => e.UserId == athlete.Id);
    }

    [Fact]
    public async Task Scenario2_TrainerCollaboration_PrivacyGuardDiagnosticAndSymmetryCorrection()
    {
        var athlete = await _db.Users.FirstAsync(u => u.Email == "sportiv.privat@gymrpg.ro");
        var coachMihai = await _db.Users.FirstAsync(u => u.Email == "antrenor@gymrpg.ro");
        var coachElena = await _db.Users.FirstAsync(u => u.Email == "antrenor2@gymrpg.ro");

        // Înainte de acordarea accesului -> amândoi antrenorii primesc 403 Forbidden
        await Assert.ThrowsAsync<ForbiddenAccessException>(() =>
            _trainerService.GetAthleteDiagnosticAsync(coachMihai.Id, athlete.Id));

        // Sportivul acordă acces explicit doar lui coachMihai (auto-comută pe TrainersOnly)
        await _profileService.GrantTrainerAccessAsync(athlete.Id, coachMihai.Id);

        // coachElena (neautorizată) primește în continuare 403 Forbidden!
        await Assert.ThrowsAsync<ForbiddenAccessException>(() =>
            _trainerService.GetAthleteDiagnosticAsync(coachElena.Id, athlete.Id));

        // coachMihai diagnostichează dezechilibrul (Picioare cel mai slab + complianță scăzută)
        var diagnosticBefore = await _trainerService.GetAthleteDiagnosticAsync(coachMihai.Id, athlete.Id);
        Assert.Equal("Picioare", diagnosticBefore.WeakestMuscleGroup);
        Assert.True(diagnosticBefore.SymmetryScore < 80);
        Assert.True(diagnosticBefore.AverageTimerCompliance < 80);
        Assert.Equal(6, diagnosticBefore.RadarAxes.Count);

        // Sportivul își setează o misiune personală țintită pe Picioare și face un antrenament de Picioare/Spate
        var newQuest = await _profileService.CreatePersonalQuestAsync(athlete.Id, new CreatePersonalQuestRequest(
            "Recuperează volumul la Picioare",
            "Crește volumul pe Picioare conform recomandării antrenorului.",
            QuestType.Volume,
            MuscleGroupId: 3,
            TargetValue: 2000,
            XpReward: 250));
        Assert.Equal("Picioare", newQuest.MuscleGroupName);

        var squat = await _db.Exercises.FirstAsync(e => e.SvgMapKey == "legs_squat");
        var rdl = await _db.Exercises.FirstAsync(e => e.SvgMapKey == "legs_rdl");

        await _workoutService.CompleteWorkoutAsync(athlete.Id, new CompleteWorkoutRequest(
            null,
            "Corectare Simetrie — Picioare",
            DateTime.UtcNow.AddMinutes(-40),
            2400,
            new List<CompleteWorkoutSetRequest>
            {
                new(squat.Id, 1, 90, 10, 36, 90),
                new(squat.Id, 2, 90, 10, 36, 90),
                new(squat.Id, 3, 95, 10, 38, 90),
                new(rdl.Id, 1, 80, 10, 35, 90),
                new(rdl.Id, 2, 80, 10, 35, 90)
            }));

        var diagnosticAfter = await _trainerService.GetAthleteDiagnosticAsync(coachMihai.Id, athlete.Id);
        Assert.True(diagnosticAfter.SymmetryScore > diagnosticBefore.SymmetryScore);

        // Antrenorul cu Whitelist poate seta un obiectiv pentru sportiv; antrenorul neautorizat / profilul Public fără Whitelist primesc 403
        var trainerGoal = await _trainerService.CreateAthleteQuestAsync(coachMihai.Id, athlete.Id, new CreatePersonalQuestRequest(
            "Obiectiv Antrenor: Volum Spate",
            "Adaugă 2.500 kg la Spate săptămâna aceasta.",
            QuestType.Volume,
            MuscleGroupId: 2,
            TargetValue: 2500,
            XpReward: 300));
        Assert.Equal("Spate", trainerGoal.MuscleGroupName);

        await Assert.ThrowsAsync<ForbiddenAccessException>(() =>
            _trainerService.CreateAthleteQuestAsync(coachElena.Id, athlete.Id, new CreatePersonalQuestRequest(
                "Obiectiv Neautorizat", "", QuestType.Timer, null, 85, 200)));

        var publicAthlete = await _db.Users.FirstAsync(u => u.Email == "sportiv.public@gymrpg.ro");
        await Assert.ThrowsAsync<ForbiddenAccessException>(() =>
            _trainerService.CreateAthleteQuestAsync(coachMihai.Id, publicAthlete.Id, new CreatePersonalQuestRequest(
                "Obiectiv pe profil public fără Whitelist", "", QuestType.Timer, null, 85, 200)));
    }

    [Fact]
    public async Task Scenario3_PublicAthlete_ClimbsWeeklyLeaderboardOntoPodium()
    {
        var publicAthlete = await _db.Users.FirstAsync(u => u.Email == "sportiv.public@gymrpg.ro");

        // 1. Înainte de sesiune: locul #4 (la 120 XP sub locul #3)
        var lbBefore = await _leaderboardService.GetLeaderboardAsync(publicAthlete.Id, "xp");
        Assert.True(lbBefore.CurrentUserIsPublic);
        Assert.Equal(4, lbBefore.CurrentUserRank);
        Assert.True(lbBefore.PointsToNextRank > 0);

        // 2. Finalizează o sesiune competitivă cu overload și cronometru respectat
        var bench = await _db.Exercises.FirstAsync(e => e.SvgMapKey == "chest_barbell");
        var squat = await _db.Exercises.FirstAsync(e => e.SvgMapKey == "legs_squat");

        var summary = await _workoutService.CompleteWorkoutAsync(publicAthlete.Id, new CompleteWorkoutRequest(
            null,
            "Arena Power Climb",
            DateTime.UtcNow.AddMinutes(-50),
            3000,
            new List<CompleteWorkoutSetRequest>
            {
                new(bench.Id, 1, 85, 8, 32, 90),
                new(bench.Id, 2, 85, 8, 33, 90),
                new(squat.Id, 1, 100, 8, 35, 90),
                new(squat.Id, 2, 100, 8, 36, 90)
            }));

        Assert.Equal("CompetitiveGamification", summary.StrategyName);
        Assert.NotNull(summary.LeaderboardShift);
        Assert.Equal(4, summary.LeaderboardShift!.RankBefore);
        Assert.True(summary.LeaderboardShift.RankAfter <= 3);
        Assert.True(summary.LeaderboardShift.RankDelta >= 1);
        Assert.Contains("podium", summary.LeaderboardShift.BannerMessage!, StringComparison.OrdinalIgnoreCase);

        // 3. Clasamentul public reflectă urcarea și funcționează și pe Simetrie
        var lbAfter = await _leaderboardService.GetLeaderboardAsync(publicAthlete.Id, "xp");
        Assert.Equal(summary.LeaderboardShift.RankAfter, lbAfter.CurrentUserRank);
        Assert.True(lbAfter.CurrentUserRankDelta >= 1);

        var lbSymmetry = await _leaderboardService.GetLeaderboardAsync(publicAthlete.Id, "symmetry");
        Assert.Equal("symmetry", lbSymmetry.SortBy);
        Assert.NotEmpty(lbSymmetry.Entries);
    }

    [Fact]
    public async Task Scenario4_AdminBiomechanics_DetectsLegPressAnomalyCalibratesAndPreservesHistory()
    {
        // 1. Admin inspectează statisticile catalogului -> Presa la Picioare este semnalată ca anomalie XP!
        var analytics = await _adminService.GetExercisesWithAnalyticsAsync();
        var legPress = analytics.First(e => e.SvgMapKey == "legs_press");
        Assert.True(legPress.IsXpAnomaly);
        Assert.NotNull(legPress.AnomalyReason);

        // 2. Simulator live XP înainte vs. după calibrare
        var previewBefore = _adminService.PreviewXp(new XpPreviewRequest(1.40, 200, 10, false, 35, 0));
        var previewAfter = _adminService.PreviewXp(new XpPreviewRequest(0.90, 200, 10, false, 35, 1));
        Assert.True(previewAfter.PrimaryMuscleXp < previewBefore.PrimaryMuscleXp);

        // 3. Validare domeniu respinge valori în afara [0.8, 1.5]
        await Assert.ThrowsAsync<ValidationException>(() => _adminService.UpdateExerciseAsync(legPress.Id, new SaveExerciseRequest(
            legPress.Name, legPress.Description, 2.2, 75, false, legPress.SvgMapKey, 3, new[] { 6 })));

        // 4. Calibrare efectivă: Ci 1.40 -> 0.90, pauză 60s -> 75s, adaugă grupă secundară Abdomen (6)
        var historicalSnapshotBefore = await _db.WorkoutSets
            .Where(s => s.ExerciseId == legPress.Id)
            .Select(s => s.XpAwardedSnapshot)
            .FirstAsync();

        var updated = await _adminService.UpdateExerciseAsync(legPress.Id, new SaveExerciseRequest(
            legPress.Name,
            "Calibrat biomecanic pentru echilibru față de genuflexiuni.",
            0.90,
            75,
            false,
            legPress.SvgMapKey,
            PrimaryMuscleGroupId: 3,
            SecondaryMuscleGroupIds: new[] { 6 }));

        Assert.Equal(0.90, updated.EffortCoeff);
        Assert.Equal(75, updated.DefaultRestSec);
        Assert.Equal(2, updated.MuscleGroups.Count);

        // Istoricul vechi rămâne nemodificat!
        var historicalSnapshotAfter = await _db.WorkoutSets
            .Where(s => s.ExerciseId == legPress.Id)
            .Select(s => s.XpAwardedSnapshot)
            .FirstAsync();
        Assert.Equal(historicalSnapshotBefore, historicalSnapshotAfter);

        // 5. Adăugare exercițiu nou în catalog
        var created = await _adminService.CreateExerciseAsync(new SaveExerciseRequest(
            "Bulgarian Split Squat",
            "Exercițiu unilateral avansat pentru cvadriceps și fesieri.",
            1.25,
            75,
            false,
            "legs_split_squat",
            PrimaryMuscleGroupId: 3,
            SecondaryMuscleGroupIds: new[] { 6 }));
        Assert.Equal("Bulgarian Split Squat", created.Name);
        Assert.Equal(2, created.MuscleGroups.Count);
    }

    public void Dispose()
    {
        _uow.Dispose();
        _connection.Dispose();
    }
}
