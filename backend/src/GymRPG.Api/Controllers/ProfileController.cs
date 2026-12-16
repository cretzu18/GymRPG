using GymRPG.Api.Extensions;
using GymRPG.Application.DTOs.Auth;
using GymRPG.Application.DTOs.Profile;
using GymRPG.Application.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace GymRPG.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize(Roles = "Athlete")]
public class ProfileController : ControllerBase
{
    private readonly IProfileService _profileService;

    public ProfileController(IProfileService profileService)
    {
        _profileService = profileService;
    }

    [HttpGet("dashboard")]
    public async Task<ActionResult<DashboardDto>> Dashboard(CancellationToken ct)
        => Ok(await _profileService.GetDashboardAsync(User.GetUserId(), ct));

    [HttpGet("me")]
    public async Task<ActionResult<ProfileDetailDto>> Me(CancellationToken ct)
        => Ok(await _profileService.GetProfileDetailAsync(User.GetUserId(), ct));

    [HttpPut("visibility")]
    public async Task<ActionResult<CurrentUserDto>> UpdateVisibility([FromBody] UpdateVisibilityRequest request, CancellationToken ct)
        => Ok(await _profileService.UpdateVisibilityAsync(User.GetUserId(), request.VisibilityMode, ct));

    [HttpPost("trainers/{trainerId:guid}")]
    public async Task<IActionResult> GrantTrainerAccess(Guid trainerId, CancellationToken ct)
    {
        await _profileService.GrantTrainerAccessAsync(User.GetUserId(), trainerId, ct);
        return NoContent();
    }

    [HttpDelete("trainers/{trainerId:guid}")]
    public async Task<IActionResult> RevokeTrainerAccess(Guid trainerId, CancellationToken ct)
    {
        await _profileService.RevokeTrainerAccessAsync(User.GetUserId(), trainerId, ct);
        return NoContent();
    }

    [HttpPost("quests")]
    public async Task<ActionResult<PersonalQuestDto>> CreateQuest([FromBody] CreatePersonalQuestRequest request, CancellationToken ct)
    {
        var quest = await _profileService.CreatePersonalQuestAsync(User.GetUserId(), request, ct);
        return Created($"/api/profile/quests/{quest.Id}", quest);
    }

    [HttpPost("quests/{questId:guid}/claim")]
    public async Task<ActionResult<ClaimQuestRewardResponse>> ClaimQuestReward(Guid questId, CancellationToken ct)
        => Ok(await _profileService.ClaimPersonalQuestRewardAsync(User.GetUserId(), questId, ct));

    [HttpDelete("quests/{questId:guid}")]
    public async Task<IActionResult> DeleteQuest(Guid questId, CancellationToken ct)
    {
        await _profileService.DeletePersonalQuestAsync(User.GetUserId(), questId, ct);
        return NoContent();
    }

    [HttpPut("badges/{badgeId:guid}/equip")]
    public async Task<IActionResult> EquipBadge(Guid badgeId, CancellationToken ct)
    {
        await _profileService.EquipBadgeAsync(User.GetUserId(), badgeId, ct);
        return NoContent();
    }
}
