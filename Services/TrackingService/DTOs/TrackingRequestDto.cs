namespace TrackingService.DTOs;

public class TrackingRequestDto
{
    public string BusId { get; set; } = string.Empty;
    public double Latitude { get; set; }
    public double Longitude { get; set; }
}
