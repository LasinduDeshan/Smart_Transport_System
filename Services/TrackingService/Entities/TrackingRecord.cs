namespace TrackingService.Entities;

public class TrackingRecord
{
    public Guid Id { get; set; }
    public string BusId { get; set; } = string.Empty;
    public double Latitude { get; set; }
    public double Longitude { get; set; }
    public DateTime Timestamp { get; set; }
}
