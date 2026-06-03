using Microsoft.EntityFrameworkCore;
using RouteService.Entities;

namespace RouteService.Data;

public class RouteDbContext : DbContext
{
    public RouteDbContext(DbContextOptions<RouteDbContext> options) : base(options)
    {
    }

    public DbSet<RouteService.Entities.Route> Routes => Set<RouteService.Entities.Route>();
    public DbSet<Stop> Stops => Set<Stop>();
    public DbSet<RouteStop> RouteStops => Set<RouteStop>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        // Configure RouteStop composite primary key
        modelBuilder.Entity<RouteStop>()
            .HasKey(rs => new { rs.RouteId, rs.StopId });

        // Configure relationships
        modelBuilder.Entity<RouteStop>()
            .HasOne(rs => rs.Route)
            .WithMany(r => r.RouteStops)
            .HasForeignKey(rs => rs.RouteId);

        modelBuilder.Entity<RouteStop>()
            .HasOne(rs => rs.Stop)
            .WithMany()
            .HasForeignKey(rs => rs.StopId);
    }
}
