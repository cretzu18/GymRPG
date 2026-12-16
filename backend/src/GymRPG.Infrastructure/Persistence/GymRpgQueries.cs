using GymRPG.Application.Interfaces;
using GymRPG.Domain.Entities;
using GymRPG.Domain.Enums;
using Microsoft.EntityFrameworkCore;

namespace GymRPG.Infrastructure.Persistence;

public class GymRpgQueries : IGymRpgQueries
{
    private readonly AppDbContext _db;

    public GymRpgQueries(AppDbContext db)
    {
        _db = db;
    }

    public Task<List<MuscleGroup>> GetAllMuscleGroupsAsync(CancellationToken ct = default)
        => _db.MuscleGroups.AsNoTracking().OrderBy(m => m.Id).ToListAsync(ct);

    public Task<List<Exercise>> GetExercisesWithMusclesAsync(bool includeInactive = false, CancellationToken ct = default)
    {
        var query = _db.Exercises
            .AsNoTracking()
            .Include(e => e.ExerciseMuscleGroups)
                .ThenInclude(em => em.MuscleGroup)
            .AsQueryable();

        if (!includeInactive)
            query = query.Where(e => e.IsActive);

        return query.OrderBy(e => e.Name).ToListAsync(ct);
    }

    public Task<Exercise?> GetExerciseWithMusclesAsync(Guid exerciseId, CancellationToken ct = default)
        => _db.Exercises
            .Include(e => e.ExerciseMuscleGroups)
                .ThenInclude(em => em.MuscleGroup)
            .FirstOrDefaultAsync(e => e.Id == exerciseId, ct);

    public Task<List<Exercise>> GetExercisesByIdsWithMusclesAsync(IEnumerable<Guid> exerciseIds, bool activeOnly = false, CancellationToken ct = default)
    {
        var idSet = exerciseIds.Distinct().ToList();
        var query = _db.Exercises
            .AsNoTracking()
            .Include(e => e.ExerciseMuscleGroups)
                .ThenInclude(em => em.MuscleGroup)
            .Where(e => idSet.Contains(e.Id));

        if (activeOnly)
            query = query.Where(e => e.IsActive);

        return query.ToListAsync(ct);
    }

    public Task<List<WorkoutTemplate>> GetUserTemplatesWithExercisesAsync(Guid userId, CancellationToken ct = default)
        => _db.WorkoutTemplates
            .AsNoTracking()
            .Include(t => t.Exercises.OrderBy(te => te.SortOrder))
                .ThenInclude(te => te.Exercise)
                    .ThenInclude(e => e.ExerciseMuscleGroups)
                        .ThenInclude(em => em.MuscleGroup)
            .Where(t => t.UserId == userId)
            .OrderByDescending(t => t.CreatedAtUtc)
            .ToListAsync(ct);

    public Task<WorkoutTemplate?> GetTemplateWithExercisesAsync(Guid templateId, CancellationToken ct = default)
        => _db.WorkoutTemplates
            .AsNoTracking()
            .Include(t => t.Exercises.OrderBy(te => te.SortOrder))
                .ThenInclude(te => te.Exercise)
                    .ThenInclude(e => e.ExerciseMuscleGroups)
                        .ThenInclude(em => em.MuscleGroup)
            .FirstOrDefaultAsync(t => t.Id == templateId, ct);

    public async Task<Dictionary<Guid, List<WorkoutSet>>> GetLastSetsForExercisesAsync(
        Guid userId,
        IEnumerable<Guid> exerciseIds,
        CancellationToken ct = default)
    {
        var ids = exerciseIds.Distinct().ToList();
        if (ids.Count == 0)
            return new Dictionary<Guid, List<WorkoutSet>>();

        var latestEntries = await _db.WorkoutSets
            .AsNoTracking()
            .Where(s => s.Session.UserId == userId && ids.Contains(s.ExerciseId))
            .OrderByDescending(s => s.Session.CompletedAtUtc)
            .Select(s => new { s.ExerciseId, s.SessionId })
            .ToListAsync(ct);

        var latestSessionByExercise = new Dictionary<Guid, Guid>();
        foreach (var entry in latestEntries)
        {
            if (!latestSessionByExercise.ContainsKey(entry.ExerciseId))
                latestSessionByExercise[entry.ExerciseId] = entry.SessionId;
        }

        if (latestSessionByExercise.Count == 0)
            return new Dictionary<Guid, List<WorkoutSet>>();

        var latestSessionIds = latestSessionByExercise.Values.Distinct().ToList();
        var matchedSets = await _db.WorkoutSets
            .AsNoTracking()
            .Where(s => latestSessionIds.Contains(s.SessionId) && ids.Contains(s.ExerciseId))
            .OrderBy(s => s.SetOrder)
            .ToListAsync(ct);

        var result = new Dictionary<Guid, List<WorkoutSet>>();
        foreach (var set in matchedSets)
        {
            if (latestSessionByExercise.TryGetValue(set.ExerciseId, out var targetSessionId) && set.SessionId == targetSessionId)
            {
                if (!result.TryGetValue(set.ExerciseId, out var list))
                {
                    list = new List<WorkoutSet>();
                    result[set.ExerciseId] = list;
                }
                list.Add(set);
            }
        }

        return result;
    }

