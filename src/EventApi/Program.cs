using System.Text.Json.Serialization;
using EventApi;
using EventApi.Endpoints;
using EventApi.Middleware;
using EventApi.Services;
using Microsoft.EntityFrameworkCore;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddDbContext<AppDb>(options =>
    options.UseSqlite(builder.Configuration.GetConnectionString("Events") ?? "Data Source=events.db"));
builder.Services.AddSingleton<IRabbitPublisher, RabbitPublisher>();
builder.Services.AddScoped<IEventService, EventService>();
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
app.MapEventEndpoints();
app.MapRegistrationEndpoints();

await app.RunAsync();
