using GymRPG.Infrastructure.Persistence;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace GymRPG.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class HealthController : ControllerBase
{
    private readonly AppDbContext _db;
    private readonly IConfiguration _config;
    private readonly IHostEnvironment _environment;

    public HealthController(AppDbContext db, IConfiguration config, IHostEnvironment environment)
    {
        _db = db;
        _config = config;
        _environment = environment;
    }

    [HttpGet]
    [AllowAnonymous]
    public async Task<IActionResult> Get(CancellationToken ct)
    {
        try
        {
            if (!await _db.Database.CanConnectAsync(ct))
                return StatusCode(StatusCodes.Status503ServiceUnavailable, new { status = "Unhealthy" });

            if (!_environment.IsDevelopment() && !User.IsInRole("Admin"))
            {
                return Ok(new { status = "Healthy" });
            }

            return Ok(new
            {
                status = "Healthy",
                databaseProvider = _config["Database:Provider"] ?? "Sqlite",
                counts = new
                {
                    users = await _db.Users.CountAsync(ct),
                    muscleGroups = await _db.MuscleGroups.CountAsync(ct),
                    exercises = await _db.Exercises.CountAsync(ct),
                    badges = await _db.SymbolicBadges.CountAsync(ct),
                    templates = await _db.WorkoutTemplates.CountAsync(ct),
                    sessions = await _db.WorkoutSessions.CountAsync(ct),
                    quests = await _db.PersonalQuests.CountAsync(ct)
                }
            });
        }
        catch
        {
            return StatusCode(StatusCodes.Status503ServiceUnavailable, new { status = "Unhealthy" });
        }
    }
}