    public Task<DateTime?> GetLatestSessionCompletedAtUtcAsync(Guid userId, CancellationToken ct = default)
        => _db.WorkoutSessions
            .AsNoTracking()
            .Where(s => s.UserId == userId)
            .OrderByDescending(s => s.CompletedAtUtc)
            .Select(s => (DateTime?)s.CompletedAtUtc)
            .FirstOrDefaultAsync(ct);

    public Task<User?> GetUserWithFullProfileAsync(Guid userId, CancellationToken ct = default)
        => _db.Users
            .Include(u => u.MuscleProgress)
                .ThenInclude(mp => mp.MuscleGroup)
            .Include(u => u.UserBadges)
                .ThenInclude(ub => ub.Badge)
            .FirstOrDefaultAsync(u => u.Id == userId, ct);

    public Task<List<UserMuscleProgress>> GetUserMuscleProgressAsync(Guid userId, bool track = false, CancellationToken ct = default)
    {
        var q = _db.UserMuscleProgresses
            .Include(mp => mp.MuscleGroup)
            .Where(mp => mp.UserId == userId)
            .OrderBy(mp => mp.MuscleGroupId);

        return track ? q.ToListAsync(ct) : q.AsNoTracking().ToListAsync(ct);
    }

    public Task<List<WorkoutSession>> GetUserSessionsWithSetsAsync(
        Guid userId,
        DateTime? sinceUtc = null,
        int? take = null,
        CancellationToken ct = default)
    {
        var query = _db.WorkoutSessions
            .AsNoTracking()
            .Include(s => s.Sets)
                .ThenInclude(set => set.Exercise)
                    .ThenInclude(ex => ex.ExerciseMuscleGroups)
            .Where(s => s.UserId == userId);

        if (sinceUtc.HasValue)
            query = query.Where(s => s.CompletedAtUtc >= sinceUtc.Value);

        query = query.OrderByDescending(s => s.CompletedAtUtc);

        if (take.HasValue)
            query = query.Take(Math.Max(1, take.Value));

        return query.ToListAsync(ct);
    }

    public async Task<Dictionary<Guid, AthleteSessionSummary>> GetAthleteSessionSummariesAsync(
        IEnumerable<Guid> athleteIds,
        DateTime since30dUtc,
        CancellationToken ct = default)
    {
        var ids = athleteIds.Distinct().ToList();
        if (ids.Count == 0)
            return new Dictionary<Guid, AthleteSessionSummary>();

        var rows = await _db.WorkoutSessions
            .AsNoTracking()
            .Where(s => ids.Contains(s.UserId))
            .Select(s => new { s.UserId, s.CompletedAtUtc, s.TimerCompliance })
            .ToListAsync(ct);

        return rows
            .GroupBy(r => r.UserId)
            .ToDictionary(
                g => g.Key,
                g =>
                {
                    var last30 = g.Where(x => x.CompletedAtUtc >= since30dUtc).ToList();
                    double avgCompliance = last30.Count > 0 ? Math.Round(last30.Average(x => x.TimerCompliance), 1) : 0.0;
                    DateTime lastWorkout = g.Max(x => x.CompletedAtUtc);
                    return new AthleteSessionSummary(g.Key, last30.Count, avgCompliance, lastWorkout);
                });
    }

    public Task<List<PersonalQuest>> GetUserQuestsWithMusclesAsync(Guid userId, bool track = false, CancellationToken ct = default)
    {
        var q = _db.PersonalQuests
            .Include(pq => pq.MuscleGroup)
            .Where(pq => pq.UserId == userId)
            .OrderBy(pq => pq.IsCompleted)
            .ThenByDescending(pq => pq.CreatedAtUtc);

        return track ? q.ToListAsync(ct) : q.AsNoTracking().ToListAsync(ct);
    }

    public Task<List<UserBadge>> GetUserBadgesAsync(Guid userId, CancellationToken ct = default)
        => _db.UserBadges
            .AsNoTracking()
            .Include(ub => ub.Badge)
            .Where(ub => ub.UserId == userId)
            .OrderByDescending(ub => ub.UnlockedAtUtc)
            .ToListAsync(ct);

    public Task<List<SymbolicBadge>> GetAllBadgesAsync(CancellationToken ct = default)
        => _db.SymbolicBadges
            .AsNoTracking()
            .OrderBy(b => b.Category)
            .ThenBy(b => b.Tier)
            .ToListAsync(ct);

    public Task<List<TrainerAthleteAccess>> GetAthleteTrainerGrantsAsync(Guid athleteId, CancellationToken ct = default)
        => _db.TrainerAthleteAccesses
            .AsNoTracking()
            .Where(a => a.AthleteId == athleteId && a.IsActive)
            .ToListAsync(ct);

