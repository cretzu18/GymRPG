using System.Collections.Concurrent;
using GymRPG.Application.DTOs.Auth;
using GymRPG.Application.DTOs.Profile;
using GymRPG.Application.Interfaces;
using GymRPG.Application.Services.Gamification;
using GymRPG.Domain.Entities;
using GymRPG.Domain.Enums;
using GymRPG.Domain.Exceptions;

namespace GymRPG.Application.Services;

public interface IProfileService
{
    Task<DashboardDto> GetDashboardAsync(Guid userId, CancellationToken ct = default);
    Task<ProfileDetailDto> GetProfileDetailAsync(Guid userId, CancellationToken ct = default);
    Task<CurrentUserDto> UpdateVisibilityAsync(Guid userId, ProfileVisibility visibility, CancellationToken ct = default);
    Task GrantTrainerAccessAsync(Guid athleteId, Guid trainerId, CancellationToken ct = default);
    Task RevokeTrainerAccessAsync(Guid athleteId, Guid trainerId, CancellationToken ct = default);
    Task<PersonalQuestDto> CreatePersonalQuestAsync(Guid userId, CreatePersonalQuestRequest request, CancellationToken ct = default);
    Task<ClaimQuestRewardResponse> ClaimPersonalQuestRewardAsync(Guid userId, Guid questId, CancellationToken ct = default);
    Task DeletePersonalQuestAsync(Guid userId, Guid questId, CancellationToken ct = default);
    Task EquipBadgeAsync(Guid userId, Guid badgeId, CancellationToken ct = default);
}

public class ProfileService : IProfileService
{
    private static readonly ConcurrentDictionary<Guid, SemaphoreSlim> UserClaimLocks = new();
    private readonly IUnitOfWork _uow;
    private readonly IGymRpgQueries _queries;
    private readonly IXpCalculationService _xpService;
    private readonly ISymbolicRewardService _rewardService;
    private readonly IGamificationStrategyResolver _strategyResolver;
    private readonly ILeaderboardService _leaderboardService;
    private readonly IWeeklyQuestService _weeklyQuestService;

    public ProfileService(
        IUnitOfWork uow,
        IGymRpgQueries queries,
        IXpCalculationService xpService,
        ISymbolicRewardService rewardService,
        IGamificationStrategyResolver strategyResolver,
        ILeaderboardService leaderboardService,
        IWeeklyQuestService weeklyQuestService)
    {
        _uow = uow;
        _queries = queries;
        _xpService = xpService;
        _rewardService = rewardService;
        _strategyResolver = strategyResolver;
        _leaderboardService = leaderboardService;
        _weeklyQuestService = weeklyQuestService;
    }

    public async Task<DashboardDto> GetDashboardAsync(Guid userId, CancellationToken ct = default)
    {
        var user = await _uow.Users.GetByIdAsync(userId, ct)
            ?? throw new NotFoundException(nameof(User), userId);

        if (user.Role == UserRole.Athlete)
            await _weeklyQuestService.EnsureWeeklyQuestsForUserAsync(userId, ct);

        var progress = await _queries.GetUserMuscleProgressAsync(userId, track: false, ct);
        var quests = await _queries.GetUserQuestsWithMusclesAsync(userId, track: false, ct);
        var templates = await _queries.GetUserTemplatesWithExercisesAsync(userId, ct);
        var sessions30d = await _queries.GetUserSessionsWithSetsAsync(userId, DateTime.UtcNow.AddDays(-30), ct: ct);

        int avgLevel = progress.Count > 0 ? (int)Math.Round(progress.Average(p => p.Level)) : 1;
        double symmetry = _xpService.CalculateSymmetryIndex(progress.Select(p => p.Level).ToList());
        double avgCompliance = sessions30d.Count > 0 ? Math.Round(sessions30d.Average(s => s.TimerCompliance), 1) : 0.0;

        int? weeklyRank = null;
        int? pointsToNext = null;
        if (user.VisibilityMode == ProfileVisibility.Public)
        {
            var lb = await _leaderboardService.GetLeaderboardAsync(userId, "xp", ct);
            weeklyRank = lb.CurrentUserRank;
            pointsToNext = lb.PointsToNextRank;
        }

        var strategy = _strategyResolver.Resolve(user.VisibilityMode).StrategyName;

        return new DashboardDto(
            MapCurrentUser(user),
            strategy,
            avgLevel,
            symmetry,
            sessions30d.Count,
            avgCompliance,
            weeklyRank,
            pointsToNext,
            quests.Select(DomainMappers.MapQuest).ToList(),
            templates.Select(DomainMappers.MapTemplate).ToList(),
            sessions30d.Take(5).Select(DomainMappers.MapSessionHistory).ToList());
    }

