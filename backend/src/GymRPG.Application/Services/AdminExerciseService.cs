using GymRPG.Application.DTOs.Exercises;
using GymRPG.Application.DTOs.Gamification;
using GymRPG.Application.Interfaces;
using GymRPG.Application.Services.Gamification;
using GymRPG.Domain.Entities;
using GymRPG.Domain.Exceptions;

namespace GymRPG.Application.Services;

public interface IAdminExerciseService
{
    Task<IReadOnlyList<AdminExerciseAnalyticsDto>> GetExercisesWithAnalyticsAsync(CancellationToken ct = default);
    Task<ExerciseDto> CreateExerciseAsync(SaveExerciseRequest request, CancellationToken ct = default);
    Task<ExerciseDto> UpdateExerciseAsync(Guid exerciseId, SaveExerciseRequest request, CancellationToken ct = default);
    Task DeleteExerciseAsync(Guid exerciseId, CancellationToken ct = default);
    XpPreviewResponse PreviewXp(XpPreviewRequest request);
}

public class AdminExerciseService : IAdminExerciseService
{
    private readonly IUnitOfWork _uow;
    private readonly IGymRpgQueries _queries;
    private readonly IXpCalculationService _xpService;

    public AdminExerciseService(IUnitOfWork uow, IGymRpgQueries queries, IXpCalculationService xpService)
    {
        _uow = uow;
        _queries = queries;
        _xpService = xpService;
    }

    public async Task<IReadOnlyList<AdminExerciseAnalyticsDto>> GetExercisesWithAnalyticsAsync(CancellationToken ct = default)
    {
        var exercises = await _queries.GetExercisesWithMusclesAsync(includeInactive: true, ct);
        var aggregates = (await _queries.GetExerciseUsageAggregatesAsync(ct))
            .ToDictionary(a => a.ExerciseId);

        // Calculăm media XP / sesiune pe fiecare grupă musculară principală pentru detectarea anomaliilor de balansare (Scenariul 4!)
        var exerciseStats = exercises.Select(ex =>
        {
            aggregates.TryGetValue(ex.Id, out var agg);
            int sessionsCount = agg?.SessionsCount ?? 0;
            int setsCount = agg?.SetsCount ?? 0;
            double avgXpPerSession = sessionsCount > 0 ? Math.Round(agg!.TotalXpAwarded / sessionsCount, 1) : 0.0;
            int primaryMgId = ex.ExerciseMuscleGroups.FirstOrDefault(m => m.IsPrimary)?.MuscleGroupId ?? 0;

            return new { Exercise = ex, SessionsCount = sessionsCount, SetsCount = setsCount, AvgXpPerSession = avgXpPerSession, PrimaryMgId = primaryMgId };
        }).ToList();

        var groupBenchmarks = exerciseStats
            .Where(x => x.SessionsCount > 0 && x.PrimaryMgId > 0)
            .GroupBy(x => x.PrimaryMgId)
            .ToDictionary(
                g => g.Key,
                g => Math.Round(g.Average(x => x.AvgXpPerSession), 1));

        return exerciseStats
            .Select(x =>
            {
                double groupAvg = groupBenchmarks.GetValueOrDefault(x.PrimaryMgId, 0.0);
                bool isAnomaly = x.SessionsCount >= 2 && groupAvg > 0 && x.AvgXpPerSession > groupAvg * 1.85 && x.AvgXpPerSession >= 250;
                string? reason = isAnomaly
                    ? $"XP mediu/sesiune ({x.AvgXpPerSession}) depășește cu >85% media grupei ({groupAvg}) la Ci={x.Exercise.EffortCoeff:0.00} — posibil coeficient supraevaluat."
                    : null;

                return new AdminExerciseAnalyticsDto(
                    x.Exercise.Id,
                    x.Exercise.Name,
                    x.Exercise.Description,
                    x.Exercise.EffortCoeff,
                    x.Exercise.DefaultRestSec,
                    x.Exercise.IsTimed,
                    x.Exercise.SvgMapKey,
                    x.Exercise.IsActive,
                    DomainMappers.MapMuscleMappings(x.Exercise.ExerciseMuscleGroups),
                    x.SessionsCount,
                    x.SetsCount,
                    x.AvgXpPerSession,
                    groupAvg,
                    isAnomaly,
                    reason);
            })
            .OrderByDescending(x => x.IsXpAnomaly)
            .ThenBy(x => x.Name)
            .ToList();
    }

    public async Task<ExerciseDto> CreateExerciseAsync(SaveExerciseRequest request, CancellationToken ct = default)
    {
        var normalizedName = request.Name?.Trim() ?? string.Empty;
        if (await _uow.Exercises.AnyAsync(e => e.Name.ToLower() == normalizedName.ToLower(), ct))
            throw new ConflictException($"Există deja un exercițiu cu numele '{normalizedName}'.");

        var exercise = new Exercise
        {
            Name = normalizedName,
            Description = request.Description?.Trim() ?? string.Empty,
            EffortCoeff = request.EffortCoeff,
            DefaultRestSec = request.DefaultRestSec,
            IsTimed = request.IsTimed,
            SvgMapKey = string.IsNullOrWhiteSpace(request.SvgMapKey) ? "custom_exercise" : request.SvgMapKey.Trim(),
            IsActive = true
        };

        ApplyMuscleMappings(exercise, request.PrimaryMuscleGroupId, request.SecondaryMuscleGroupIds);
        exercise.ValidateBiomechanics();

        await _uow.Exercises.AddAsync(exercise, ct);
        await _uow.SaveChangesAsync(ct);

        var loaded = await _queries.GetExerciseWithMusclesAsync(exercise.Id, ct)
            ?? throw new NotFoundException(nameof(Exercise), exercise.Id);
        return DomainMappers.MapExercise(loaded);
    }

