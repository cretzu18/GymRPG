namespace GymRPG.Domain.Enums;

public enum UserRole
{
    Athlete = 0,
    Trainer = 1,
    Admin = 2
}

public enum ProfileVisibility
{
    Private = 0,
    TrainersOnly = 1,
    Public = 2
}

public enum QuestType
{
    Volume = 0,
    Timer = 1,
    Streak = 2
}

public enum BadgeCategory
{
    MuscleTier = 0,
    Timer = 1,
    Symmetry = 2,
    Streak = 3
}

public enum AvatarTier
{
    NoviceBorder = 0,
    SilverAthlete = 1,
    GoldSpartanAura = 2
}
