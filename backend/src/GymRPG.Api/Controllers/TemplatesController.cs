using GymRPG.Api.Extensions;
using GymRPG.Application.DTOs.Workouts;
using GymRPG.Application.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace GymRPG.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize(Roles = "Athlete")]
public class TemplatesController : ControllerBase
{
    private readonly IWorkoutService _workoutService;

    public TemplatesController(IWorkoutService workoutService)
    {
        _workoutService = workoutService;
    }

    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<WorkoutTemplateDto>>> GetMine(CancellationToken ct)
        => Ok(await _workoutService.GetUserTemplatesAsync(User.GetUserId(), ct));

    [HttpGet("{id:guid}/prepare")]
    public async Task<ActionResult<PreparedWorkoutDto>> Prepare(Guid id, CancellationToken ct)
        => Ok(await _workoutService.PrepareWorkoutFromTemplateAsync(User.GetUserId(), id, ct));

    [HttpPost]
    public async Task<ActionResult<WorkoutTemplateDto>> Create([FromBody] CreateWorkoutTemplateRequest request, CancellationToken ct)
    {
        var created = await _workoutService.CreateTemplateAsync(User.GetUserId(), request, ct);
        return CreatedAtAction(nameof(Prepare), new { id = created.Id }, created);
    }

    [HttpPut("{id:guid}")]
    public async Task<ActionResult<WorkoutTemplateDto>> Update(Guid id, [FromBody] CreateWorkoutTemplateRequest request, CancellationToken ct)
        => Ok(await _workoutService.UpdateTemplateAsync(User.GetUserId(), id, request, ct));

    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> Delete(Guid id, CancellationToken ct)
    {
        await _workoutService.DeleteTemplateAsync(User.GetUserId(), id, ct);
        return NoContent();
    }
}
