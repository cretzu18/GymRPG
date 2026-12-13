using GymRPG.Application.DTOs.Profile;
using GymRPG.Application.DTOs.Trainers;
using GymRPG.Application.Interfaces;
using GymRPG.Application.Services.Gamification;
using GymRPG.Domain.Entities;
using GymRPG.Domain.Enums;
using GymRPG.Domain.Exceptions;

namespace GymRPG.Application.Services;

public interface ITrainerService
{
    Task<IReadOnlyList<TrainerAthleteListItemDto>> GetAccessibleAthletesAsync(Guid trainerId, string? search = null, CancellationToken ct = default);
    Task<TrainerAthleteDetailDto> GetAthleteDiagnosticAsync(Guid trainerId, Guid athleteId, CancellationToken ct = default);
    Task<PersonalQuestDto> CreateAthleteQuestAsync(Guid trainerId, Guid athleteId, CreatePersonalQuestRequest request, CancellationToken ct = default);
}

public class TrainerService : ITrainerService
{
    private readonly IUnitOfWork _uow;
    private readonly IGymRpgQueries _queries;
    private readonly IProfilePrivacyGuard _privacyGuard;
    private readonly IXpCalculationService _xpService;

    public TrainerService(
        IUnitOfWork uow,
        IGymRpgQueries queries,
        IProfilePrivacyGuard privacyGuard,
        IXpCalculationService xpService)
    {
        _uow = uow;
        _queries = queries;
        _privacyGuard = privacyGuard;
        _xpService = xpService;
    }

    public async Task<IReadOnlyList<TrainerAthleteListItemDto>> GetAccessibleAthletesAsync(
        Guid trainerId,
        string? search = null,
        CancellationToken ct = default)
    {
        var visible = await _queries.GetAthletesVisibleToTrainerAsync(trainerId, search, ct);
        var since30d = DateTime.UtcNow.AddDays(-30);
        var summariesByUserId = await _queries.GetAthleteSessionSummariesAsync(visible.Select(v => v.Athlete.Id), since30d, ct);
        var list = new List<TrainerAthleteListItemDto>(visible.Count);

        foreach (var (athlete, isWhitelisted) in visible)
        {
            summariesByUserId.TryGetValue(athlete.Id, out var summary);
            int sessionsLast30d = summary?.SessionsLast30Days ?? 0;
            double avgCompliance = summary?.AverageTimerCompliance ?? 0.0;
            double symmetry = _xpService.CalculateSymmetryIndex(athlete.MuscleProgress.Select(p => p.Level).ToList());
            string weakest = athlete.MuscleProgress.OrderBy(p => p.Level).ThenBy(p => p.TotalXp).FirstOrDefault()?.MuscleGroup?.Name ?? "N/A";

            list.Add(new TrainerAthleteListItemDto(
                athlete.Id,
                athlete.Username,
                athlete.FullName,
                athlete.VisibilityMode.ToString(),
                isWhitelisted ? "Acces explicit (Whitelist)" : "Profil Public",
                athlete.CurrentStreak,
                athlete.TotalXp,
                sessionsLast30d,
                avgCompliance,
                symmetry,
                weakest,
                summary?.LastWorkoutAtUtc));
        }

        return list
            .OrderByDescending(x => x.AccessSource.StartsWith("Acces explicit"))
            .ThenBy(x => x.FullName)
            .ToList();
    }

