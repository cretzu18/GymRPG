namespace GymRPG.Application.DTOs.Exercises;

public record MuscleGroupDto(
    int Id,
    string Code,
    string Name,
    string SvgZoneCode
);

public record ExerciseMuscleMappingDto(
    int MuscleGroupId,
    string Code,
    string Name,
    string SvgZoneCode,
    bool IsPrimary,
    double ActivationWeight
);

public record ExerciseDto(
    Guid Id,
    string Name,
    string Description,
    double EffortCoeff,
    int DefaultRestSec,
    bool IsTimed,
    string SvgMapKey,
    bool IsActive,
    IReadOnlyList<ExerciseMuscleMappingDto> MuscleGroups
);

public record AdminExerciseAnalyticsDto(
    Guid Id,
    string Name,
    string Description,
    double EffortCoeff,
    int DefaultRestSec,
    bool IsTimed,
    string SvgMapKey,
    bool IsActive,
    IReadOnlyList<ExerciseMuscleMappingDto> MuscleGroups,
    int SessionsCount,
    int SetsCount,
    double AvgXpPerSession,
    double PrimaryGroupAvgXp,
    bool IsXpAnomaly,
    string? AnomalyReason
);

public record SaveExerciseRequest(
    string Name,
    string Description,
    double EffortCoeff,
    int DefaultRestSec,
    bool IsTimed,
    string SvgMapKey,
    int PrimaryMuscleGroupId,
    IReadOnlyList<int> SecondaryMuscleGroupIds
);
