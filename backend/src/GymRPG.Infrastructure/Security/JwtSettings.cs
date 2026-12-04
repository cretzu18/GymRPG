namespace GymRPG.Infrastructure.Security;

public class JwtSettings
{
    public const string SectionName = "Jwt";
    public string Issuer { get; set; } = "GymRPG.Api";
    public string Audience { get; set; } = "GymRPG.Client";
    public string SecretKey { get; set; } = "GymRPG_SuperSecretKey_For_JWT_Auth_2026_Minimum32Chars!";
    public int ExpirationMinutes { get; set; } = 720;
}
