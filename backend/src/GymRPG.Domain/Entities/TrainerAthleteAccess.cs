namespace GymRPG.Domain.Entities;

public class TrainerAthleteAccess
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid AthleteId { get; set; }
    public Guid TrainerId { get; set; }
    public bool IsActive { get; set; } = true;
    public DateTime GrantedAtUtc { get; set; } = DateTime.UtcNow;
    public DateTime? RevokedAtUtc { get; set; }

    public User Athlete { get; set; } = null!;
    public User Trainer { get; set; } = null!;
}
