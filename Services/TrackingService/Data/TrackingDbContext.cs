using Microsoft.EntityFrameworkCore;
using TrackingService.Entities;

namespace TrackingService.Data;

public class TrackingDbContext : DbContext
{
    public TrackingDbContext(DbContextOptions<TrackingDbContext> options) : base(options)
    {
    }

    public DbSet<TrackingRecord> TrackingRecords => Set<TrackingRecord>();
}
