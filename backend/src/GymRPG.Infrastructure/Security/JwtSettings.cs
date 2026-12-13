namespace GymRPG.Infrastructure.Security;

public class JwtSettings
{
    public const string SectionName = "Jwt";
    public const string DefaultDevSecretKey = "GymRPG_SuperSecretKey_For_JWT_Auth_2026_Minimum32Chars!";

    public string Issuer { get; set; } = "GymRPG.Api";
    public string Audience { get; set; } = "GymRPG.Client";
    public string SecretKey { get; set; } = DefaultDevSecretKey;
    public int ExpirationMinutes { get; set; } = 720;
}
