using GymRPG.Application.Interfaces;
using GymRPG.Infrastructure.Persistence;
using GymRPG.Infrastructure.Security;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace GymRPG.Infrastructure;

public static class DependencyInjection
{
    public static IServiceCollection AddInfrastructure(this IServiceCollection services, IConfiguration configuration)
    {
        var provider = configuration["Database:Provider"] ?? "Sqlite";

        services.AddDbContext<AppDbContext>(options =>
        {
            if (provider.Equals("PostgreSQL", StringComparison.OrdinalIgnoreCase))
            {
                var pgConn = configuration.GetConnectionString("PostgreSQL")
                    ?? throw new InvalidOperationException("Connection string 'PostgreSQL' lipsește.");
                options.UseNpgsql(pgConn, o => o.UseQuerySplittingBehavior(QuerySplittingBehavior.SplitQuery));
            }
            else
            {
                var sqliteConn = configuration.GetConnectionString("Sqlite") ?? "Data Source=gymrpg.db";
                options.UseSqlite(sqliteConn, o => o.UseQuerySplittingBehavior(QuerySplittingBehavior.SplitQuery));
            }
        });

        services.Configure<JwtSettings>(configuration.GetSection(JwtSettings.SectionName));
        services.AddScoped<IUnitOfWork, UnitOfWork>();
        services.AddScoped<IGymRpgQueries, GymRpgQueries>();
        services.AddScoped<IJwtTokenGenerator, JwtTokenGenerator>();
        services.AddSingleton<IPasswordHasherService, PasswordHasherService>();
        services.AddScoped<DbSeeder>();

        return services;
    }
}
