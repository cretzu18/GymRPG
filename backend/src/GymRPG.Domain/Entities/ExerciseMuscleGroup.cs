namespace GymRPG.Domain.Entities;

public class ExerciseMuscleGroup
{
    public const double PrimaryWeight = 1.0;
    public const double SecondaryWeight = 0.4;

    public Guid ExerciseId { get; set; }
    public int MuscleGroupId { get; set; }
    public bool IsPrimary { get; set; }

    public double ActivationWeight => IsPrimary ? PrimaryWeight : SecondaryWeight;

    public Exercise Exercise { get; set; } = null!;
    public MuscleGroup MuscleGroup { get; set; } = null!;
}