    public async Task<ProfileDetailDto> GetProfileDetailAsync(Guid userId, CancellationToken ct = default)
    {
        var user = await _queries.GetUserWithFullProfileAsync(userId, ct)
            ?? throw new NotFoundException(nameof(User), userId);

        var progress = user.MuscleProgress.OrderBy(p => p.MuscleGroupId).ToList();
        var sessions30d = await _queries.GetUserSessionsWithSetsAsync(userId, DateTime.UtcNow.AddDays(-30), ct: ct);
        var radarAxes = DomainMappers.BuildRadarAxes(progress, sessions30d, _xpService);

        double symmetry = _xpService.CalculateSymmetryIndex(progress.Select(p => p.Level).ToList());
        string weakest = progress.OrderBy(p => p.Level).ThenBy(p => p.TotalXp).FirstOrDefault()?.MuscleGroup?.Name ?? "N/A";

        var allBadges = await _queries.GetAllBadgesAsync(ct);
        var ownedByBadgeId = user.UserBadges.ToDictionary(ub => ub.BadgeId);

        var unlocked = user.UserBadges
            .OrderByDescending(ub => ub.IsEquipped)
            .ThenByDescending(ub => ub.UnlockedAtUtc)
            .Select(ub => DomainMappers.MapBadge(ub.Badge, ub.IsEquipped, ub.UnlockedAtUtc))
            .ToList();

        var locked = allBadges
            .Where(b => !ownedByBadgeId.ContainsKey(b.Id))
            .Select(b => DomainMappers.MapBadge(b, false, null))
            .ToList();

        var grants = (await _queries.GetAthleteTrainerGrantsAsync(userId, ct)).ToDictionary(g => g.TrainerId);
        var allTrainers = await _queries.GetAllTrainersAsync(ct);
        var trainerDtos = allTrainers.Select(t =>
        {
            bool granted = grants.TryGetValue(t.Id, out var g);
            return new TrainerSummaryDto(t.Id, t.Username, t.FullName, t.Email, granted, g?.GrantedAtUtc);
        }).ToList();

        var strategy = _strategyResolver.Resolve(user.VisibilityMode).StrategyName;

        return new ProfileDetailDto(
            MapCurrentUser(user),
            strategy,
            symmetry,
            weakest,
            radarAxes,
            unlocked,
            locked,
            trainerDtos);
    }

    public async Task<CurrentUserDto> UpdateVisibilityAsync(Guid userId, ProfileVisibility visibility, CancellationToken ct = default)
    {
        if (!Enum.IsDefined(typeof(ProfileVisibility), visibility))
            throw new ValidationException("Modul de vizibilitate selectat este invalid.");

        var user = await _uow.Users.GetByIdAsync(userId, ct)
            ?? throw new NotFoundException(nameof(User), userId);

        user.VisibilityMode = visibility;
        _uow.Users.Update(user);
        await _uow.SaveChangesAsync(ct);

        return MapCurrentUser(user);
    }

