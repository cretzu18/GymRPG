using GymRPG.Application.DTOs.Auth;
using GymRPG.Application.Interfaces;
using GymRPG.Domain.Entities;
using GymRPG.Domain.Enums;
using GymRPG.Domain.Exceptions;

namespace GymRPG.Application.Services;

public class AuthService : IAuthService
{
    private readonly IUnitOfWork _unitOfWork;
    private readonly IPasswordHasherService _passwordHasher;
    private readonly IJwtTokenGenerator _jwtTokenGenerator;

    public AuthService(
        IUnitOfWork unitOfWork,
        IPasswordHasherService passwordHasher,
        IJwtTokenGenerator jwtTokenGenerator)
    {
        _unitOfWork = unitOfWork;
        _passwordHasher = passwordHasher;
        _jwtTokenGenerator = jwtTokenGenerator;
    }

    public async Task<AuthResponse> RegisterAsync(RegisterRequest request, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(request.Username) || string.IsNullOrWhiteSpace(request.Email))
            throw new ValidationException("Username-ul și adresa de email sunt obligatorii.");

        if (!Enum.IsDefined(typeof(UserRole), request.Role))
            throw new ValidationException("Rolul selectat este invalid.");

        if (request.Role == UserRole.Admin)
            throw new ForbiddenAccessException("Înregistrarea cu rolul de Administrator nu este permisă.");

        var trimmedUsername = request.Username.Trim();
        var normalizedEmail = request.Email.Trim().ToLowerInvariant();
        var trimmedFullName = string.IsNullOrWhiteSpace(request.FullName) ? trimmedUsername : request.FullName.Trim();

        if (trimmedUsername.Length > 64)
            throw new ValidationException("Username-ul nu poate depăși 64 de caractere.");

        if (normalizedEmail.Length > 160 || !IsValidEmail(normalizedEmail))
            throw new ValidationException("Adresa de email nu este validă.");

        if (trimmedFullName.Length > 160)
            throw new ValidationException("Numele complet nu poate depăși 160 de caractere.");

        if (string.IsNullOrWhiteSpace(request.Password) || request.Password.Length < 6)
            throw new ValidationException("Parola trebuie să aibă cel puțin 6 caractere.");

        var normalizedUsername = trimmedUsername.ToLowerInvariant();

        if (await _unitOfWork.Users.AnyAsync(u => u.Email == normalizedEmail || u.Email.ToLower() == normalizedEmail, ct))
            throw new ConflictException("Există deja un cont înregistrat cu această adresă de email.");

        bool usernameTaken = await _unitOfWork.Users.AnyAsync(
            u => u.Username == trimmedUsername || u.Username.ToLower() == normalizedUsername, ct);
        if (!usernameTaken && HasNonAscii(trimmedUsername))
        {
            var allUsers = await _unitOfWork.Users.ListAsync(ct: ct);
            usernameTaken = allUsers.Any(u => string.Equals(u.Username, trimmedUsername, StringComparison.OrdinalIgnoreCase));
        }

        if (usernameTaken)
            throw new ConflictException("Acest username este deja utilizat.");

        var user = new User
        {
            Username = trimmedUsername,
            Email = normalizedEmail,
            FullName = trimmedFullName,
            Role = request.Role,
            VisibilityMode = ProfileVisibility.Private,
            AvatarTier = AvatarTier.NoviceBorder,
            CurrentStreak = 0,
            BestStreak = 0,
            TotalXp = 0,
            CreatedAtUtc = DateTime.UtcNow
        };
        user.PasswordHash = _passwordHasher.HashPassword(user, request.Password);

        var muscleGroups = await _unitOfWork.MuscleGroups.ListAsync(ct: ct);

