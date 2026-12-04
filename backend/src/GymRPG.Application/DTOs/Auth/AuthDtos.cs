using GymRPG.Domain.Enums;

namespace GymRPG.Application.DTOs.Auth;

public record RegisterRequest(
    string Username,
    string Email,
    string FullName,
    string Password,
    UserRole Role = UserRole.Athlete
);

public record LoginRequest(
    string EmailOrUsername,
    string Password
);

public record CurrentUserDto(
    Guid Id,
    string Username,
    string Email,
    string FullName,
    string Role,
    string VisibilityMode,
    string AvatarTier,
    int CurrentStreak,
    int BestStreak,
    int TotalXp
);

public record AuthResponse(
    string Token,
    DateTime ExpiresAtUtc,
    CurrentUserDto User
);
