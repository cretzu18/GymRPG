using GymRPG.Domain.Entities;

namespace GymRPG.Application.Interfaces;

public interface IUnitOfWork : IDisposable
{
    IRepository<User> Users { get; }
    IRepository<TrainerAthleteAccess> TrainerAthleteAccesses { get; }
    IRepository<PersonalQuest> PersonalQuests { get; }
    IRepository<MuscleGroup> MuscleGroups { get; }
    IRepository<Exercise> Exercises { get; }
    IRepository<ExerciseMuscleGroup> ExerciseMuscleGroups { get; }
    IRepository<WorkoutTemplate> WorkoutTemplates { get; }
    IRepository<TemplateExercise> TemplateExercises { get; }
    IRepository<WorkoutSession> WorkoutSessions { get; }
    IRepository<WorkoutSet> WorkoutSets { get; }
    IRepository<UserMuscleProgress> UserMuscleProgresses { get; }
    IRepository<SymbolicBadge> SymbolicBadges { get; }
    IRepository<UserBadge> UserBadges { get; }

    Task<int> SaveChangesAsync(CancellationToken ct = default);
    Task ExecuteInTransactionAsync(Func<CancellationToken, Task> action, CancellationToken ct = default);
    Task<TResult> ExecuteInTransactionAsync<TResult>(Func<CancellationToken, Task<TResult>> action, CancellationToken ct = default);
}
