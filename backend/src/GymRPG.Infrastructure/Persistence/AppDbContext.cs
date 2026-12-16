using System.Data;
using GymRPG.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace GymRPG.Infrastructure.Persistence;

public class AppDbContext : DbContext
{
    public AppDbContext(DbContextOptions<AppDbContext> options) : base(options) { }

    public DbSet<User> Users => Set<User>();
    public DbSet<TrainerAthleteAccess> TrainerAthleteAccesses => Set<TrainerAthleteAccess>();
    public DbSet<PersonalQuest> PersonalQuests => Set<PersonalQuest>();
    public DbSet<MuscleGroup> MuscleGroups => Set<MuscleGroup>();
    public DbSet<Exercise> Exercises => Set<Exercise>();
    public DbSet<ExerciseMuscleGroup> ExerciseMuscleGroups => Set<ExerciseMuscleGroup>();
    public DbSet<WorkoutTemplate> WorkoutTemplates => Set<WorkoutTemplate>();
    public DbSet<TemplateExercise> TemplateExercises => Set<TemplateExercise>();
    public DbSet<WorkoutSession> WorkoutSessions => Set<WorkoutSession>();
    public DbSet<WorkoutSet> WorkoutSets => Set<WorkoutSet>();
    public DbSet<UserMuscleProgress> UserMuscleProgresses => Set<UserMuscleProgress>();
    public DbSet<SymbolicBadge> SymbolicBadges => Set<SymbolicBadge>();
    public DbSet<UserBadge> UserBadges => Set<UserBadge>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        // 1. Users
        modelBuilder.Entity<User>(e =>
        {
            e.HasKey(x => x.Id);
            e.Property(x => x.Username).HasMaxLength(64).IsRequired();
            e.Property(x => x.Email).HasMaxLength(160).IsRequired();
            e.Property(x => x.FullName).HasMaxLength(160).IsRequired();
            e.Property(x => x.PasswordHash).IsRequired();
            e.Property(x => x.Role).HasConversion<string>().HasMaxLength(24);
            e.Property(x => x.VisibilityMode).HasConversion<string>().HasMaxLength(24);
            e.Property(x => x.AvatarTier).HasConversion<string>().HasMaxLength(32);

            e.HasIndex(x => x.Username).IsUnique();
            e.HasIndex(x => x.Email).IsUnique();
            e.HasIndex(x => new { x.VisibilityMode, x.TotalXp });
        });

        // 2. TrainerAthleteAccess (Whitelist)
        modelBuilder.Entity<TrainerAthleteAccess>(e =>
        {
            e.HasKey(x => x.Id);
            e.HasIndex(x => new { x.TrainerId, x.AthleteId }).IsUnique();

            e.HasOne(x => x.Athlete)
                .WithMany(u => u.GrantedTrainers)
                .HasForeignKey(x => x.AthleteId)
                .OnDelete(DeleteBehavior.Cascade);

            e.HasOne(x => x.Trainer)
                .WithMany(u => u.MonitoredAthletes)
                .HasForeignKey(x => x.TrainerId)
                .OnDelete(DeleteBehavior.Restrict);
        });

        // 3. PersonalQuests
        modelBuilder.Entity<PersonalQuest>(e =>
        {
            e.HasKey(x => x.Id);
            e.Property(x => x.Title).HasMaxLength(160).IsRequired();
            e.Property(x => x.Description).HasMaxLength(400);
            e.Property(x => x.Type).HasConversion<string>().HasMaxLength(24);

            e.HasIndex(x => new { x.UserId, x.IsCompleted });

            e.HasOne(x => x.User)
                .WithMany(u => u.PersonalQuests)
                .HasForeignKey(x => x.UserId)
                .OnDelete(DeleteBehavior.Cascade);

            e.HasOne(x => x.MuscleGroup)
                .WithMany()
                .HasForeignKey(x => x.MuscleGroupId)
                .OnDelete(DeleteBehavior.SetNull);
        });

