using System.Collections.Concurrent;
using GymRPG.Application.DTOs.Exercises;
using GymRPG.Application.DTOs.Gamification;
using GymRPG.Application.DTOs.Workouts;
using GymRPG.Application.Interfaces;
using GymRPG.Application.Services.Gamification;
using GymRPG.Domain.Entities;
using GymRPG.Domain.Enums;
using GymRPG.Domain.Exceptions;

namespace GymRPG.Application.Services;

public interface IWorkoutService
{
    Task<IReadOnlyList<MuscleGroupDto>> GetMuscleGroupsAsync(CancellationToken ct = default);
    Task<IReadOnlyList<ExerciseDto>> GetActiveExercisesAsync(CancellationToken ct = default);
    Task<IReadOnlyList<ExerciseDto>> GetAlternativeExercisesAsync(Guid exerciseId, CancellationToken ct = default);

    Task<IReadOnlyList<WorkoutTemplateDto>> GetUserTemplatesAsync(Guid userId, CancellationToken ct = default);
    Task<WorkoutTemplateDto> CreateTemplateAsync(Guid userId, CreateWorkoutTemplateRequest request, CancellationToken ct = default);
    Task<WorkoutTemplateDto> UpdateTemplateAsync(Guid userId, Guid templateId, CreateWorkoutTemplateRequest request, CancellationToken ct = default);
    Task DeleteTemplateAsync(Guid userId, Guid templateId, CancellationToken ct = default);

    Task<PreparedWorkoutDto> PrepareWorkoutFromTemplateAsync(Guid userId, Guid templateId, CancellationToken ct = default);
    Task<IReadOnlyList<PreviousSetDto>> GetLastSetsForExerciseAsync(Guid userId, Guid exerciseId, CancellationToken ct = default);
    Task<WorkoutSummaryDto> CompleteWorkoutAsync(Guid userId, CompleteWorkoutRequest request, CancellationToken ct = default);
    Task<IReadOnlyList<WorkoutSessionHistoryDto>> GetWorkoutHistoryAsync(Guid userId, int take = 20, CancellationToken ct = default);
}

public class WorkoutService : IWorkoutService
{
    private static readonly ConcurrentDictionary<Guid, SemaphoreSlim> UserCompletionLocks = new();
    private readonly IUnitOfWork _uow;
    private readonly IGymRpgQueries _queries;
    private readonly IXpCalculationService _xpService;
    private readonly ISymbolicRewardService _rewardService;
    private readonly IGamificationStrategyResolver _strategyResolver;
    private readonly IWeeklyQuestService _weeklyQuestService;

    public WorkoutService(
        IUnitOfWork uow,
        IGymRpgQueries queries,
        IXpCalculationService xpService,
        ISymbolicRewardService rewardService,
        IGamificationStrategyResolver strategyResolver,
        IWeeklyQuestService weeklyQuestService)
    {
        _uow = uow;
        _queries = queries;
        _xpService = xpService;
        _rewardService = rewardService;
        _strategyResolver = strategyResolver;
        _weeklyQuestService = weeklyQuestService;
    }

    public async Task<IReadOnlyList<MuscleGroupDto>> GetMuscleGroupsAsync(CancellationToken ct = default)
    {
        var groups = await _queries.GetAllMuscleGroupsAsync(ct);
        return groups.Select(g => new MuscleGroupDto(g.Id, g.Code, g.Name, g.SvgZoneCode)).ToList();
    }

    public async Task<IReadOnlyList<ExerciseDto>> GetActiveExercisesAsync(CancellationToken ct = default)
    {
        var exercises = await _queries.GetExercisesWithMusclesAsync(includeInactive: false, ct);
        return exercises.Select(DomainMappers.MapExercise).ToList();
    }

    public async Task<IReadOnlyList<ExerciseDto>> GetAlternativeExercisesAsync(Guid exerciseId, CancellationToken ct = default)
    {
        var current = await _queries.GetExerciseWithMusclesAsync(exerciseId, ct)
            ?? throw new NotFoundException(nameof(Exercise), exerciseId);

        var primaryMuscleId = current.ExerciseMuscleGroups.FirstOrDefault(m => m.IsPrimary)?.MuscleGroupId;
        if (!primaryMuscleId.HasValue)
            return Array.Empty<ExerciseDto>();

        var allActive = await _queries.GetExercisesWithMusclesAsync(includeInactive: false, ct);
        return allActive
            .Where(e => e.Id != exerciseId &&
                        e.ExerciseMuscleGroups.Any(m => m.IsPrimary && m.MuscleGroupId == primaryMuscleId.Value))
            .Select(DomainMappers.MapExercise)
            .ToList();
    }

