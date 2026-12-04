namespace GymRPG.Domain.Entities;

public class UserBadge
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid UserId { get; set; }
    public Guid BadgeId { get; set; }
    public DateTime UnlockedAtUtc { get; set; } = DateTime.UtcNow;
    public bool IsEquipped { get; set; }

    public User User { get; set; } = null!;
    public SymbolicBadge Badge { get; set; } = null!;
}
