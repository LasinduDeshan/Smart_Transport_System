using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using StackExchange.Redis;
using Confluent.Kafka;
using TrackingService.Data;
using TrackingService.DTOs;
using TrackingService.Entities;

namespace TrackingService.Controllers;

[ApiController]
[Route("tracking")]
public class TrackingController : ControllerBase
{
    private readonly TrackingDbContext _context;
    private readonly IDatabase _redisDb;
    private readonly IProducer<string, string> _kafkaProducer;

    public TrackingController(
        TrackingDbContext context, 
        IConnectionMultiplexer redis, 
        IProducer<string, string> kafkaProducer)
    {
        _context = context;
        _redisDb = redis.GetDatabase();
        _kafkaProducer = kafkaProducer;
    }

    [HttpPost]
    public async Task<IActionResult> AddTrackingRecord([FromBody] TrackingRequestDto request)
    {
        if (string.IsNullOrWhiteSpace(request.BusId))
        {
            return BadRequest("BusId is required.");
        }

        var timestamp = DateTime.UtcNow;

        // 1. Store in PostgreSQL
        var record = new TrackingRecord
        {
            Id = Guid.NewGuid(),
            BusId = request.BusId.Trim(),
            Latitude = request.Latitude,
            Longitude = request.Longitude,
            Timestamp = timestamp
        };

        await _context.TrackingRecords.AddAsync(record);
        await _context.SaveChangesAsync();

        var currentLoc = new
        {
            busId = request.BusId.Trim().ToUpper(),
            latitude = request.Latitude,
            longitude = request.Longitude,
            timestamp = timestamp
        };
        var json = System.Text.Json.JsonSerializer.Serialize(currentLoc);

        // 2. Store in Redis (Fast cache for current locations)
        var redisKey = $"bus:{request.BusId.Trim().ToUpper()}";
        await _redisDb.StringSetAsync(redisKey, json);

        // 3. Publish to Kafka
        var kafkaMessage = new Message<string, string>
        {
            Key = request.BusId.Trim().ToUpper(),
            Value = json
        };
        await _kafkaProducer.ProduceAsync("bus-location-updated", kafkaMessage);

        return Ok(record);
    }

    [HttpGet("{busId}")]
    public async Task<IActionResult> GetTrackingHistory(string busId)
    {
        if (string.IsNullOrWhiteSpace(busId))
        {
            return BadRequest("BusId is required.");
        }

        var history = await _context.TrackingRecords
            .Where(r => r.BusId.ToLower() == busId.Trim().ToLower())
            .OrderByDescending(r => r.Timestamp)
            .ToListAsync();

        return Ok(history);
    }

    [HttpGet("{busId}/current")]
    public async Task<IActionResult> GetCurrentLocation(string busId)
    {
        if (string.IsNullOrWhiteSpace(busId))
        {
            return BadRequest("BusId is required.");
        }

        var redisKey = $"bus:{busId.Trim().ToUpper()}";
        var json = await _redisDb.StringGetAsync(redisKey);

        if (json.IsNullOrEmpty)
        {
            return NotFound(new { message = $"Current GPS location for bus '{busId}' not found in Redis." });
        }

        var result = System.Text.Json.JsonSerializer.Deserialize<object>(json!);
        return Ok(result);
    }
}