        // 4. MuscleGroups (Nomenclator 1..6)
        modelBuilder.Entity<MuscleGroup>(e =>
        {
            e.HasKey(x => x.Id);
            e.Property(x => x.Id).ValueGeneratedNever();
            e.Property(x => x.Code).HasMaxLength(32).IsRequired();
            e.Property(x => x.Name).HasMaxLength(64).IsRequired();
            e.Property(x => x.SvgZoneCode).HasMaxLength(64).IsRequired();
            e.HasIndex(x => x.Code).IsUnique();
        });

        // 5. Exercises
        modelBuilder.Entity<Exercise>(e =>
        {
            e.HasKey(x => x.Id);
            e.Property(x => x.Name).HasMaxLength(120).IsRequired();
            e.Property(x => x.Description).HasMaxLength(400);
            e.Property(x => x.SvgMapKey).HasMaxLength(64);
            e.HasIndex(x => x.Name).IsUnique();
        });

        // 6. ExerciseMuscleGroups (M:N)
        modelBuilder.Entity<ExerciseMuscleGroup>(e =>
        {
            e.HasKey(x => new { x.ExerciseId, x.MuscleGroupId });

            e.HasOne(x => x.Exercise)
                .WithMany(ex => ex.ExerciseMuscleGroups)
                .HasForeignKey(x => x.ExerciseId)
                .OnDelete(DeleteBehavior.Cascade);

            e.HasOne(x => x.MuscleGroup)
                .WithMany(mg => mg.ExerciseMuscleGroups)
                .HasForeignKey(x => x.MuscleGroupId)
                .OnDelete(DeleteBehavior.Restrict);
        });

