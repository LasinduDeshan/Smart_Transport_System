using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using RouteService.Data;
using RouteService.DTOs;
using RouteService.Entities;
using RouteEntity = RouteService.Entities.Route;

namespace RouteService.Controllers;

[ApiController]
[Route("routes")]
public class RoutesController : ControllerBase
{
    private readonly RouteDbContext _context;

    public RoutesController(RouteDbContext context)
    {
        _context = context;
    }

    [HttpGet]
    public async Task<ActionResult<IEnumerable<RouteResponseDto>>> GetRoutes()
    {
        var routes = await _context.Routes
            .Include(r => r.RouteStops)
            .ThenInclude(rs => rs.Stop)
            .ToListAsync();

        var response = routes.Select(r => MapToDto(r)).ToList();
        return Ok(response);
    }

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<RouteResponseDto>> GetRoute(Guid id)
    {
        var route = await _context.Routes
            .Include(r => r.RouteStops)
            .ThenInclude(rs => rs.Stop)
            .FirstOrDefaultAsync(r => r.Id == id);

        if (route == null)
        {
            return NotFound($"Route with ID {id} not found.");
        }

        return Ok(MapToDto(route));
    }

    [HttpPost]
    public async Task<ActionResult<RouteResponseDto>> CreateRoute([FromBody] CreateRouteRequestDto request)
    {
        if (string.IsNullOrWhiteSpace(request.RouteNumber))
        {
            return BadRequest("Route number is required.");
        }

        var route = new RouteEntity
        {
            Id = Guid.NewGuid(),
            RouteNumber = request.RouteNumber,
            Name = request.Name
        };

        await _context.Routes.AddAsync(route);

        if (request.Stops != null)
        {
            foreach (var stopDto in request.Stops)
            {
                if (string.IsNullOrWhiteSpace(stopDto.Name)) continue;

                var stopNameNormalized = stopDto.Name.Trim();
                var stop = await _context.Stops
                    .FirstOrDefaultAsync(s => s.Name.ToLower() == stopNameNormalized.ToLower());

                if (stop == null)
                {
                    stop = new Stop
                    {
                        Id = Guid.NewGuid(),
                        Name = stopNameNormalized
                    };
                    await _context.Stops.AddAsync(stop);
                    // Save changes so we don't duplicate if same stop is referenced multiple times in concurrent/sequential loops
                    await _context.SaveChangesAsync();
                }

                var routeStop = new RouteStop
                {
                    RouteId = route.Id,
                    Route = route,
                    StopId = stop.Id,
                    Stop = stop,
                    Sequence = stopDto.Sequence
                };

                await _context.RouteStops.AddAsync(routeStop);
            }
        }

        await _context.SaveChangesAsync();

        var createdRoute = await _context.Routes
            .Include(r => r.RouteStops)
            .ThenInclude(rs => rs.Stop)
            .FirstAsync(r => r.Id == route.Id);

        return CreatedAtAction(nameof(GetRoute), new { id = createdRoute.Id }, MapToDto(createdRoute));
    }

    private static RouteResponseDto MapToDto(RouteEntity route)
    {
        return new RouteResponseDto
        {
            Id = route.Id,
            RouteNumber = route.RouteNumber,
            Name = route.Name,
            Stops = route.RouteStops
                .OrderBy(rs => rs.Sequence)
                .Select(rs => new RouteStopResponseDto
                {
                    StopId = rs.StopId,
                    Name = rs.Stop.Name,
                    Sequence = rs.Sequence
                }).ToList()
        };
    }
}
