using GymRPG.Api.Extensions;
using GymRPG.Application.DTOs.Profile;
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

    [HttpPost("athletes/{athleteId:guid}/quests")]
    public async Task<ActionResult<PersonalQuestDto>> CreateAthleteQuest(
        Guid athleteId,
        [FromBody] CreatePersonalQuestRequest request,
        CancellationToken ct)
    {
        var quest = await _trainerService.CreateAthleteQuestAsync(User.GetUserId(), athleteId, request, ct);
        return Created($"/api/trainers/athletes/{athleteId}/quests/{quest.Id}", quest);
    }
}
