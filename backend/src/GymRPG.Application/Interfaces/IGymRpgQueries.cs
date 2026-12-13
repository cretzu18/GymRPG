using GymRPG.Domain.Entities;

namespace GymRPG.Application.Interfaces;

public record ExerciseUsageAggregate(
    Guid ExerciseId,
    int SessionsCount,
    int SetsCount,
    double TotalXpAwarded
);

public record LatestRankShift(
    Guid UserId,
    int? RankBefore,
    int? RankAfter
);

public record AthleteSessionSummary(
    Guid UserId,
    int SessionsLast30Days,
    double AverageTimerCompliance,
    DateTime? LastWorkoutAtUtc
);

public interface IGymRpgQueries
{
    Task<List<MuscleGroup>> GetAllMuscleGroupsAsync(CancellationToken ct = default);
    Task<List<Exercise>> GetExercisesWithMusclesAsync(bool includeInactive = false, CancellationToken ct = default);
    Task<Exercise?> GetExerciseWithMusclesAsync(Guid exerciseId, CancellationToken ct = default);
    Task<List<Exercise>> GetExercisesByIdsWithMusclesAsync(IEnumerable<Guid> exerciseIds, bool activeOnly = false, CancellationToken ct = default);

    Task<List<WorkoutTemplate>> GetUserTemplatesWithExercisesAsync(Guid userId, CancellationToken ct = default);
    Task<WorkoutTemplate?> GetTemplateWithExercisesAsync(Guid templateId, CancellationToken ct = default);

    Task<Dictionary<Guid, List<WorkoutSet>>> GetLastSetsForExercisesAsync(Guid userId, IEnumerable<Guid> exerciseIds, CancellationToken ct = default);
    Task<DateTime?> GetLatestSessionCompletedAtUtcAsync(Guid userId, CancellationToken ct = default);

    Task<User?> GetUserWithFullProfileAsync(Guid userId, CancellationToken ct = default);
    Task<List<UserMuscleProgress>> GetUserMuscleProgressAsync(Guid userId, bool track = false, CancellationToken ct = default);
    Task<List<WorkoutSession>> GetUserSessionsWithSetsAsync(Guid userId, DateTime? sinceUtc = null, int? take = null, CancellationToken ct = default);
    Task<Dictionary<Guid, AthleteSessionSummary>> GetAthleteSessionSummariesAsync(IEnumerable<Guid> athleteIds, DateTime since30dUtc, CancellationToken ct = default);
    Task<List<PersonalQuest>> GetUserQuestsWithMusclesAsync(Guid userId, bool track = false, CancellationToken ct = default);
    Task<List<UserBadge>> GetUserBadgesAsync(Guid userId, CancellationToken ct = default);
    Task<List<SymbolicBadge>> GetAllBadgesAsync(CancellationToken ct = default);

    Task<List<TrainerAthleteAccess>> GetAthleteTrainerGrantsAsync(Guid athleteId, CancellationToken ct = default);
    Task<List<User>> GetAllTrainersAsync(CancellationToken ct = default);
    Task<bool> IsTrainerWhitelistedAsync(Guid trainerId, Guid athleteId, CancellationToken ct = default);
    Task<List<(User Athlete, bool IsWhitelisted)>> GetAthletesVisibleToTrainerAsync(Guid trainerId, string? search = null, CancellationToken ct = default);

    Task<List<User>> GetPublicAthletesWithProgressAndBadgesAsync(CancellationToken ct = default);
    Task<Dictionary<Guid, int>> GetWeeklyXpByUserIdsAsync(IEnumerable<Guid> userIds, DateTime sinceUtc, CancellationToken ct = default);
    Task<Dictionary<Guid, LatestRankShift>> GetLatestRankShiftsAsync(IEnumerable<Guid> userIds, DateTime sinceUtc, CancellationToken ct = default);

    Task<List<ExerciseUsageAggregate>> GetExerciseUsageAggregatesAsync(CancellationToken ct = default);
}
