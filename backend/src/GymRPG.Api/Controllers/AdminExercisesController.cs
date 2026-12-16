using GymRPG.Application.DTOs.Exercises;
using GymRPG.Application.DTOs.Gamification;
using GymRPG.Application.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace GymRPG.Api.Controllers;

[ApiController]
[Route("api/admin/exercises")]
[Authorize(Roles = "Admin")]
public class AdminExercisesController : ControllerBase
{
    private readonly IAdminExerciseService _adminService;

    public AdminExercisesController(IAdminExerciseService adminService)
    {
        _adminService = adminService;
    }

    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<AdminExerciseAnalyticsDto>>> GetAllWithAnalytics(CancellationToken ct)
        => Ok(await _adminService.GetExercisesWithAnalyticsAsync(ct));

    [HttpPost]
    public async Task<ActionResult<ExerciseDto>> Create([FromBody] SaveExerciseRequest request, CancellationToken ct)
    {
        var created = await _adminService.CreateExerciseAsync(request, ct);
        return Created($"/api/admin/exercises/{created.Id}", created);
    }

    [HttpPut("{id:guid}")]
    public async Task<ActionResult<ExerciseDto>> Update(Guid id, [FromBody] SaveExerciseRequest request, CancellationToken ct)
        => Ok(await _adminService.UpdateExerciseAsync(id, request, ct));

    [HttpPut("{id:guid}/reactivate")]
    public async Task<ActionResult<ExerciseDto>> Reactivate(Guid id, CancellationToken ct)
        => Ok(await _adminService.ReactivateExerciseAsync(id, ct));

    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> Delete(Guid id, CancellationToken ct)
    {
        await _adminService.DeleteExerciseAsync(id, ct);
        return NoContent();
    }

    [HttpPost("preview-xp")]
    public ActionResult<XpPreviewResponse> PreviewXp([FromBody] XpPreviewRequest request)
        => Ok(_adminService.PreviewXp(request));
}
