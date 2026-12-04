using GymRPG.Application.Interfaces;
using GymRPG.Application.Services;
using Microsoft.Extensions.DependencyInjection;

namespace GymRPG.Application;

public static class DependencyInjection
{
    public static IServiceCollection AddApplication(this IServiceCollection services)
    {
        services.AddScoped<IAuthService, AuthService>();
        return services;
    }
}