    public async Task<IReadOnlyList<WorkoutTemplateDto>> GetUserTemplatesAsync(Guid userId, CancellationToken ct = default)
    {
        var templates = await _queries.GetUserTemplatesWithExercisesAsync(userId, ct);
        return templates.Select(DomainMappers.MapTemplate).ToList();
    }

    public async Task<WorkoutTemplateDto> CreateTemplateAsync(Guid userId, CreateWorkoutTemplateRequest request, CancellationToken ct = default)
    {
        var (name, description, builtExercises) = await ValidateAndBuildTemplateAsync(request, ct);

        var template = new WorkoutTemplate
        {
            UserId = userId,
            Name = name,
            Description = description,
            CreatedAtUtc = DateTime.UtcNow
        };

        foreach (var ex in builtExercises)
        {
            ex.TemplateId = template.Id;
            template.Exercises.Add(ex);
        }

        await _uow.WorkoutTemplates.AddAsync(template, ct);
        await _uow.SaveChangesAsync(ct);

        var loaded = await _queries.GetTemplateWithExercisesAsync(template.Id, ct)
            ?? throw new NotFoundException(nameof(WorkoutTemplate), template.Id);
        return DomainMappers.MapTemplate(loaded);
    }

    public async Task<WorkoutTemplateDto> UpdateTemplateAsync(Guid userId, Guid templateId, CreateWorkoutTemplateRequest request, CancellationToken ct = default)
    {
        var (name, description, builtExercises) = await ValidateAndBuildTemplateAsync(request, ct);

        await _uow.ExecuteInTransactionAsync(async token =>
        {
            var template = await _uow.WorkoutTemplates.GetByIdAsync(templateId, token)
                ?? throw new NotFoundException(nameof(WorkoutTemplate), templateId);

            if (template.UserId != userId)
                throw new ForbiddenAccessException("Nu puteți modifica șablonul altui utilizator.");

            template.Name = name;
            template.Description = description;
            _uow.WorkoutTemplates.Update(template);

            var existingItems = await _uow.TemplateExercises.ListAsync(te => te.TemplateId == templateId, token);
            if (existingItems.Count > 0)
                _uow.TemplateExercises.RemoveRange(existingItems);

            foreach (var ex in builtExercises)
                ex.TemplateId = template.Id;

            await _uow.TemplateExercises.AddRangeAsync(builtExercises, token);
            await _uow.SaveChangesAsync(token);
        }, ct);

        var loaded = await _queries.GetTemplateWithExercisesAsync(templateId, ct)
            ?? throw new NotFoundException(nameof(WorkoutTemplate), templateId);
        return DomainMappers.MapTemplate(loaded);
    }

    private async Task<(string Name, string Description, List<TemplateExercise> Exercises)> ValidateAndBuildTemplateAsync(
        CreateWorkoutTemplateRequest request,
        CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(request.Name))
            throw new ValidationException("Numele șablonului este obligatoriu.");
        var name = request.Name.Trim();
        var description = request.Description?.Trim() ?? string.Empty;
        if (name.Length > 120)
            throw new ValidationException("Numele șablonului nu poate depăși 120 de caractere.");
        if (description.Length > 300)
            throw new ValidationException("Descrierea șablonului nu poate depăși 300 de caractere.");
        if (request.Exercises is null || request.Exercises.Count == 0)
            throw new ValidationException("Șablonul trebuie să conțină cel puțin un exercițiu.");

        var exerciseIds = request.Exercises.Select(e => e.ExerciseId).Distinct().ToList();
        var existing = await _queries.GetExercisesByIdsWithMusclesAsync(exerciseIds, activeOnly: true, ct);
        if (existing.Count != exerciseIds.Count)
            throw new ValidationException("Unul sau mai multe exerciții selectate nu există sau sunt dezactivate.");

