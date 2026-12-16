namespace GymRPG.Domain.Entities;

public class TemplateExercise
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid TemplateId { get; set; }
    public Guid ExerciseId { get; set; }
    public int SortOrder { get; set; }
    public int TargetSets { get; set; } = 3;
    public int TargetReps { get; set; } = 10;
    public int RestSec { get; set; } = 75;
    public string? PlannedSetsJson { get; set; }

    public WorkoutTemplate Template { get; set; } = null!;
    public Exercise Exercise { get; set; } = null!;
}
