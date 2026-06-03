using System.Text.Json.Serialization;

namespace RouteService.Entities;

public class Route
{
    public Guid Id { get; set; }
    public string RouteNumber { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public List<RouteStop> RouteStops { get; set; } = new();
}