    public Task<List<User>> GetAllTrainersAsync(CancellationToken ct = default)
        => _db.Users
            .AsNoTracking()
            .Where(u => u.Role == UserRole.Trainer)
            .OrderBy(u => u.FullName)
            .ToListAsync(ct);

    public Task<bool> IsTrainerWhitelistedAsync(Guid trainerId, Guid athleteId, CancellationToken ct = default)
        => _db.TrainerAthleteAccesses
            .AnyAsync(a => a.TrainerId == trainerId && a.AthleteId == athleteId && a.IsActive, ct);

    public async Task<List<(User Athlete, bool IsWhitelisted)>> GetAthletesVisibleToTrainerAsync(
        Guid trainerId,
        string? search = null,
        CancellationToken ct = default)
    {
        var whitelistedIds = (await _db.TrainerAthleteAccesses
            .AsNoTracking()
            .Where(a => a.TrainerId == trainerId && a.IsActive)
            .Select(a => a.AthleteId)
            .ToListAsync(ct)).ToHashSet();

        var query = _db.Users
            .AsNoTracking()
            .Include(u => u.MuscleProgress)
                .ThenInclude(mp => mp.MuscleGroup)
            .Where(u => u.Role == UserRole.Athlete &&
                (u.VisibilityMode == ProfileVisibility.Public ||
                 (u.VisibilityMode == ProfileVisibility.TrainersOnly && whitelistedIds.Contains(u.Id))));

        var athletes = await query.OrderBy(u => u.FullName).ToListAsync(ct);

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim();
            athletes = athletes
                .Where(u =>
                    u.Username.Contains(term, StringComparison.OrdinalIgnoreCase) ||
                    u.FullName.Contains(term, StringComparison.OrdinalIgnoreCase) ||
                    u.Id.ToString().Contains(term, StringComparison.OrdinalIgnoreCase))
                .ToList();
        }

        return athletes.Select(a => (a, whitelistedIds.Contains(a.Id))).ToList();
    }

    public Task<List<User>> GetPublicAthletesWithProgressAndBadgesAsync(CancellationToken ct = default)
        => _db.Users
            .AsNoTracking()
            .Include(u => u.MuscleProgress)
            .Include(u => u.UserBadges)
                .ThenInclude(ub => ub.Badge)
            .Where(u => u.Role == UserRole.Athlete && u.VisibilityMode == ProfileVisibility.Public)
            .ToListAsync(ct);

    public async Task<Dictionary<Guid, int>> GetWeeklyXpByUserIdsAsync(
        IEnumerable<Guid> userIds,
        DateTime sinceUtc,
        CancellationToken ct = default)
    {
        var ids = userIds.Distinct().ToList();
        if (ids.Count == 0) return new Dictionary<Guid, int>();

        var rows = await _db.WorkoutSessions
            .AsNoTracking()
            .Where(s => ids.Contains(s.UserId) && s.CompletedAtUtc >= sinceUtc)
            .GroupBy(s => s.UserId)
            .Select(g => new { UserId = g.Key, WeeklyXp = g.Sum(s => s.XpEarned) })
            .ToListAsync(ct);

        return rows.ToDictionary(r => r.UserId, r => r.WeeklyXp);
    }

    public async Task<Dictionary<Guid, LatestRankShift>> GetLatestRankShiftsAsync(
        IEnumerable<Guid> userIds,
        DateTime sinceUtc,
        CancellationToken ct = default)
    {
        var ids = userIds.Distinct().ToList();
        if (ids.Count == 0) return new Dictionary<Guid, LatestRankShift>();

        var sessions = await _db.WorkoutSessions
            .AsNoTracking()
            .Where(s => ids.Contains(s.UserId) && s.CompletedAtUtc >= sinceUtc && s.RankBefore != null && s.RankAfter != null)
            .OrderByDescending(s => s.CompletedAtUtc)
            .Select(s => new { s.UserId, s.RankBefore, s.RankAfter })
            .ToListAsync(ct);

        var result = new Dictionary<Guid, LatestRankShift>();
        foreach (var s in sessions)
        {
            if (!result.ContainsKey(s.UserId))
                result[s.UserId] = new LatestRankShift(s.UserId, s.RankBefore, s.RankAfter);
        }
        return result;
    }

    public async Task<List<ExerciseUsageAggregate>> GetExerciseUsageAggregatesAsync(CancellationToken ct = default)
    {
        var bySession = await _db.WorkoutSets
            .AsNoTracking()
            .GroupBy(s => new { s.ExerciseId, s.SessionId })
            .Select(g => new
            {
                g.Key.ExerciseId,
                SetsCount = g.Count(),
                TotalXp = g.Sum(x => x.XpAwardedSnapshot)
            })
            .ToListAsync(ct);

        return bySession
            .GroupBy(s => s.ExerciseId)
            .Select(g => new ExerciseUsageAggregate(
                g.Key,
                g.Count(),
                g.Sum(x => x.SetsCount),
                Math.Round(g.Sum(x => x.TotalXp), 2)))
            .ToList();
    }
}
