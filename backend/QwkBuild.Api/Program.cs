using System.Threading.RateLimiting;
using Oracle.ManagedDataAccess.Client;
using QwkBuild.Api.Features.Enquiries;
using QwkBuild.Api.Infrastructure;

var builder = WebApplication.CreateBuilder(args);
var tnsAdmin = builder.Configuration["Oracle:TnsAdmin"];
if (!string.IsNullOrWhiteSpace(tnsAdmin))
{
    OracleConfiguration.TnsAdmin = tnsAdmin;
}

var connectionString = builder.Configuration.GetConnectionString("Oracle");
if (string.IsNullOrWhiteSpace(connectionString))
{
    throw new InvalidOperationException(
        "Configure the Oracle connection string using ConnectionStrings:Oracle.");
}

var allowedOrigins = builder.Configuration
    .GetSection("Cors:AllowedOrigins")
    .Get<string[]>() ?? [];
if (allowedOrigins.Length == 0)
{
    throw new InvalidOperationException("Configure at least one allowed website origin.");
}

builder.Services.AddOpenApi();
builder.Services.AddScoped<IEnquiryRepository>(
    _ => new OracleEnquiryRepository(connectionString));
builder.Services.AddScoped<ISubmitEnquiryHandler, SubmitEnquiryHandler>();

builder.Services.AddCors(options =>
{
    options.AddDefaultPolicy(policy =>
        policy.WithOrigins(allowedOrigins)
            .WithMethods("POST")
            .WithHeaders("Content-Type"));
});

builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    options.AddPolicy("public-enquiries", context =>
        RateLimitPartition.GetFixedWindowLimiter(
            context.Connection.RemoteIpAddress?.ToString() ?? "unknown",
            _ => new FixedWindowRateLimiterOptions
            {
                AutoReplenishment = true,
                PermitLimit = 5,
                Window = TimeSpan.FromMinutes(1),
                QueueLimit = 0
            }));
});

var app = builder.Build();

app.UseForwardedHeaders();
app.UseRouting();
app.UseCors();
app.UseRateLimiter();

app.MapGet("/health", () => TypedResults.Ok(new { status = "ok" }))
    .WithName("HealthCheck")
    .WithSummary("Check API health");

app.MapEnquiryEndpoints();

if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
}

app.Run();
