using GymRPG.Application.DTOs.Exercises;
using GymRPG.Application.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace GymRPG.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class ExercisesController : ControllerBase
{
    private readonly IWorkoutService _workoutService;

    public ExercisesController(IWorkoutService workoutService)
    {
        _workoutService = workoutService;
    }

    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<ExerciseDto>>> GetAll(CancellationToken ct)
        => Ok(await _workoutService.GetActiveExercisesAsync(ct));

    [HttpGet("muscle-groups")]
    public async Task<ActionResult<IReadOnlyList<MuscleGroupDto>>> GetMuscleGroups(CancellationToken ct)
        => Ok(await _workoutService.GetMuscleGroupsAsync(ct));

    [HttpGet("{id:guid}/alternatives")]
    public async Task<ActionResult<IReadOnlyList<ExerciseDto>>> GetAlternatives(Guid id, CancellationToken ct)
        => Ok(await _workoutService.GetAlternativeExercisesAsync(id, ct));
}
