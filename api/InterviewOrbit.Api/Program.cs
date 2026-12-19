using InterviewOrbit.Api.Transcription;
using InterviewOrbit.Api.Data;
using InterviewOrbit.Api.Sessions;
using Microsoft.EntityFrameworkCore;
using Microsoft.AspNetCore.HttpOverrides;

var builder = WebApplication.CreateBuilder(args);
builder.Services.AddTranscription();
builder.Services.AddInterviewOrbitDatabase(builder.Configuration); // BTHOR-20: only when a database is configured

// The hosted web app (GitHub Pages) calls this API from another origin (BTHOR-16). Only listed origins are allowed.
var origins = builder.Configuration.GetSection("Cors:AllowedOrigins").Get<string[]>() ?? ["https://bthoreau88.github.io"];
builder.Services.AddCors(o => o.AddDefaultPolicy(p => p.WithOrigins(origins).WithMethods("POST", "GET").AllowAnyHeader()));

// Behind the host's proxy, the client address is in X-Forwarded-For; the rate limit needs the real one per client.
builder.Services.Configure<ForwardedHeadersOptions>(o =>
{
    o.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;
    o.KnownNetworks.Clear();
    o.KnownProxies.Clear();
});

var app = builder.Build();
app.UseForwardedHeaders();
app.UseCors();
app.UseRateLimiter();

// Liveness check used by local runs, CI and the hosting platform.
app.MapGet("/health", () => Results.Ok(new { status = "ok" }));
app.MapTranscriptions();

// Session storage (BTHOR-58) exists only when a database is configured; the hosted API has none yet.
if (DatabaseSetup.IsConfigured(app.Configuration))
{
    if (app.Configuration.GetValue<bool>("Database:MigrateOnStartup"))
    {
        using var scope = app.Services.CreateScope();
        scope.ServiceProvider.GetRequiredService<InterviewOrbitDbContext>().Database.Migrate();
    }
    app.MapSessions();
}

app.Run();

// Exposed so the test project can host the API with WebApplicationFactory.
public partial class Program { }