        await _unitOfWork.ExecuteInTransactionAsync(async token =>
        {
            await _unitOfWork.Users.AddAsync(user, token);

            if (user.Role == UserRole.Athlete)
            {
                var progressList = muscleGroups.Select(mg => new UserMuscleProgress
                {
                    UserId = user.Id,
                    MuscleGroupId = mg.Id,
                    TotalXp = 0,
                    Level = 1,
                    RadarScore = 2.0,
                    UpdatedAtUtc = DateTime.UtcNow
                });
                await _unitOfWork.UserMuscleProgresses.AddRangeAsync(progressList, token);

                var starterQuests = new List<PersonalQuest>
                {
                    new()
                    {
                        UserId = user.Id,
                        Title = "Primul pas spre consistență",
                        Description = "Finalizează un antrenament cu >85% respectare a cronometrului de pauză.",
                        Type = QuestType.Timer,
                        TargetValue = 85,
                        CurrentProgress = 0,
                        XpReward = 150
                    },
                    new()
                    {
                        UserId = user.Id,
                        Title = "Construiește seria săptămânală",
                        Description = "Atinge o serie de 3 antrenamente consecutive.",
                        Type = QuestType.Streak,
                        TargetValue = 3,
                        CurrentProgress = 0,
                        XpReward = 200
                    }
                };
                await _unitOfWork.PersonalQuests.AddRangeAsync(starterQuests, token);
            }

            await _unitOfWork.SaveChangesAsync(token);
        }, ct);

        var (token, expiresAtUtc) = _jwtTokenGenerator.GenerateToken(user);
        return new AuthResponse(token, expiresAtUtc, MapUser(user));
    }

    public async Task<AuthResponse> LoginAsync(LoginRequest request, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(request.EmailOrUsername) || string.IsNullOrWhiteSpace(request.Password))
            throw new ValidationException("Introduceți email-ul/username-ul și parola.");

        var rawIdentifier = request.EmailOrUsername.Trim();
        var identifier = rawIdentifier.ToLowerInvariant();
        var user = await _unitOfWork.Users.FirstOrDefaultAsync(
            u => u.Email == identifier || u.Email.ToLower() == identifier || u.Username == rawIdentifier || u.Username.ToLower() == identifier, ct);

        if (user is null && HasNonAscii(rawIdentifier))
        {
            var allUsers = await _unitOfWork.Users.ListAsync(ct: ct);
            user = allUsers.FirstOrDefault(u =>
                string.Equals(u.Email, rawIdentifier, StringComparison.OrdinalIgnoreCase) ||
                string.Equals(u.Username, rawIdentifier, StringComparison.OrdinalIgnoreCase));
        }

        if (user is null || !_passwordHasher.VerifyPassword(user, user.PasswordHash, request.Password))
            throw new UnauthorizedAccessException("Date de autentificare invalide.");

        var (token, expiresAtUtc) = _jwtTokenGenerator.GenerateToken(user);
        return new AuthResponse(token, expiresAtUtc, MapUser(user));
    }

    private static bool HasNonAscii(string value)
    {
        foreach (char c in value)
        {
            if (c > 127) return true;
        }
        return false;
    }

    private static bool IsValidEmail(string email)
    {
        if (!System.Net.Mail.MailAddress.TryCreate(email, out var parsed))
            return false;
        int atIndex = parsed.Address.IndexOf('@');
        return string.Equals(parsed.Address, email, StringComparison.OrdinalIgnoreCase)
            && atIndex > 0
            && parsed.Address.IndexOf('.', atIndex) > atIndex + 1;
    }

    public async Task<CurrentUserDto> GetCurrentUserAsync(Guid userId, CancellationToken ct = default)
    {
        var user = await _unitOfWork.Users.GetByIdAsync(userId, ct)
            ?? throw new NotFoundException(nameof(User), userId);

        return MapUser(user);
    }

    private static CurrentUserDto MapUser(User u) => new(
        u.Id,
        u.Username,
        u.Email,
        u.FullName,
        u.Role.ToString(),
        u.VisibilityMode.ToString(),
        u.AvatarTier.ToString(),
        u.CurrentStreak,
        u.BestStreak,
        u.TotalXp
    );
}