    public async Task<TrainerAthleteDetailDto> GetAthleteDiagnosticAsync(Guid trainerId, Guid athleteId, CancellationToken ct = default)
    {
        var athlete = await _queries.GetUserWithFullProfileAsync(athleteId, ct)
            ?? throw new NotFoundException(nameof(User), athleteId);

        if (athlete.Role != UserRole.Athlete)
            throw new NotFoundException(nameof(User), athleteId);

        bool isWhitelisted = await _queries.IsTrainerWhitelistedAsync(trainerId, athleteId, ct);

        // Aplică gardianul de confidențialitate -> HTTP 403 Forbidden dacă nu e Public și nu e în Whitelist!
        _privacyGuard.EnsureTrainerCanViewAthlete(athlete, isWhitelisted);

        var since30d = DateTime.UtcNow.AddDays(-30);
        var sessions30d = await _queries.GetUserSessionsWithSetsAsync(athleteId, since30d, ct: ct);
        var quests = await _queries.GetUserQuestsWithMusclesAsync(athleteId, track: false, ct);

        var progress = athlete.MuscleProgress.OrderBy(p => p.MuscleGroupId).ToList();
        var radarAxes = DomainMappers.BuildRadarAxes(progress, sessions30d, _xpService);
        double symmetry = _xpService.CalculateSymmetryIndex(progress.Select(p => p.Level).ToList());
        double avgCompliance = sessions30d.Count > 0 ? Math.Round(sessions30d.Average(s => s.TimerCompliance), 1) : 0.0;

        var sortedByLevel = progress.OrderBy(p => p.Level).ThenBy(p => p.TotalXp).ToList();
        var weakest = sortedByLevel.FirstOrDefault()?.MuscleGroup?.Name ?? "N/A";
        var secondWeakest = sortedByLevel.Skip(1).FirstOrDefault()?.MuscleGroup?.Name;

        string diagnosticNote = BuildDiagnosticNote(symmetry, avgCompliance, weakest, secondWeakest, sessions30d.Count);

        return new TrainerAthleteDetailDto(
            athlete.Id,
            athlete.Username,
            athlete.FullName,
            athlete.VisibilityMode.ToString(),
            isWhitelisted ? "Acces explicit (Whitelist)" : "Profil Public",
            athlete.AvatarTier.ToString(),
            athlete.CurrentStreak,
            athlete.TotalXp,
            sessions30d.Count,
            avgCompliance,
            symmetry,
            weakest,
            diagnosticNote,
            radarAxes,
            quests.Where(q => !q.IsCompleted).Select(DomainMappers.MapQuest).ToList(),
            sessions30d.Take(10).Select(DomainMappers.MapSessionHistory).ToList());
    }

    public async Task<PersonalQuestDto> CreateAthleteQuestAsync(
        Guid trainerId,
        Guid athleteId,
        CreatePersonalQuestRequest request,
        CancellationToken ct = default)
    {
        var athlete = await _uow.Users.GetByIdAsync(athleteId, ct)
            ?? throw new NotFoundException(nameof(User), athleteId);

        if (athlete.Role != UserRole.Athlete)
            throw new NotFoundException(nameof(User), athleteId);

        bool isWhitelisted = await _queries.IsTrainerWhitelistedAsync(trainerId, athleteId, ct);

        // Verificăm atât regulile de vizibilitate (ex. profilul să nu fie Privat), cât și accesul explicit Whitelist
        _privacyGuard.EnsureTrainerCanViewAthlete(athlete, isWhitelisted);
        if (!isWhitelisted)
            throw new ForbiddenAccessException("Poți seta obiective doar pentru sportivii care ți-au acordat acces explicit (Whitelist).");

        if (string.IsNullOrWhiteSpace(request.Title))
            throw new ValidationException("Titlul obiectivului este obligatoriu.");

        var title = request.Title.Trim();
        var description = string.IsNullOrWhiteSpace(request.Description)
            ? "Obiectiv recomandat de antrenor."
            : request.Description.Trim();

        if (title.Length > 160)
            throw new ValidationException("Titlul obiectivului nu poate depăși 160 de caractere.");
        if (description.Length > 400)
            throw new ValidationException("Descrierea obiectivului nu poate depăși 400 de caractere.");
        if (!Enum.IsDefined(typeof(QuestType), request.Type))
            throw new ValidationException("Tipul obiectivului este invalid.");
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
            UserId = athleteId,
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

    private static string BuildDiagnosticNote(
        double symmetry,
        double avgCompliance,
        string weakest,
        string? secondWeakest,
        int sessionsCount)
    {
        var observations = new List<string>();
        if (symmetry < 80)
        {
            var focusGroups = string.IsNullOrEmpty(secondWeakest) ? weakest : $"{weakest} și {secondWeakest}";
            observations.Add($"Dezechilibru muscular vizibil (Sym {symmetry}%): grupele {focusGroups} sunt semnificativ în urmă pe Diagrama Radar.");
        }
        else
        {
            observations.Add($"Simetrie bună ({symmetry}%), dar {weakest} rămâne grupa cu cel mai mare potențial de creștere.");
        }

        if (avgCompliance < 80)
            observations.Add($"Respectare scăzută a cronometrului de pauză ({avgCompliance}%): se recomandă monitorizarea pauzelor de 60-90s.");
        else
            observations.Add($"Disciplină bună pe cronometru ({avgCompliance}%).");

        if (sessionsCount < 4)
            observations.Add($"Frecvență redusă în ultimele 30 de zile ({sessionsCount} sesiuni înregistrate).");

        return string.Join(" ", observations);
    }
}
