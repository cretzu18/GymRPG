using GymRPG.Domain.Entities;
using GymRPG.Domain.Enums;
using GymRPG.Domain.Exceptions;

namespace GymRPG.Application.Services.Gamification;

public interface IProfilePrivacyGuard
{
    bool CanTrainerViewAthlete(User athlete, bool isTrainerWhitelisted);
    void EnsureTrainerCanViewAthlete(User athlete, bool isTrainerWhitelisted);
}

public class ProfilePrivacyGuard : IProfilePrivacyGuard
{
    public bool CanTrainerViewAthlete(User athlete, bool isTrainerWhitelisted)
    {
        return athlete.VisibilityMode switch
        {
            ProfileVisibility.Public => true,
            ProfileVisibility.TrainersOnly => isTrainerWhitelisted,
            ProfileVisibility.Private => false,
            _ => false
        };
    }

    public void EnsureTrainerCanViewAthlete(User athlete, bool isTrainerWhitelisted)
    {
        if (!CanTrainerViewAthlete(athlete, isTrainerWhitelisted))
        {
            throw new ForbiddenAccessException(
                "Acces interzis: profilul sportivului nu este public și nu figurați în lista de antrenori autorizați.");
        }
    }
}
