using GymRPG.Domain.Enums;

namespace GymRPG.Domain.Entities;

public class SymbolicBadge
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public BadgeCategory Category { get; set; }
    public int Tier { get; set; } = 1;
    public string SvgIconKey { get; set; } = string.Empty;
    public string AuraColorHex { get; set; } = "#22d3ee";
    public double ThresholdValue { get; set; }
    public int? MuscleGroupId { get; set; }

    public MuscleGroup? MuscleGroup { get; set; }
    public ICollection<UserBadge> UserBadges { get; set; } = new List<UserBadge>();
}
