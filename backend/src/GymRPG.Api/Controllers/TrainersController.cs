using GymRPG.Api.Extensions;
using GymRPG.Application.DTOs.Trainers;
using GymRPG.Application.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace GymRPG.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize(Roles = "Trainer,Admin")]
public class TrainersController : ControllerBase
{
    private readonly ITrainerService _trainerService;

    public TrainersController(ITrainerService trainerService)
    {
        _trainerService = trainerService;
    }

    [HttpGet("athletes")]
    public async Task<ActionResult<IReadOnlyList<TrainerAthleteListItemDto>>> GetAthletes([FromQuery] string? search = null, CancellationToken ct = default)
        => Ok(await _trainerService.GetAccessibleAthletesAsync(User.GetUserId(), search, ct));

    [HttpGet("athletes/{athleteId:guid}")]
    public async Task<ActionResult<TrainerAthleteDetailDto>> GetAthleteDiagnostic(Guid athleteId, CancellationToken ct)
        => Ok(await _trainerService.GetAthleteDiagnosticAsync(User.GetUserId(), athleteId, ct));
}
