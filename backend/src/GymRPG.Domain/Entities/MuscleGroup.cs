namespace GymRPG.Domain.Entities;

public class MuscleGroup
{
    public int Id { get; set; }
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string SvgZoneCode { get; set; } = string.Empty;

    public ICollection<ExerciseMuscleGroup> ExerciseMuscleGroups { get; set; } = new List<ExerciseMuscleGroup>();
    public ICollection<UserMuscleProgress> UserMuscleProgress { get; set; } = new List<UserMuscleProgress>();
}
