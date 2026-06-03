using Microsoft.EntityFrameworkCore;
using RouteService.Data;
using RouteService.Entities;
using Prometheus;

var builder = WebApplication.CreateBuilder(args);

// Add services to the container.
builder.Services.AddControllers();
builder.Services.AddOpenApi();

builder.Services.AddDbContext<RouteDbContext>(options =>
    options.UseNpgsql(builder.Configuration.GetConnectionString("DefaultConnection")));

var app = builder.Build();

app.UseMetricServer();
app.UseHttpMetrics();

// Configure the HTTP request pipeline.
if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
}

app.UseHttpsRedirection();

app.MapControllers();

// Ensure the database is created and seed example data
using (var scope = app.Services.CreateScope())
{
    var dbContext = scope.ServiceProvider.GetRequiredService<RouteDbContext>();
    await dbContext.Database.EnsureCreatedAsync();

    // Seed Route 138 if it doesn't exist
    if (!await dbContext.Routes.AnyAsync())
    {
        var route138 = new RouteService.Entities.Route
        {
            Id = Guid.NewGuid(),
            RouteNumber = "138",
            Name = "Pettah - Maharagama"
        };

        var stopPettah = new Stop { Id = Guid.NewGuid(), Name = "Pettah" };
        var stopTownHall = new Stop { Id = Guid.NewGuid(), Name = "Town Hall" };
        var stopNugegoda = new Stop { Id = Guid.NewGuid(), Name = "Nugegoda" };
        var stopMaharagama = new Stop { Id = Guid.NewGuid(), Name = "Maharagama" };

        await dbContext.Stops.AddRangeAsync(stopPettah, stopTownHall, stopNugegoda, stopMaharagama);

        var routeStops = new List<RouteStop>
        {
            new() { RouteId = route138.Id, Route = route138, StopId = stopPettah.Id, Stop = stopPettah, Sequence = 1 },
            new() { RouteId = route138.Id, Route = route138, StopId = stopTownHall.Id, Stop = stopTownHall, Sequence = 2 },
            new() { RouteId = route138.Id, Route = route138, StopId = stopNugegoda.Id, Stop = stopNugegoda, Sequence = 3 },
            new() { RouteId = route138.Id, Route = route138, StopId = stopMaharagama.Id, Stop = stopMaharagama, Sequence = 4 }
        };

        await dbContext.Routes.AddAsync(route138);
        await dbContext.RouteStops.AddRangeAsync(routeStops);
        await dbContext.SaveChangesAsync();
    }
}

app.Run();
