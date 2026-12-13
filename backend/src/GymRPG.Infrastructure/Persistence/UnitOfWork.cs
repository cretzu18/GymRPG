using GymRPG.Application.Interfaces;
using GymRPG.Domain.Entities;

namespace GymRPG.Infrastructure.Persistence;

public class UnitOfWork : IUnitOfWork
{
    private readonly AppDbContext _dbContext;

    public UnitOfWork(AppDbContext dbContext)
    {
        _dbContext = dbContext;
        Users = new EfRepository<User>(dbContext);
        TrainerAthleteAccesses = new EfRepository<TrainerAthleteAccess>(dbContext);
        PersonalQuests = new EfRepository<PersonalQuest>(dbContext);
        MuscleGroups = new EfRepository<MuscleGroup>(dbContext);
        Exercises = new EfRepository<Exercise>(dbContext);
        ExerciseMuscleGroups = new EfRepository<ExerciseMuscleGroup>(dbContext);
        WorkoutTemplates = new EfRepository<WorkoutTemplate>(dbContext);
        TemplateExercises = new EfRepository<TemplateExercise>(dbContext);
        WorkoutSessions = new EfRepository<WorkoutSession>(dbContext);
        WorkoutSets = new EfRepository<WorkoutSet>(dbContext);
        UserMuscleProgresses = new EfRepository<UserMuscleProgress>(dbContext);
        SymbolicBadges = new EfRepository<SymbolicBadge>(dbContext);
        UserBadges = new EfRepository<UserBadge>(dbContext);
    }

    public IRepository<User> Users { get; }
    public IRepository<TrainerAthleteAccess> TrainerAthleteAccesses { get; }
    public IRepository<PersonalQuest> PersonalQuests { get; }
    public IRepository<MuscleGroup> MuscleGroups { get; }
    public IRepository<Exercise> Exercises { get; }
    public IRepository<ExerciseMuscleGroup> ExerciseMuscleGroups { get; }
    public IRepository<WorkoutTemplate> WorkoutTemplates { get; }
    public IRepository<TemplateExercise> TemplateExercises { get; }
    public IRepository<WorkoutSession> WorkoutSessions { get; }
    public IRepository<WorkoutSet> WorkoutSets { get; }
    public IRepository<UserMuscleProgress> UserMuscleProgresses { get; }
    public IRepository<SymbolicBadge> SymbolicBadges { get; }
    public IRepository<UserBadge> UserBadges { get; }

    public Task<int> SaveChangesAsync(CancellationToken ct = default)
        => _dbContext.SaveChangesAsync(ct);

    public async Task ExecuteInTransactionAsync(Func<CancellationToken, Task> action, CancellationToken ct = default)
    {
        await using var transaction = await _dbContext.Database.BeginTransactionAsync(ct);
        try
        {
            await action(ct);
            await transaction.CommitAsync(ct);
        }
        catch
        {
            await transaction.RollbackAsync(CancellationToken.None);
            throw;
        }
    }

    public async Task<TResult> ExecuteInTransactionAsync<TResult>(Func<CancellationToken, Task<TResult>> action, CancellationToken ct = default)
    {
        await using var transaction = await _dbContext.Database.BeginTransactionAsync(ct);
        try
        {
            var result = await action(ct);
            await transaction.CommitAsync(ct);
            return result;
        }
        catch
        {
            await transaction.RollbackAsync(CancellationToken.None);
            throw;
        }
    }

    public void Dispose() => _dbContext.Dispose();
}
