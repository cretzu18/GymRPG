using GymRPG.Application.DTOs.Auth;
using GymRPG.Application.Services;
using GymRPG.Domain.Entities;
using GymRPG.Domain.Enums;
using GymRPG.Domain.Exceptions;
using GymRPG.Infrastructure.Persistence;
using GymRPG.Infrastructure.Security;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace GymRPG.UnitTests;

public class Phase1FoundationTests : IDisposable
{
    private readonly SqliteConnection _connection;
    private readonly AppDbContext _db;
    private readonly UnitOfWork _uow;
    private readonly PasswordHasherService _passwordHasher;
    private readonly JwtTokenGenerator _jwtGenerator;
    private readonly AuthService _authService;

    public Phase1FoundationTests()
    {
        _connection = new SqliteConnection("Data Source=:memory:");
        _connection.Open();

        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseSqlite(_connection)
            .Options;

        _db = new AppDbContext(options);
        _db.Database.EnsureCreated();

        _uow = new UnitOfWork(_db);
        _passwordHasher = new PasswordHasherService();
        _jwtGenerator = new JwtTokenGenerator(Options.Create(new JwtSettings()));
        _authService = new AuthService(_uow, _passwordHasher, _jwtGenerator);
    }

    [Fact]
    public async Task DbSeeder_PopulatesAllDemoData_AndIsIdempotent()
    {
        var seeder = new DbSeeder(_db, _passwordHasher);
        await seeder.SeedAsync();
        await seeder.SeedAsync(); // idempotency check

        Assert.Equal(6, await _db.MuscleGroups.CountAsync());
        Assert.Equal(24, await _db.Exercises.CountAsync());
        Assert.Equal(10, await _db.SymbolicBadges.CountAsync());
        Assert.Equal(17, await _db.Users.CountAsync());
        Assert.Equal(15, await _db.WorkoutTemplates.CountAsync());
        Assert.Equal(18, await _db.PersonalQuests.CountAsync());
        Assert.True(await _db.WorkoutSessions.CountAsync() >= 35);

        var legPress = await _db.Exercises.FirstAsync(e => e.SvgMapKey == "legs_press");
        Assert.Equal(1.40, legPress.EffortCoeff);
    }

    [Fact]
    public async Task AuthService_LoginWithSeededUser_ReturnsValidJwt()
    {
        var seeder = new DbSeeder(_db, _passwordHasher);
        await seeder.SeedAsync();

        var response = await _authService.LoginAsync(new LoginRequest("darius.privat@gymrpg.ro", "Demo123!"));

        Assert.False(string.IsNullOrWhiteSpace(response.Token));
        Assert.Equal("darius.munteanu", response.User.Username);
        Assert.Equal("Athlete", response.User.Role);
        Assert.Equal("Private", response.User.VisibilityMode);
        Assert.True(response.User.TotalXp > 0);
    }

    [Fact]
    public async Task AuthService_LoginWithWrongPassword_ThrowsUnauthorized()
    {
        var seeder = new DbSeeder(_db, _passwordHasher);
        await seeder.SeedAsync();

        await Assert.ThrowsAsync<UnauthorizedAccessException>(() =>
            _authService.LoginAsync(new LoginRequest("darius.privat@gymrpg.ro", "WrongPass!")));
    }

    [Fact]
    public async Task AuthService_RegisterNewAthlete_InitializesPrivateProfileAndMuscleProgress()
    {
        var seeder = new DbSeeder(_db, _passwordHasher);
        await seeder.SeedAsync();

        var result = await _authService.RegisterAsync(new RegisterRequest(
            "nou.sportiv",
            "nou@gymrpg.ro",
            "Sportiv Nou",
            "Parola123!",
            UserRole.Athlete));

        Assert.Equal("Private", result.User.VisibilityMode);
        Assert.Equal(6, await _db.UserMuscleProgresses.CountAsync(p => p.UserId == result.User.Id));
        Assert.Equal(2, await _db.PersonalQuests.CountAsync(q => q.UserId == result.User.Id));

        await Assert.ThrowsAsync<ConflictException>(() =>
            _authService.RegisterAsync(new RegisterRequest("alt.user", "nou@gymrpg.ro", "Dup", "Parola123!")));
    }

    [Fact]
    public void Exercise_ValidateBiomechanics_RejectsOutOfRangeEffortCoeff()
    {
        var ex = new Exercise
        {
            Name = "Test Exercise",
            EffortCoeff = 2.0,
            DefaultRestSec = 75,
            ExerciseMuscleGroups = new List<ExerciseMuscleGroup>
            {
                new() { MuscleGroupId = 1, IsPrimary = true }
            }
        };

        Assert.Throws<ValidationException>(() => ex.ValidateBiomechanics());
    }

    public void Dispose()
    {
        _uow.Dispose();
        _connection.Dispose();
    }
}
