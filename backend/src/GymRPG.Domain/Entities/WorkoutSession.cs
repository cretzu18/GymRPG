namespace GymRPG.Domain.Entities;

public class WorkoutSession
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid UserId { get; set; }
    public Guid? TemplateId { get; set; }
    public string Name { get; set; } = string.Empty;
    public DateTime StartedAtUtc { get; set; } = DateTime.UtcNow;
    public DateTime CompletedAtUtc { get; set; } = DateTime.UtcNow;
    public int ActiveDurationSec { get; set; }
    public double TimerCompliance { get; set; }
    public int XpEarned { get; set; }
    public double SymmetrySnapshot { get; set; }
    public int? RankBefore { get; set; }
    public int? RankAfter { get; set; }

    public User User { get; set; } = null!;
    public WorkoutTemplate? Template { get; set; }
    public ICollection<WorkoutSet> Sets { get; set; } = new List<WorkoutSet>();
}
