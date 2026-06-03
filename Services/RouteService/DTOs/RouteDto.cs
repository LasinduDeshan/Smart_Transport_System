namespace RouteService.DTOs;

public class RouteResponseDto
{
    public Guid Id { get; set; }
    public string RouteNumber { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public List<RouteStopResponseDto> Stops { get; set; } = new();
}

public class RouteStopResponseDto
{
    public Guid StopId { get; set; }
    public string Name { get; set; } = string.Empty;
    public int Sequence { get; set; }
}

public class CreateRouteRequestDto
{
    public string RouteNumber { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public List<CreateRouteStopRequestDto> Stops { get; set; } = new();
}

public class CreateRouteStopRequestDto
{
    public string Name { get; set; } = string.Empty;
    public int Sequence { get; set; }
}
