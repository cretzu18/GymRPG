using GymRPG.Domain.Enums;

namespace GymRPG.Domain.Entities;

public class User
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public string Username { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string FullName { get; set; } = string.Empty;
    public string PasswordHash { get; set; } = string.Empty;
    public UserRole Role { get; set; } = UserRole.Athlete;
    public ProfileVisibility VisibilityMode { get; set; } = ProfileVisibility.Private;
    public AvatarTier AvatarTier { get; set; } = AvatarTier.NoviceBorder;
    public int CurrentStreak { get; set; }
    public int BestStreak { get; set; }
    public int TotalXp { get; set; }
    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;

    public ICollection<TrainerAthleteAccess> GrantedTrainers { get; set; } = new List<TrainerAthleteAccess>();
    public ICollection<TrainerAthleteAccess> MonitoredAthletes { get; set; } = new List<TrainerAthleteAccess>();
    public ICollection<PersonalQuest> PersonalQuests { get; set; } = new List<PersonalQuest>();
    public ICollection<WorkoutTemplate> WorkoutTemplates { get; set; } = new List<WorkoutTemplate>();
    public ICollection<WorkoutSession> WorkoutSessions { get; set; } = new List<WorkoutSession>();
    public ICollection<UserMuscleProgress> MuscleProgress { get; set; } = new List<UserMuscleProgress>();
    public ICollection<UserBadge> UserBadges { get; set; } = new List<UserBadge>();
}
