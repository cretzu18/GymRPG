namespace GymRPG.Domain.Entities;

public class UserMuscleProgress
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid UserId { get; set; }
    public int MuscleGroupId { get; set; }
    public int TotalXp { get; set; }
    public int Level { get; set; } = 1;
    public double RadarScore { get; set; } = 2.0;
    public DateTime UpdatedAtUtc { get; set; } = DateTime.UtcNow;

    public User User { get; set; } = null!;
    public MuscleGroup MuscleGroup { get; set; } = null!;
}
