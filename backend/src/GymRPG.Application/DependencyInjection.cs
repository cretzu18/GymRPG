using GymRPG.Application.Interfaces;
using GymRPG.Application.Services;
using GymRPG.Application.Services.Gamification;
using Microsoft.Extensions.DependencyInjection;

namespace GymRPG.Application;

public static class DependencyInjection
{
    public static IServiceCollection AddApplication(this IServiceCollection services)
    {
        // Servicii pure de domeniu / gamificare
        services.AddSingleton<IXpCalculationService, XpCalculationService>();
        services.AddSingleton<ISymbolicRewardService, SymbolicRewardService>();
        services.AddSingleton<IProfilePrivacyGuard, ProfilePrivacyGuard>();

        // Strategy Pattern (Self vs. Competitive)
        services.AddSingleton<IGamificationStrategy, SelfGamificationStrategy>();
        services.AddSingleton<IGamificationStrategy, CompetitiveGamificationStrategy>();
        services.AddSingleton<IGamificationStrategyResolver, GamificationStrategyResolver>();

        // Servicii de orchestrare (Use Cases)
        services.AddScoped<IWeeklyQuestService, WeeklyQuestService>();
        services.AddScoped<IAuthService, AuthService>();
        services.AddScoped<IWorkoutService, WorkoutService>();
        services.AddScoped<IProfileService, ProfileService>();
        services.AddScoped<ILeaderboardService, LeaderboardService>();
        services.AddScoped<ITrainerService, TrainerService>();
        services.AddScoped<IAdminExerciseService, AdminExerciseService>();

        return services;
    }
}