        var built = new List<TemplateExercise>(request.Exercises.Count);
        int sort = 1;
        foreach (var item in request.Exercises)
        {
            List<TemplatePlannedSetDto>? normalizedSets = null;
            if (item.PlannedSets is { Count: > 0 })
            {
                if (item.PlannedSets.Count > 10)
                    throw new ValidationException("Un exercițiu din șablon poate avea cel mult 10 serii.");

                normalizedSets = new List<TemplatePlannedSetDto>(item.PlannedSets.Count);
                int setOrder = 1;
                foreach (var s in item.PlannedSets.OrderBy(x => x.SetOrder))
                {
                    if (!double.IsFinite(s.WeightKg) || s.WeightKg < 0 || s.WeightKg > 1000)
                        throw new ValidationException("Greutatea unei serii din șablon trebuie să fie între 0 și 1000 kg.");
                    if (s.Reps < 1 || s.Reps > 300)
                        throw new ValidationException("Numărul de repetări/secunde al unei serii trebuie să fie între 1 și 300.");

                    normalizedSets.Add(new TemplatePlannedSetDto(setOrder++, Math.Round(s.WeightKg, 2), s.Reps));
                }
            }

            built.Add(new TemplateExercise
            {
                ExerciseId = item.ExerciseId,
                SortOrder = sort++,
                TargetSets = normalizedSets is not null ? normalizedSets.Count : Math.Clamp(item.TargetSets, 1, 10),
                TargetReps = normalizedSets is not null ? normalizedSets[0].Reps : Math.Clamp(item.TargetReps, 1, 300),
                RestSec = Math.Clamp(item.RestSec, 15, 300),
                PlannedSetsJson = DomainMappers.SerializePlannedSets(normalizedSets)
            });
        }

