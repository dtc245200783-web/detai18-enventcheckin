using DashboardService;

var builder = WebApplication.CreateBuilder(args);
builder.Services.AddSignalR();
builder.Services.AddSingleton<DashboardState>();
builder.Services.AddHostedService<RabbitConsumer>();
builder.Services.AddCors(o => o.AddDefaultPolicy(p => p.AllowAnyOrigin().AllowAnyHeader().AllowAnyMethod()));

var app = builder.Build();
app.UseCors();
app.UseDefaultFiles();
app.UseStaticFiles();
app.MapHub<DashboardHub>("/dashboardHub");
app.MapGet("/health", () => Results.Ok(new { status = "ok" }));
app.MapGet("/stats", (DashboardState state) => Results.Ok(state.Snapshot()));
app.Run();
