using System.Security.Claims;

namespace GymRPG.Api.Extensions;

public static class ClaimsPrincipalExtensions
{
    public static Guid GetUserId(this ClaimsPrincipal principal)
    {
        var raw = principal.FindFirstValue(ClaimTypes.NameIdentifier);
        if (!Guid.TryParse(raw, out var id))
            throw new UnauthorizedAccessException("Token JWT invalid sau expirat.");
        return id;
    }
}