        return (name, description, built);
    }

    public async Task DeleteTemplateAsync(Guid userId, Guid templateId, CancellationToken ct = default)
    {
        var template = await _uow.WorkoutTemplates.GetByIdAsync(templateId, ct)
            ?? throw new NotFoundException(nameof(WorkoutTemplate), templateId);

        if (template.UserId != userId)
            throw new ForbiddenAccessException("Nu puteți șterge șablonul altui utilizator.");

        _uow.WorkoutTemplates.Remove(template);
        await _uow.SaveChangesAsync(ct);
    }

    public async Task<PreparedWorkoutDto> PrepareWorkoutFromTemplateAsync(Guid userId, Guid templateId, CancellationToken ct = default)
    {
        var template = await _queries.GetTemplateWithExercisesAsync(templateId, ct)
            ?? throw new NotFoundException(nameof(WorkoutTemplate), templateId);

        if (template.UserId != userId)
            throw new ForbiddenAccessException("Nu aveți acces la acest șablon.");

        var exerciseIds = template.Exercises.Select(e => e.ExerciseId).Distinct().ToList();
        var lastSetsByExercise = await _queries.GetLastSetsForExercisesAsync(userId, exerciseIds, ct);

        var preparedExercises = template.Exercises
            .OrderBy(te => te.SortOrder)
            .Select(te =>
            {
                var prevSets = lastSetsByExercise.TryGetValue(te.ExerciseId, out var sets)
                    ? sets.Select(s => new PreviousSetDto(
                        s.SetOrder,
                        s.WeightKg,
                        s.Reps,
                        s.ExecutionSec,
                        Math.Round(XpCalculationService.CalculateRawVolume(te.Exercise.IsTimed, s.WeightKg, s.Reps, s.ExecutionSec), 1))).ToList()
                    : new List<PreviousSetDto>();

                return new PreparedTemplateExerciseDto(
                    te.ExerciseId,
                    te.Exercise.Name,
                    te.Exercise.Description,
                    te.SortOrder,
                    te.TargetSets,
                    te.TargetReps,
                    te.RestSec > 0 ? te.RestSec : te.Exercise.DefaultRestSec,
                    te.Exercise.EffortCoeff,
                    te.Exercise.IsTimed,
                    te.Exercise.SvgMapKey,
                    DomainMappers.MapMuscleMappings(te.Exercise.ExerciseMuscleGroups),
                    prevSets,
                    DomainMappers.DeserializePlannedSets(te.PlannedSetsJson));
            })
            .ToList();

        return new PreparedWorkoutDto(template.Id, template.Name, template.Description, preparedExercises);
    }

    public async Task<IReadOnlyList<PreviousSetDto>> GetLastSetsForExerciseAsync(Guid userId, Guid exerciseId, CancellationToken ct = default)
    {
        var exercise = await _queries.GetExerciseWithMusclesAsync(exerciseId, ct)
            ?? throw new NotFoundException(nameof(Exercise), exerciseId);

        var dict = await _queries.GetLastSetsForExercisesAsync(userId, new[] { exerciseId }, ct);
        if (!dict.TryGetValue(exerciseId, out var sets))
            return Array.Empty<PreviousSetDto>();

        return sets.Select(s => new PreviousSetDto(
            s.SetOrder,
            s.WeightKg,
            s.Reps,
            s.ExecutionSec,
            Math.Round(XpCalculationService.CalculateRawVolume(exercise.IsTimed, s.WeightKg, s.Reps, s.ExecutionSec), 1))).ToList();
    }

    public async Task<WorkoutSummaryDto> CompleteWorkoutAsync(Guid userId, CompleteWorkoutRequest request, CancellationToken ct = default)
    {
        if (request.Sets is null || request.Sets.Count == 0)
            throw new ValidationException("Sesiunea de antrenament trebuie să conțină cel puțin o serie bifată.");

        var sessionName = string.IsNullOrWhiteSpace(request.Name) ? "Sesiune de antrenament" : request.Name.Trim();
        if (sessionName.Length > 120)
            throw new ValidationException("Numele sesiunii nu poate depăși 120 de caractere.");

        var seenSetKeys = new HashSet<(Guid ExerciseId, int SetOrder)>();
        foreach (var s in request.Sets)
        {
            if (s.SetOrder < 1 || s.SetOrder > 50)
                throw new ValidationException("Numărul seriei (SetOrder) trebuie să fie între 1 și 50.");
            if (!seenSetKeys.Add((s.ExerciseId, s.SetOrder)))
                throw new ValidationException("Sesiunea conține serii duplicate pentru același exercițiu și același număr de serie.");
            if (!double.IsFinite(s.WeightKg) || s.WeightKg < 0 || s.WeightKg > 1000)
                throw new ValidationException("Greutatea unei serii trebuie să fie între 0 și 1000 kg.");
            if (s.Reps < 0 || s.Reps > 500)
                throw new ValidationException("Numărul de repetări trebuie să fie între 0 și 500.");
            if (s.ExecutionSec < 0 || s.ExecutionSec > 3600)
                throw new ValidationException("Durata de execuție trebuie să fie între 0 și 3600 secunde.");
            if (s.RestTakenSec < 0 || s.RestTakenSec > 3600)
                throw new ValidationException("Durata pauzei trebuie să fie între 0 și 3600 secunde.");
        }

        var userLock = UserCompletionLocks.GetOrAdd(userId, _ => new SemaphoreSlim(1, 1));
        await userLock.WaitAsync(ct);
        try
        {
            await _weeklyQuestService.EnsureWeeklyQuestsForUserAsync(userId, ct);

            return await _uow.ExecuteInTransactionAsync(async token =>
            {
                var user = await _uow.Users.GetByIdAsync(userId, token)
                    ?? throw new NotFoundException(nameof(User), userId);

                var exerciseIds = request.Sets.Select(s => s.ExerciseId).Distinct().ToList();
                var exercises = await _queries.GetExercisesByIdsWithMusclesAsync(exerciseIds, activeOnly: false, token);
                if (exercises.Count != exerciseIds.Count)
                    throw new ValidationException("Unul sau mai multe exerciții din sesiune nu există în catalog.");

                var exercisesById = exercises.ToDictionary(e => e.Id);
                foreach (var s in request.Sets)
                {
                    var ex = exercisesById[s.ExerciseId];
                    if (ex.IsTimed && s.ExecutionSec < 1)
                        throw new ValidationException($"Exercițiul cronometrat '{ex.Name}' necesită o durată de cel puțin 1 secundă.");
                    if (!ex.IsTimed && s.Reps < 1)
                        throw new ValidationException($"Exercițiul '{ex.Name}' necesită cel puțin 1 repetare.");
                }

                Guid? validatedTemplateId = null;
                Dictionary<Guid, int>? targetRestByExerciseId = null;
                if (request.TemplateId.HasValue)
                {
                    var template = await _queries.GetTemplateWithExercisesAsync(request.TemplateId.Value, token);
                    if (template is not null)
                    {
                        if (template.UserId != userId)
                            throw new ForbiddenAccessException("Nu aveți acces la acest șablon de antrenament.");
                        validatedTemplateId = template.Id;
                        targetRestByExerciseId = new Dictionary<Guid, int>();
                        foreach (var te in template.Exercises)
                        {
                            targetRestByExerciseId[te.ExerciseId] = te.RestSec > 0 ? te.RestSec : te.Exercise.DefaultRestSec;
                        }
                    }
                }

                var lastSetsByExercise = await _queries.GetLastSetsForExercisesAsync(userId, exerciseIds, token);
                var lastSessionCompletedAtUtc = await _queries.GetLatestSessionCompletedAtUtcAsync(userId, token);

                var previousSetVolumes = new Dictionary<(Guid, int), double>();
                foreach (var (exId, prevSets) in lastSetsByExercise)
                {
                    var ex = exercisesById[exId];
                    foreach (var s in prevSets)
                    {
                        double vol = XpCalculationService.CalculateRawVolume(ex.IsTimed, s.WeightKg, s.Reps, s.ExecutionSec);
                        previousSetVolumes[(exId, s.SetOrder)] = vol;
                    }
                }

                var calcInputs = request.Sets
                    .Select(s => new SetCalculationInput(s.ExerciseId, s.SetOrder, s.WeightKg, s.Reps, s.ExecutionSec, s.RestTakenSec))
                    .ToList();

                var xpResult = _xpService.CalculateSessionXp(calcInputs, exercisesById, previousSetVolumes, targetRestByExerciseId);

                // Pentru profilurile PUBLIC calculăm poziția în clasamentul săptămânal ÎNAINTE de sesiune (Scenariul 3)
                var completedAtUtc = DateTime.UtcNow;
                var weekStartUtc = completedAtUtc.AddDays(-7);
                int? rankBefore = null;
                Dictionary<Guid, int>? publicWeeklyXpMap = null;
                List<User>? publicAthletes = null;

                if (user.VisibilityMode == ProfileVisibility.Public)
                {
                    publicAthletes = await _queries.GetPublicAthletesWithProgressAndBadgesAsync(token);
                    publicWeeklyXpMap = await _queries.GetWeeklyXpByUserIdsAsync(publicAthletes.Select(a => a.Id), weekStartUtc, token);
                    var rankedBefore = publicAthletes
                        .OrderByDescending(a => publicWeeklyXpMap.GetValueOrDefault(a.Id, 0))
                        .ThenByDescending(a => a.TotalXp)
                        .Select((a, idx) => new { a.Id, Rank = idx + 1 })
                        .ToList();
                    rankBefore = rankedBefore.FirstOrDefault(r => r.Id == user.Id)?.Rank;
                }

                var muscleProgressList = await _queries.GetUserMuscleProgressAsync(userId, track: true, token);
                var activeQuests = await _queries.GetUserQuestsWithMusclesAsync(userId, track: true, token);
                var allBadges = await _queries.GetAllBadgesAsync(token);
                var ownedBadgeIds = (await _queries.GetUserBadgesAsync(userId, token)).Select(ub => ub.BadgeId).ToHashSet();

                var previousAvatarTier = user.AvatarTier;

                // 1. Actualizare UserMuscleProgress pe cele 6 axe
                var muscleDeltas = new List<MuscleXpDeltaDto>();
                foreach (var mp in muscleProgressList.OrderBy(p => p.MuscleGroupId))
                {
                    int deltaXp = xpResult.DeltaXpByMuscleGroup.GetValueOrDefault(mp.MuscleGroupId, 0);
                    int prevLevel = mp.Level;

                    mp.TotalXp += deltaXp;
                    mp.Level = _xpService.CalculateLevel(mp.TotalXp);
                    mp.RadarScore = _xpService.CalculateRadarScore(mp.Level);
                    mp.UpdatedAtUtc = completedAtUtc;

                    muscleDeltas.Add(new MuscleXpDeltaDto(
                        mp.MuscleGroupId,
                        mp.MuscleGroup.Code,
                        mp.MuscleGroup.Name,
                        mp.MuscleGroup.SvgZoneCode,
                        deltaXp,
                        prevLevel,
                        mp.Level,
                        mp.TotalXp,
                        mp.RadarScore,
                        mp.Level > prevLevel));
                }

                double newSymmetry = _xpService.CalculateSymmetryIndex(muscleProgressList.Select(p => p.Level).ToList());

                // 2. Creare WorkoutSession + WorkoutSets (cu XpAwardedSnapshot pentru integritate istorică S4)
                var startedAtUtc = request.StartedAtUtc == default
                    ? completedAtUtc.AddSeconds(-Math.Max(60, request.ActiveDurationSec))
                    : request.StartedAtUtc.Kind == DateTimeKind.Unspecified
                        ? DateTime.SpecifyKind(request.StartedAtUtc, DateTimeKind.Utc)
                        : request.StartedAtUtc.ToUniversalTime();

                var session = new WorkoutSession
                {
                    UserId = user.Id,
                    TemplateId = validatedTemplateId,
                    Name = sessionName,
                    StartedAtUtc = startedAtUtc,
                    CompletedAtUtc = completedAtUtc,
                    ActiveDurationSec = Math.Max(60, request.ActiveDurationSec),
                    TimerCompliance = xpResult.TimerCompliancePercent,
                    XpEarned = xpResult.TotalSessionXp,
                    SymmetrySnapshot = newSymmetry,
                    RankBefore = rankBefore
                };

                for (int i = 0; i < request.Sets.Count; i++)
                {
                    var reqSet = request.Sets[i];
                    var calcSet = xpResult.Sets[i];
                    session.Sets.Add(new WorkoutSet
                    {
                        SessionId = session.Id,
                        ExerciseId = reqSet.ExerciseId,
                        SetOrder = reqSet.SetOrder,
                        WeightKg = reqSet.WeightKg,
                        Reps = reqSet.Reps,
                        ExecutionSec = reqSet.ExecutionSec,
                        RestTakenSec = reqSet.RestTakenSec,
                        IsPrOverload = calcSet.IsPrOverload,
                        IsTimerCompliant = calcSet.IsTimerCompliant,
                        XpAwardedSnapshot = calcSet.XpAwarded
                    });
                }

                // 3. Calcul poziție DUPĂ sesiune pentru profil PUBLIC (incluzând QuestBonusXp la tie-breaker)
                int? rankAfter = null;
                int weeklyXpAfter = 0;
                int? symmetryRankAfter = null;
                int? pointsToNextRank = null;
                string? nextRivalName = null;

                if (user.VisibilityMode == ProfileVisibility.Public && publicAthletes is not null && publicWeeklyXpMap is not null)
                {
                    int projectedQuestBonusXp = SelfGamificationStrategy.PreviewQuestBonusXp(
                        user.CurrentStreak,
                        lastSessionCompletedAtUtc,
                        completedAtUtc,
                        activeQuests,
                        xpResult.TimerCompliancePercent,
                        xpResult.SessionVolumeByPrimaryMuscle);

                    weeklyXpAfter = publicWeeklyXpMap.GetValueOrDefault(user.Id, 0) + xpResult.TotalSessionXp;
                    publicWeeklyXpMap[user.Id] = weeklyXpAfter;

                    var rankedAfter = publicAthletes
                        .Select(a => new
                        {
                            a.Id,
                            a.FullName,
                            WeeklyXp = publicWeeklyXpMap.GetValueOrDefault(a.Id, 0),
                            TotalXp = a.Id == user.Id ? user.TotalXp + xpResult.TotalSessionXp + projectedQuestBonusXp : a.TotalXp,
                            Symmetry = a.Id == user.Id
                                ? newSymmetry
                                : _xpService.CalculateSymmetryIndex(a.MuscleProgress.Select(p => p.Level).ToList())
                        })
                        .OrderByDescending(x => x.WeeklyXp)
                        .ThenByDescending(x => x.TotalXp)
                        .ToList();

                    int userIndex = rankedAfter.FindIndex(x => x.Id == user.Id);
                    if (userIndex >= 0)
                    {
                        rankAfter = userIndex + 1;
                        if (userIndex > 0)
                        {
                            var rivalAbove = rankedAfter[userIndex - 1];
                            pointsToNextRank = Math.Max(0, rivalAbove.WeeklyXp - weeklyXpAfter + 1);
                            nextRivalName = rivalAbove.FullName;
                        }
                    }

                    var symRanked = rankedAfter
                        .OrderByDescending(x => x.Symmetry)
                        .ThenByDescending(x => x.WeeklyXp)
                        .ToList();
                    int symIdx = symRanked.FindIndex(x => x.Id == user.Id);
                    if (symIdx >= 0) symmetryRankAfter = symIdx + 1;

                    session.RankAfter = rankAfter;
                }

                // 4. Delegare polimorfică către strategia de gamificare (Self vs. Competitive)
                var strategy = _strategyResolver.Resolve(user.VisibilityMode);
                var strategyResult = strategy.Apply(new GamificationContext(
                    user,
                    session,
                    xpResult.SessionVolumeByPrimaryMuscle,
                    newSymmetry,
                    activeQuests,
                    rankBefore,
                    rankAfter,
                    weeklyXpAfter,
                    symmetryRankAfter,
                    pointsToNextRank,
                    nextRivalName,
                    lastSessionCompletedAtUtc));

                user.TotalXp += xpResult.TotalSessionXp + strategyResult.QuestBonusXp;
                user.AvatarTier = _rewardService.EvaluateAvatarTier(user);

                // 5. Evaluare și persistare insigne simbolice noi
                var newlyUnlocked = _rewardService.EvaluateNewBadges(
                    user,
                    xpResult.TimerCompliancePercent,
                    xpResult.SessionVolumeByPrimaryMuscle,
                    newSymmetry,
                    allBadges,
                    ownedBadgeIds);

                var unlockedDtos = new List<UnlockedBadgeDto>();
                var bestNewBadge = newlyUnlocked.OrderByDescending(b => b.Tier).FirstOrDefault();
                if (bestNewBadge is not null)
                {
                    var existingTrackedBadges = await _uow.UserBadges.ListAsync(ub => ub.UserId == user.Id, token);
                    var currentEquipped = existingTrackedBadges.FirstOrDefault(ub => ub.IsEquipped);
                    var currentEquippedTier = currentEquipped is not null
                        ? allBadges.FirstOrDefault(b => b.Id == currentEquipped.BadgeId)?.Tier ?? 0
                        : 0;
                    bool shouldAutoEquipBest = currentEquipped is null || bestNewBadge.Tier > currentEquippedTier;

                    if (shouldAutoEquipBest && currentEquipped is not null)
                    {
                        currentEquipped.IsEquipped = false;
                        _uow.UserBadges.Update(currentEquipped);
                    }

                    foreach (var badge in newlyUnlocked)
                    {
                        bool equip = shouldAutoEquipBest && badge.Id == bestNewBadge.Id;
                        var ub = new UserBadge
                        {
                            UserId = user.Id,
                            BadgeId = badge.Id,
                            UnlockedAtUtc = completedAtUtc,
                            IsEquipped = equip
                        };
                        await _uow.UserBadges.AddAsync(ub, token);
                        unlockedDtos.Add(DomainMappers.MapBadge(badge, ub.IsEquipped, ub.UnlockedAtUtc));
                    }
                }

                await _uow.WorkoutSessions.AddAsync(session, token);
                _uow.Users.Update(user);
                await _uow.SaveChangesAsync(token);

                return new WorkoutSummaryDto(
                    session.Id,
                    session.Name,
                    xpResult.TotalSessionXp,
                    strategyResult.QuestBonusXp,
                    user.TotalXp,
                    user.CurrentStreak,
                    user.AvatarTier.ToString(),
                    user.AvatarTier > previousAvatarTier,
                    xpResult.TimerCompliancePercent,
                    xpResult.OverloadPrCount,
                    newSymmetry,
                    strategyResult.StrategyName,
                    muscleDeltas,
                    strategyResult.CompletedQuests,
                    unlockedDtos,
                    strategyResult.LeaderboardShift,
                    xpResult.OverloadBonusXp,
                    xpResult.TimerBonusXp);
            }, ct);
        }
        finally
        {
            userLock.Release();
        }
    }

    public async Task<IReadOnlyList<WorkoutSessionHistoryDto>> GetWorkoutHistoryAsync(Guid userId, int take = 20, CancellationToken ct = default)
    {
        var sessions = await _queries.GetUserSessionsWithSetsAsync(userId, take: Math.Clamp(take, 1, 50), ct: ct);
        return sessions.Select(DomainMappers.MapSessionHistory).ToList();
    }
}
