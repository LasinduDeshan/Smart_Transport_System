using Microsoft.EntityFrameworkCore;
using StackExchange.Redis;
using Confluent.Kafka;
using TrackingService.Data;
using Prometheus;

var builder = WebApplication.CreateBuilder(args);

// Add services to the container.
builder.Services.AddControllers();
builder.Services.AddOpenApi();

builder.Services.AddDbContext<TrackingDbContext>(options =>
    options.UseNpgsql(builder.Configuration.GetConnectionString("DefaultConnection")));

// Register Redis Connection Multiplexer
var redisConnStr = builder.Configuration["RedisConnection"] ?? "localhost:6379";
builder.Services.AddSingleton<IConnectionMultiplexer>(sp => 
    ConnectionMultiplexer.Connect(redisConnStr));

// Register Kafka Producer
var kafkaBootstrap = builder.Configuration["KafkaBootstrapServers"] ?? "localhost:9092";
var producerConfig = new ProducerConfig { BootstrapServers = kafkaBootstrap };
builder.Services.AddSingleton<IProducer<string, string>>(sp => 
    new ProducerBuilder<string, string>(producerConfig).Build());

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

// Ensure the database is created
using (var scope = app.Services.CreateScope())
{
    var dbContext = scope.ServiceProvider.GetRequiredService<TrackingDbContext>();
    await dbContext.Database.EnsureCreatedAsync();
}

app.Run();
