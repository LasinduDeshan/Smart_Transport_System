using System.Text.Json.Serialization;

namespace RouteService.Entities;

public class RouteStop
{
    public Guid RouteId { get; set; }
    
    [JsonIgnore]
    public Route Route { get; set; } = null!;

    public Guid StopId { get; set; }
    public Stop Stop { get; set; } = null!;

    public int Sequence { get; set; }
}