        // 7. WorkoutTemplates
        modelBuilder.Entity<WorkoutTemplate>(e =>
        {
            e.HasKey(x => x.Id);
            e.Property(x => x.Name).HasMaxLength(120).IsRequired();
            e.Property(x => x.Description).HasMaxLength(300);
            e.HasIndex(x => x.UserId);

            e.HasOne(x => x.User)
                .WithMany(u => u.WorkoutTemplates)
                .HasForeignKey(x => x.UserId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        // 8. TemplateExercises
        modelBuilder.Entity<TemplateExercise>(e =>
        {
            e.HasKey(x => x.Id);
            e.HasIndex(x => new { x.TemplateId, x.SortOrder });

            e.HasOne(x => x.Template)
                .WithMany(t => t.Exercises)
                .HasForeignKey(x => x.TemplateId)
                .OnDelete(DeleteBehavior.Cascade);

            e.HasOne(x => x.Exercise)
                .WithMany(ex => ex.TemplateExercises)
                .HasForeignKey(x => x.ExerciseId)
                .OnDelete(DeleteBehavior.Restrict);
        });

        // 9. WorkoutSessions
        modelBuilder.Entity<WorkoutSession>(e =>
        {
            e.HasKey(x => x.Id);
            e.Property(x => x.Name).HasMaxLength(120).IsRequired();
            e.HasIndex(x => new { x.UserId, x.CompletedAtUtc });

            e.HasOne(x => x.User)
                .WithMany(u => u.WorkoutSessions)
                .HasForeignKey(x => x.UserId)
                .OnDelete(DeleteBehavior.Cascade);

            e.HasOne(x => x.Template)
                .WithMany()
                .HasForeignKey(x => x.TemplateId)
                .OnDelete(DeleteBehavior.SetNull);
        });

        // 10. WorkoutSets
        modelBuilder.Entity<WorkoutSet>(e =>
        {
            e.HasKey(x => x.Id);
            e.HasIndex(x => new { x.ExerciseId, x.SessionId });
            e.HasIndex(x => new { x.SessionId, x.ExerciseId, x.SetOrder });

            e.HasOne(x => x.Session)
                .WithMany(s => s.Sets)
                .HasForeignKey(x => x.SessionId)
                .OnDelete(DeleteBehavior.Cascade);

            e.HasOne(x => x.Exercise)
                .WithMany(ex => ex.WorkoutSets)
                .HasForeignKey(x => x.ExerciseId)
                .OnDelete(DeleteBehavior.Restrict);
        });

        // 11. UserMuscleProgress
        modelBuilder.Entity<UserMuscleProgress>(e =>
        {
            e.HasKey(x => x.Id);
            e.HasIndex(x => new { x.UserId, x.MuscleGroupId }).IsUnique();

            e.HasOne(x => x.User)
                .WithMany(u => u.MuscleProgress)
                .HasForeignKey(x => x.UserId)
                .OnDelete(DeleteBehavior.Cascade);

            e.HasOne(x => x.MuscleGroup)
                .WithMany(mg => mg.UserMuscleProgress)
                .HasForeignKey(x => x.MuscleGroupId)
                .OnDelete(DeleteBehavior.Restrict);
        });

        // 12. SymbolicBadges
        modelBuilder.Entity<SymbolicBadge>(e =>
        {
            e.HasKey(x => x.Id);
            e.Property(x => x.Code).HasMaxLength(64).IsRequired();
            e.Property(x => x.Name).HasMaxLength(120).IsRequired();
            e.Property(x => x.Description).HasMaxLength(300);
            e.Property(x => x.Category).HasConversion<string>().HasMaxLength(24);
            e.Property(x => x.SvgIconKey).HasMaxLength(64);
            e.Property(x => x.AuraColorHex).HasMaxLength(16);
            e.HasIndex(x => x.Code).IsUnique();

            e.HasOne(x => x.MuscleGroup)
                .WithMany()
                .HasForeignKey(x => x.MuscleGroupId)
                .OnDelete(DeleteBehavior.SetNull);
        });

        // 13. UserBadges
        modelBuilder.Entity<UserBadge>(e =>
        {
            e.HasKey(x => x.Id);
            e.HasIndex(x => new { x.UserId, x.BadgeId }).IsUnique();

            e.HasOne(x => x.User)
                .WithMany(u => u.UserBadges)
                .HasForeignKey(x => x.UserId)
                .OnDelete(DeleteBehavior.Cascade);

            e.HasOne(x => x.Badge)
                .WithMany(b => b.UserBadges)
                .HasForeignKey(x => x.BadgeId)
                .OnDelete(DeleteBehavior.Cascade);
        });
    }

    public async Task EnsureSchemaUpgradesAsync(CancellationToken ct = default)
    {
        if (Database.IsNpgsql())
        {
            await Database.ExecuteSqlRawAsync(
                @"ALTER TABLE ""TemplateExercises"" ADD COLUMN IF NOT EXISTS ""PlannedSetsJson"" text NULL;",
                ct);
            return;
        }

        if (Database.IsSqlite())
        {
            var conn = Database.GetDbConnection();
            bool shouldClose = conn.State != ConnectionState.Open;
            if (shouldClose)
                await conn.OpenAsync(ct);

            try
            {
                bool hasColumn = false;
                await using (var cmd = conn.CreateCommand())
                {
                    cmd.CommandText = @"PRAGMA table_info(""TemplateExercises"");";
                    await using var reader = await cmd.ExecuteReaderAsync(ct);
                    while (await reader.ReadAsync(ct))
                    {
                        var colName = reader.GetString(1);
                        if (string.Equals(colName, "PlannedSetsJson", StringComparison.OrdinalIgnoreCase))
                        {
                            hasColumn = true;
                            break;
                        }
                    }
                }

                if (!hasColumn)
                {
                    await using var alterCmd = conn.CreateCommand();
                    alterCmd.CommandText = @"ALTER TABLE ""TemplateExercises"" ADD COLUMN ""PlannedSetsJson"" TEXT NULL;";
                    await alterCmd.ExecuteNonQueryAsync(ct);
                }
            }
            finally
            {
                if (shouldClose)
                    await conn.CloseAsync();
            }
        }
    }
}
