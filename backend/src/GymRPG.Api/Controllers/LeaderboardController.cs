using GymRPG.Api.Extensions;
using GymRPG.Application.DTOs.Leaderboard;
using GymRPG.Application.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace GymRPG.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class LeaderboardController : ControllerBase
{
    private readonly ILeaderboardService _leaderboardService;

    public LeaderboardController(ILeaderboardService leaderboardService)
    {
        _leaderboardService = leaderboardService;
    }

    [HttpGet]
    public async Task<ActionResult<LeaderboardResponseDto>> Get([FromQuery] string sortBy = "xp", CancellationToken ct = default)
        => Ok(await _leaderboardService.GetLeaderboardAsync(User.GetUserId(), sortBy, ct));
}