    public async Task GrantTrainerAccessAsync(Guid athleteId, Guid trainerId, CancellationToken ct = default)
    {
        if (athleteId == trainerId)
            throw new ValidationException("Nu vă puteți acorda acces propriului cont.");

        var athlete = await _uow.Users.GetByIdAsync(athleteId, ct)
            ?? throw new NotFoundException(nameof(User), athleteId);
        if (athlete.Role != UserRole.Athlete)
            throw new ForbiddenAccessException("Doar sportivii pot acorda acces antrenorilor.");

        var trainer = await _uow.Users.GetByIdAsync(trainerId, ct)
            ?? throw new NotFoundException(nameof(User), trainerId);

        if (trainer.Role != UserRole.Trainer)
            throw new ValidationException("Utilizatorul selectat nu are rolul de Antrenor.");

        var existing = await _uow.TrainerAthleteAccesses.FirstOrDefaultAsync(
            a => a.AthleteId == athleteId && a.TrainerId == trainerId, ct);

        if (existing is not null)
        {
            existing.IsActive = true;
            existing.GrantedAtUtc = DateTime.UtcNow;
            existing.RevokedAtUtc = null;
            _uow.TrainerAthleteAccesses.Update(existing);
        }
        else
        {
            await _uow.TrainerAthleteAccesses.AddAsync(new TrainerAthleteAccess
            {
                AthleteId = athleteId,
                TrainerId = trainerId,
                IsActive = true,
                GrantedAtUtc = DateTime.UtcNow
            }, ct);
        }

        // Dacă profilul era complet Privat, comutăm automat pe TrainersOnly pentru UX fluid
        if (athlete.VisibilityMode == ProfileVisibility.Private)
        {
            athlete.VisibilityMode = ProfileVisibility.TrainersOnly;
            _uow.Users.Update(athlete);
        }

        await _uow.SaveChangesAsync(ct);
    }

    public async Task RevokeTrainerAccessAsync(Guid athleteId, Guid trainerId, CancellationToken ct = default)
    {
        var existing = await _uow.TrainerAthleteAccesses.FirstOrDefaultAsync(
            a => a.AthleteId == athleteId && a.TrainerId == trainerId && a.IsActive, ct);

        if (existing is null)
            return;

        existing.IsActive = false;
        existing.RevokedAtUtc = DateTime.UtcNow;
        _uow.TrainerAthleteAccesses.Update(existing);
        await _uow.SaveChangesAsync(ct);
    }

    public async Task<PersonalQuestDto> CreatePersonalQuestAsync(Guid userId, CreatePersonalQuestRequest request, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(request.Title))
            throw new ValidationException("Titlul misiunii personale este obligatoriu.");

        var title = request.Title.Trim();
        var description = request.Description?.Trim() ?? string.Empty;

        if (title.Length > 160)
            throw new ValidationException("Titlul misiunii nu poate depăși 160 de caractere.");
        if (description.Length > 400)
            throw new ValidationException("Descrierea misiunii nu poate depăși 400 de caractere.");
        if (!Enum.IsDefined(typeof(QuestType), request.Type))
            throw new ValidationException("Tipul misiunii este invalid.");
        if (!double.IsFinite(request.TargetValue) || request.TargetValue <= 0)
            throw new ValidationException("Valoarea țintă trebuie să fie pozitivă.");

        switch (request.Type)
        {
            case QuestType.Timer when request.TargetValue < 50 || request.TargetValue > 100:
                throw new ValidationException("Ținta pentru cronometru trebuie să fie între 50% și 100%.");
            case QuestType.Streak when request.TargetValue < 1 || request.TargetValue > 365:
                throw new ValidationException("Ținta pentru streak trebuie să fie între 1 și 365 de sesiuni.");
            case QuestType.Volume when request.TargetValue < 100 || request.TargetValue > 1_000_000:
                throw new ValidationException("Ținta de volum trebuie să fie între 100 și 1.000.000 kg.");
        }

        MuscleGroup? muscleGroup = null;
        if (request.Type == QuestType.Volume && request.MuscleGroupId.HasValue)
        {
            muscleGroup = await _uow.MuscleGroups.GetByIdAsync(request.MuscleGroupId.Value, ct)
                ?? throw new NotFoundException(nameof(MuscleGroup), request.MuscleGroupId.Value);
        }

