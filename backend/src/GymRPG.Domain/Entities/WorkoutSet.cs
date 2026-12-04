namespace GymRPG.Domain.Entities;

public class WorkoutSet
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid SessionId { get; set; }
    public Guid ExerciseId { get; set; }
    public int SetOrder { get; set; }
    public double WeightKg { get; set; }
    public int Reps { get; set; }
    public int ExecutionSec { get; set; }
    public int RestTakenSec { get; set; }
    public bool IsPrOverload { get; set; }
    public bool IsTimerCompliant { get; set; }
    public double XpAwardedSnapshot { get; set; }

    public WorkoutSession Session { get; set; } = null!;
    public Exercise Exercise { get; set; } = null!;
}