    public async Task<ExerciseDto> UpdateExerciseAsync(Guid exerciseId, SaveExerciseRequest request, CancellationToken ct = default)
    {
        var exercise = await _queries.GetExerciseWithMusclesAsync(exerciseId, ct)
            ?? throw new NotFoundException(nameof(Exercise), exerciseId);

        var normalizedName = request.Name?.Trim() ?? string.Empty;
        if (await _uow.Exercises.AnyAsync(e => e.Id != exerciseId && e.Name.ToLower() == normalizedName.ToLower(), ct))
            throw new ConflictException($"Există deja un alt exercițiu cu numele '{normalizedName}'.");

        exercise.Name = normalizedName;
        exercise.Description = request.Description?.Trim() ?? string.Empty;
        exercise.EffortCoeff = request.EffortCoeff;
        exercise.DefaultRestSec = request.DefaultRestSec;
        exercise.IsTimed = request.IsTimed;
        if (!string.IsNullOrWhiteSpace(request.SvgMapKey))
            exercise.SvgMapKey = request.SvgMapKey.Trim();

        if (request.PrimaryMuscleGroupId < 1 || request.PrimaryMuscleGroupId > 6)
            throw new ValidationException("Grupa musculară principală trebuie să fie între 1 și 6.");

        var desiredMappings = new Dictionary<int, bool> { [request.PrimaryMuscleGroupId] = true };
        if (request.SecondaryMuscleGroupIds is not null)
        {
            foreach (var secId in request.SecondaryMuscleGroupIds.Distinct().Where(id => id != request.PrimaryMuscleGroupId && id >= 1 && id <= 6))
                desiredMappings[secId] = false;
        }

        var toRemove = exercise.ExerciseMuscleGroups
            .Where(m => !desiredMappings.ContainsKey(m.MuscleGroupId))
            .ToList();
        foreach (var rem in toRemove)
        {
            exercise.ExerciseMuscleGroups.Remove(rem);
            _uow.ExerciseMuscleGroups.Remove(rem);
        }

        foreach (var (mgId, isPrimary) in desiredMappings)
        {
            var existing = exercise.ExerciseMuscleGroups.FirstOrDefault(m => m.MuscleGroupId == mgId);
            if (existing is not null)
            {
                existing.IsPrimary = isPrimary;
            }
            else
            {
                var added = new ExerciseMuscleGroup
                {
                    ExerciseId = exercise.Id,
                    MuscleGroupId = mgId,
                    IsPrimary = isPrimary
                };
                exercise.ExerciseMuscleGroups.Add(added);
                await _uow.ExerciseMuscleGroups.AddAsync(added, ct);
            }
        }

        exercise.ValidateBiomechanics();
        _uow.Exercises.Update(exercise);
        await _uow.SaveChangesAsync(ct);

        var reloaded = await _queries.GetExerciseWithMusclesAsync(exerciseId, ct)
            ?? throw new NotFoundException(nameof(Exercise), exerciseId);
        return DomainMappers.MapExercise(reloaded);
    }

    public async Task DeleteExerciseAsync(Guid exerciseId, CancellationToken ct = default)
    {
        var exercise = await _uow.Exercises.GetByIdAsync(exerciseId, ct)
            ?? throw new NotFoundException(nameof(Exercise), exerciseId);

        bool isUsedInHistory = await _uow.WorkoutSets.AnyAsync(s => s.ExerciseId == exerciseId, ct)
            || await _uow.TemplateExercises.AnyAsync(te => te.ExerciseId == exerciseId, ct);

        if (isUsedInHistory)
        {
            exercise.IsActive = false;
            _uow.Exercises.Update(exercise);
        }
        else
        {
            _uow.Exercises.Remove(exercise);
        }

        await _uow.SaveChangesAsync(ct);
    }

    public XpPreviewResponse PreviewXp(XpPreviewRequest request)
    {
        if (request.EffortCoeff < Exercise.MinEffortCoeff || request.EffortCoeff > Exercise.MaxEffortCoeff)
            throw new ValidationException($"Coeficientul Ci trebuie să fie în intervalul [{Exercise.MinEffortCoeff}, {Exercise.MaxEffortCoeff}].");

        return _xpService.PreviewSetXp(request);
    }

    private static void ApplyMuscleMappings(Exercise exercise, int primaryId, IReadOnlyList<int>? secondaryIds)
    {
        if (primaryId < 1 || primaryId > 6)
            throw new ValidationException("Grupa musculară principală trebuie să fie între 1 și 6.");

        exercise.ExerciseMuscleGroups.Add(new ExerciseMuscleGroup
        {
            ExerciseId = exercise.Id,
            MuscleGroupId = primaryId,
            IsPrimary = true
        });

        if (secondaryIds is not null)
        {
            foreach (var secId in secondaryIds.Distinct().Where(id => id != primaryId && id >= 1 && id <= 6))
            {
                exercise.ExerciseMuscleGroups.Add(new ExerciseMuscleGroup
                {
                    ExerciseId = exercise.Id,
                    MuscleGroupId = secId,
                    IsPrimary = false
                });
            }
        }
    }
}
