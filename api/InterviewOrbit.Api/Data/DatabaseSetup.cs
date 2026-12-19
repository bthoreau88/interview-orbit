using Microsoft.EntityFrameworkCore;

namespace InterviewOrbit.Api.Data;

public static class DatabaseSetup
{
    /// <summary>
    /// Registers the database only when one is configured (Database:Provider = sqlite or postgres, plus
    /// ConnectionStrings:Default). The hosted API has no database yet, so it keeps running exactly as before.
    /// Code that needs the database asks for InterviewOrbitDbContext and doesn't care which provider is behind it.
    /// </summary>
    public static bool IsConfigured(IConfiguration config) =>
        !string.IsNullOrEmpty(config["Database:Provider"]) && !string.IsNullOrEmpty(config.GetConnectionString("Default"));

    public static IServiceCollection AddInterviewOrbitDatabase(this IServiceCollection services, IConfiguration config)
    {
        var provider = config["Database:Provider"]?.Trim().ToLowerInvariant();
        var connection = config.GetConnectionString("Default");
        if (string.IsNullOrEmpty(provider) || string.IsNullOrEmpty(connection)) return services;

        switch (provider)
        {
            case "sqlite":
                services.AddDbContext<SqliteDbContext>(o => o.UseSqlite(connection));
                services.AddScoped<InterviewOrbitDbContext>(sp => sp.GetRequiredService<SqliteDbContext>());
                break;
            case "postgres":
                services.AddDbContext<PostgresDbContext>(o => o.UseNpgsql(connection));
                services.AddScoped<InterviewOrbitDbContext>(sp => sp.GetRequiredService<PostgresDbContext>());
                break;
            default:
                throw new InvalidOperationException($"Database:Provider must be 'sqlite' or 'postgres', not '{provider}'.");
        }
        return services;
    }
}