        var quest = new PersonalQuest
        {
            UserId = userId,
            Title = title,
            Description = description,
            Type = request.Type,
            MuscleGroupId = request.Type == QuestType.Volume ? request.MuscleGroupId : null,
            TargetValue = Math.Round(request.TargetValue, 1),
            CurrentProgress = 0,
            XpReward = Math.Clamp(request.XpReward, 50, 1000),
            IsCompleted = false,
            CreatedAtUtc = DateTime.UtcNow
        };

        await _uow.PersonalQuests.AddAsync(quest, ct);
        await _uow.SaveChangesAsync(ct);
        quest.MuscleGroup = muscleGroup;

        return DomainMappers.MapQuest(quest);
    }

    public async Task<ClaimQuestRewardResponse> ClaimPersonalQuestRewardAsync(Guid userId, Guid questId, CancellationToken ct = default)
    {
        var userLock = UserClaimLocks.GetOrAdd(userId, _ => new SemaphoreSlim(1, 1));
        await userLock.WaitAsync(ct);
        try
        {
            return await _uow.ExecuteInTransactionAsync(async token =>
            {
                var quest = await _uow.PersonalQuests.GetByIdAsync(questId, token)
                    ?? throw new NotFoundException(nameof(PersonalQuest), questId);

                if (quest.UserId != userId)
                    throw new ForbiddenAccessException("Nu aveți acces la această misiune.");

                if (!quest.IsCompleted)
                    throw new ValidationException("Misiunea nu este încă finalizată.");

                if (quest.IsRewardClaimed)
                    throw new ValidationException("Recompensa XP pentru această misiune a fost deja revendicată.");

                var user = await _uow.Users.GetByIdAsync(userId, token)
                    ?? throw new NotFoundException(nameof(User), userId);

                var prevTier = user.AvatarTier;
                quest.IsRewardClaimed = true;
                quest.ClaimedAtUtc = DateTime.UtcNow;
                _uow.PersonalQuests.Update(quest);

                user.TotalXp += quest.XpReward;
                user.AvatarTier = _rewardService.EvaluateAvatarTier(user);
                _uow.Users.Update(user);

                await _uow.SaveChangesAsync(token);

                if (quest.MuscleGroupId.HasValue && quest.MuscleGroup is null)
                    quest.MuscleGroup = await _uow.MuscleGroups.GetByIdAsync(quest.MuscleGroupId.Value, token);

                return new ClaimQuestRewardResponse(
                    DomainMappers.MapQuest(quest),
                    MapCurrentUser(user),
                    quest.XpReward,
                    user.AvatarTier > prevTier);
            }, ct);
        }
        finally
        {
            userLock.Release();
        }
    }

    public async Task DeletePersonalQuestAsync(Guid userId, Guid questId, CancellationToken ct = default)
    {
        var quest = await _uow.PersonalQuests.GetByIdAsync(questId, ct)
            ?? throw new NotFoundException(nameof(PersonalQuest), questId);

        if (quest.UserId != userId)
            throw new ForbiddenAccessException("Nu puteți șterge misiunea altui utilizator.");

        if (quest.IsSystemWeekly)
            throw new ValidationException("Misiunile săptămânale ale aplicației nu pot fi șterse — se resetează automat lunea.");

        _uow.PersonalQuests.Remove(quest);
        await _uow.SaveChangesAsync(ct);
    }

    public async Task EquipBadgeAsync(Guid userId, Guid badgeId, CancellationToken ct = default)
    {
        var userBadges = await _uow.UserBadges.ListAsync(ub => ub.UserId == userId, ct);
        var target = userBadges.FirstOrDefault(ub => ub.BadgeId == badgeId)
            ?? throw new NotFoundException("Insigna nu este deblocată de utilizator.");

        foreach (var ub in userBadges)
        {
            ub.IsEquipped = ub.BadgeId == badgeId;
            _uow.UserBadges.Update(ub);
        }
        await _uow.SaveChangesAsync(ct);
    }

    private static CurrentUserDto MapCurrentUser(User u) => new(
        u.Id,
        u.Username,
        u.Email,
        u.FullName,
        u.Role.ToString(),
        u.VisibilityMode.ToString(),
        u.AvatarTier.ToString(),
        u.CurrentStreak,
        u.BestStreak,
        u.TotalXp);
}
