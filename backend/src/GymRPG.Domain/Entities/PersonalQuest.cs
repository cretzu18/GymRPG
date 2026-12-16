using GymRPG.Domain.Enums;

namespace GymRPG.Domain.Entities;

public class PersonalQuest
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid UserId { get; set; }
    public string Title { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public QuestType Type { get; set; }
    public int? MuscleGroupId { get; set; }
    public double TargetValue { get; set; }
    public double CurrentProgress { get; set; }
    public int XpReward { get; set; }
    public bool IsCompleted { get; set; }
    public bool IsRewardClaimed { get; set; }
    public bool IsSystemWeekly { get; set; }
    public string? WeekKey { get; set; }
    public DateTime? ExpiresAtUtc { get; set; }
    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
    public DateTime? CompletedAtUtc { get; set; }
    public DateTime? ClaimedAtUtc { get; set; }

    public User User { get; set; } = null!;
    public MuscleGroup? MuscleGroup { get; set; }
}
