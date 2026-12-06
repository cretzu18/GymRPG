using GymRPG.Application.DTOs.Profile;
using GymRPG.Application.DTOs.Workouts;

namespace GymRPG.Application.DTOs.Trainers;

public record TrainerAthleteListItemDto(
    Guid AthleteId,
    string Username,
    string FullName,
    string VisibilityMode,
    string AccessSource,
    int CurrentStreak,
    int TotalXp,
    int SessionsLast30Days,
    double AverageTimerCompliance,
    double SymmetryScore,
    string WeakestMuscleGroup,
    DateTime? LastWorkoutAtUtc
);

public record TrainerAthleteDetailDto(
    Guid AthleteId,
    string Username,
    string FullName,
    string VisibilityMode,
    string AccessSource,
    string AvatarTier,
    int CurrentStreak,
    int TotalXp,
    int SessionsLast30Days,
    double AverageTimerCompliance,
    double SymmetryScore,
    string WeakestMuscleGroup,
    string DiagnosticNote,
    IReadOnlyList<RadarAxisDto> RadarAxes,
    IReadOnlyList<PersonalQuestDto> ActiveQuests,
    IReadOnlyList<WorkoutSessionHistoryDto> RecentSessions
);
