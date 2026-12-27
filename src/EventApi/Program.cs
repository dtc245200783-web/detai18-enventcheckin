using System.Text.Json.Serialization;
using EventApi;
using EventApi.Endpoints;
using EventApi.Middleware;
using EventApi.Services;
using Microsoft.EntityFrameworkCore;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddDbContext<AppDb>(options =>
    options.UseSqlite(builder.Configuration.GetConnectionString("Events")));
builder.Services.AddSingleton<IRabbitPublisher, RabbitPublisher>();
builder.Services.AddSingleton<IEmailSender, SmtpEmailSender>();
builder.Services.AddScoped<IEventService, EventService>();
builder.Services.AddHostedService<OutboxPublisher>();
builder.Services.AddHostedService<EmailOutboxPublisher>();
builder.Services.AddValidation();
builder.Services.AddOpenApi();
builder.Services.AddProblemDetails();
builder.Services.AddExceptionHandler<ApiExceptionHandler>();
builder.Services.ConfigureHttpJsonOptions(options =>
    options.SerializerOptions.Converters.Add(new JsonStringEnumConverter()));
builder.Services.AddCors(options => options.AddDefaultPolicy(policy =>
    policy.AllowAnyOrigin().AllowAnyHeader().AllowAnyMethod()));

var app = builder.Build();

app.UseExceptionHandler();
app.UseStatusCodePages();
app.UseCors();
if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
}

await using (var scope = app.Services.CreateAsyncScope())
{
    var db = scope.ServiceProvider.GetRequiredService<AppDb>();
    await db.Database.EnsureCreatedAsync();
    await db.Database.ExecuteSqlRawAsync("""
        CREATE TABLE IF NOT EXISTS OutboxMessages (
            Id INTEGER NOT NULL CONSTRAINT PK_OutboxMessages PRIMARY KEY AUTOINCREMENT,
            RoutingKey TEXT NOT NULL,
            Payload TEXT NOT NULL,
            CreatedAt TEXT NOT NULL,
            PublishedAt TEXT NULL
        );
        CREATE INDEX IF NOT EXISTS IX_OutboxMessages_PublishedAt
            ON OutboxMessages (PublishedAt);
        CREATE TABLE IF NOT EXISTS EmailOutboxMessages (
            Id INTEGER NOT NULL CONSTRAINT PK_EmailOutboxMessages PRIMARY KEY AUTOINCREMENT,
            Recipient TEXT NOT NULL,
            Subject TEXT NOT NULL,
            Body TEXT NOT NULL,
            CreatedAt TEXT NOT NULL,
            SentAt TEXT NULL
        );
        CREATE INDEX IF NOT EXISTS IX_EmailOutboxMessages_SentAt
            ON EmailOutboxMessages (SentAt);
        """);
    if (!await db.Events.AnyAsync())
    {
        db.Events.AddRange(
            new EventItem
            {
                Name = "Ngày hội công nghệ",
                Location = "Hội trường A",
                StartsAt = DateTimeOffset.UtcNow.AddDays(7),
                Capacity = 100
            },
            new EventItem
            {
                Name = "Workshop .NET 10",
                Location = "Phòng Lab 2",
                StartsAt = DateTimeOffset.UtcNow.AddDays(14),
                Capacity = 40
            });
        await db.SaveChangesAsync();
    }
}

app.MapGet("/", () => TypedResults.Ok(new
{
    message = "Event Registration & Check-in API",
    events = "/events",
    openApi = "/openapi/v1.json"
})).WithSummary("API entry point");
app.MapGet("/health", () => TypedResults.Ok(new { status = "ok" }));
app.MapEventEndpoints();
app.MapRegistrationEndpoints();

await app.RunAsync();
