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
    Task<ExerciseDto> ReactivateExerciseAsync(Guid exerciseId, CancellationToken ct = default);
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
                bool isAnomaly = x.Exercise.IsActive
                    && x.SessionsCount >= 2
                    && groupAvg > 0
                    && x.Exercise.EffortCoeff >= 1.20
                    && x.AvgXpPerSession > groupAvg * 1.85
                    && x.AvgXpPerSession >= 250;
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
        var description = request.Description?.Trim() ?? string.Empty;
        var svgMapKey = string.IsNullOrWhiteSpace(request.SvgMapKey) ? "custom_exercise" : request.SvgMapKey.Trim();

        ValidateSaveExerciseInputs(normalizedName, description, request.EffortCoeff, request.DefaultRestSec, svgMapKey, request.PrimaryMuscleGroupId, request.SecondaryMuscleGroupIds);

        if (await ExerciseNameExistsAsync(normalizedName, excludeId: null, ct))
            throw new ConflictException($"Există deja un exercițiu cu numele '{normalizedName}'.");

        var exercise = new Exercise
        {
            Name = normalizedName,
            Description = description,
            EffortCoeff = request.EffortCoeff,
            DefaultRestSec = request.DefaultRestSec,
            IsTimed = request.IsTimed,
            SvgMapKey = svgMapKey,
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
        var description = request.Description?.Trim() ?? string.Empty;
        var svgMapKey = string.IsNullOrWhiteSpace(request.SvgMapKey) ? exercise.SvgMapKey : request.SvgMapKey.Trim();

        // Validăm complet ÎNAINTE de a muta entitatea tracked în ChangeTracker
        ValidateSaveExerciseInputs(normalizedName, description, request.EffortCoeff, request.DefaultRestSec, svgMapKey, request.PrimaryMuscleGroupId, request.SecondaryMuscleGroupIds);

        if (await ExerciseNameExistsAsync(normalizedName, excludeId: exerciseId, ct))
            throw new ConflictException($"Există deja un alt exercițiu cu numele '{normalizedName}'.");

        var desiredMappings = new Dictionary<int, bool> { [request.PrimaryMuscleGroupId] = true };
        if (request.SecondaryMuscleGroupIds is not null)
        {
            foreach (var secId in request.SecondaryMuscleGroupIds.Distinct().Where(id => id != request.PrimaryMuscleGroupId))
                desiredMappings[secId] = false;
        }

        int previousRestSec = exercise.DefaultRestSec;
        exercise.Name = normalizedName;
        exercise.Description = description;
        exercise.EffortCoeff = request.EffortCoeff;
        exercise.DefaultRestSec = request.DefaultRestSec;
        exercise.IsTimed = request.IsTimed;
        exercise.SvgMapKey = svgMapKey;

        // Propagăm noul timp de pauză calibrat către șabloanele care foloseau valoarea implicită anterioară (Scenariul 4!)
        if (request.DefaultRestSec != previousRestSec)
        {
            var matchingTemplateExercises = await _uow.TemplateExercises.ListAsync(
                te => te.ExerciseId == exerciseId && te.RestSec == previousRestSec, ct);
            foreach (var te in matchingTemplateExercises)
            {
                te.RestSec = request.DefaultRestSec;
                _uow.TemplateExercises.Update(te);
            }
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

    public async Task<ExerciseDto> ReactivateExerciseAsync(Guid exerciseId, CancellationToken ct = default)
    {
        var exercise = await _queries.GetExerciseWithMusclesAsync(exerciseId, ct)
            ?? throw new NotFoundException(nameof(Exercise), exerciseId);

        if (!exercise.IsActive)
        {
            exercise.IsActive = true;
            _uow.Exercises.Update(exercise);
            await _uow.SaveChangesAsync(ct);
        }

        return DomainMappers.MapExercise(exercise);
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
        if (!double.IsFinite(request.EffortCoeff) || request.EffortCoeff < Exercise.MinEffortCoeff || request.EffortCoeff > Exercise.MaxEffortCoeff)
            throw new ValidationException($"Coeficientul Ci trebuie să fie în intervalul [{Exercise.MinEffortCoeff}, {Exercise.MaxEffortCoeff}].");

        if (!double.IsFinite(request.WeightKg) || request.WeightKg < 0 || request.WeightKg > 1000)
            throw new ValidationException("Greutatea de simulare trebuie să fie între 0 și 1000 kg.");

        if (request.Reps < 0 || request.Reps > 500)
            throw new ValidationException("Numărul de repetări trebuie să fie între 0 și 500.");

        if (request.ExecutionSec < 0 || request.ExecutionSec > 3600)
            throw new ValidationException("Durata de execuție trebuie să fie între 0 și 3600 secunde.");

        return _xpService.PreviewSetXp(request);
    }

    private async Task<bool> ExerciseNameExistsAsync(string name, Guid? excludeId, CancellationToken ct)
    {
        var allExercises = await _queries.GetExercisesWithMusclesAsync(includeInactive: true, ct);
        return allExercises.Any(e =>
            (!excludeId.HasValue || e.Id != excludeId.Value) &&
            string.Equals(e.Name, name, StringComparison.OrdinalIgnoreCase));
    }

    private static void ValidateSaveExerciseInputs(
        string name,
        string description,
        double effortCoeff,
        int defaultRestSec,
        string svgMapKey,
        int primaryMuscleGroupId,
        IReadOnlyList<int>? secondaryMuscleGroupIds)
    {
        if (string.IsNullOrWhiteSpace(name))
            throw new ValidationException("Numele exercițiului este obligatoriu.");
        if (name.Length > 120)
            throw new ValidationException("Numele exercițiului nu poate depăși 120 de caractere.");
        if (description.Length > 400)
            throw new ValidationException("Descrierea exercițiului nu poate depăși 400 de caractere.");
        if (svgMapKey.Length > 64)
            throw new ValidationException("Cheia SVG nu poate depăși 64 de caractere.");
        if (!double.IsFinite(effortCoeff) || effortCoeff < Exercise.MinEffortCoeff || effortCoeff > Exercise.MaxEffortCoeff)
            throw new ValidationException($"Coeficientul biomecanic Ci trebuie să fie în intervalul [{Exercise.MinEffortCoeff}, {Exercise.MaxEffortCoeff}].");
        if (defaultRestSec < Exercise.MinRestSec || defaultRestSec > Exercise.MaxRestSec)
            throw new ValidationException($"Timpul de pauză recomandat trebuie să fie între {Exercise.MinRestSec} și {Exercise.MaxRestSec} secunde.");
        if (primaryMuscleGroupId < 1 || primaryMuscleGroupId > 6)
            throw new ValidationException("Grupa musculară principală trebuie să fie între 1 și 6.");

        if (secondaryMuscleGroupIds is not null)
        {
            foreach (var secId in secondaryMuscleGroupIds)
            {
                if (secId < 1 || secId > 6)
                    throw new ValidationException($"Grupa musculară secundară '{secId}' este invalidă (trebuie între 1 și 6).");
            }
        }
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
            foreach (var secId in secondaryIds.Distinct().Where(id => id != primaryId))
            {
                if (secId < 1 || secId > 6)
                    throw new ValidationException($"Grupa musculară secundară '{secId}' este invalidă (trebuie între 1 și 6).");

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
