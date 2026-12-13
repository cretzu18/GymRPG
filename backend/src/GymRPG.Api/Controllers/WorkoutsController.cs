using GymRPG.Api.Extensions;
using GymRPG.Application.DTOs.Workouts;
using GymRPG.Application.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace GymRPG.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize(Roles = "Athlete")]
public class WorkoutsController : ControllerBase
{
    private readonly IWorkoutService _workoutService;

    public WorkoutsController(IWorkoutService workoutService)
    {
        _workoutService = workoutService;
    }

    [HttpGet("exercises/{exerciseId:guid}/last-sets")]
    public async Task<ActionResult<IReadOnlyList<PreviousSetDto>>> GetLastSets(Guid exerciseId, CancellationToken ct)
        => Ok(await _workoutService.GetLastSetsForExerciseAsync(User.GetUserId(), exerciseId, ct));

    [HttpPost("complete")]
    public async Task<ActionResult<WorkoutSummaryDto>> Complete([FromBody] CompleteWorkoutRequest request, CancellationToken ct)
        => Ok(await _workoutService.CompleteWorkoutAsync(User.GetUserId(), request, ct));

    [HttpGet("history")]
    public async Task<ActionResult<IReadOnlyList<WorkoutSessionHistoryDto>>> History([FromQuery] int take = 20, CancellationToken ct = default)
        => Ok(await _workoutService.GetWorkoutHistoryAsync(User.GetUserId(), Math.Clamp(take, 1, 50), ct));
}
