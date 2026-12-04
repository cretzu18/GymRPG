using GymRPG.Domain.Exceptions;

namespace GymRPG.Domain.Entities;

public class Exercise
{
    public const double MinEffortCoeff = 0.8;
    public const double MaxEffortCoeff = 1.5;
    public const int MinRestSec = 15;
    public const int MaxRestSec = 300;

    public Guid Id { get; set; } = Guid.NewGuid();
    public string Name { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public double EffortCoeff { get; set; } = 1.0;
    public int DefaultRestSec { get; set; } = 75;
    public bool IsTimed { get; set; }
    public string SvgMapKey { get; set; } = string.Empty;
    public bool IsActive { get; set; } = true;
    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;

    public ICollection<ExerciseMuscleGroup> ExerciseMuscleGroups { get; set; } = new List<ExerciseMuscleGroup>();
    public ICollection<TemplateExercise> TemplateExercises { get; set; } = new List<TemplateExercise>();
    public ICollection<WorkoutSet> WorkoutSets { get; set; } = new List<WorkoutSet>();

    public void ValidateBiomechanics()
    {
        if (string.IsNullOrWhiteSpace(Name))
            throw new ValidationException("Numele exercițiului este obligatoriu.");

        if (EffortCoeff < MinEffortCoeff || EffortCoeff > MaxEffortCoeff)
            throw new ValidationException($"Coeficientul biomecanic Ci trebuie să fie în intervalul [{MinEffortCoeff}, {MaxEffortCoeff}].");

        if (DefaultRestSec < MinRestSec || DefaultRestSec > MaxRestSec)
            throw new ValidationException($"Timpul de pauză recomandat trebuie să fie între {MinRestSec} și {MaxRestSec} secunde.");

        if (!ExerciseMuscleGroups.Any(m => m.IsPrimary))
            throw new ValidationException("Exercițiul trebuie să aibă cel puțin o grupă musculară principală.");
    }
}
