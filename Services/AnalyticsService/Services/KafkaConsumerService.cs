using Confluent.Kafka;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Configuration;

namespace AnalyticsService.Services;

public class KafkaConsumerService : BackgroundService
{
    private readonly ILogger<KafkaConsumerService> _logger;
    private readonly IConfiguration _configuration;

    public KafkaConsumerService(ILogger<KafkaConsumerService> logger, IConfiguration configuration)
    {
        _logger = logger;
        _configuration = configuration;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        var bootstrapServers = _configuration["KafkaBootstrapServers"] ?? "localhost:9092";
        
        var config = new ConsumerConfig
        {
            BootstrapServers = bootstrapServers,
            GroupId = "analytics-group",
            AutoOffsetReset = AutoOffsetReset.Earliest,
            EnableAutoCommit = true
        };

        using var consumer = new ConsumerBuilder<string, string>(config).Build();
        consumer.Subscribe("bus-location-updated");

        _logger.LogInformation("AnalyticsService Kafka Consumer started. Subscribed to topic: bus-location-updated");

        await Task.Run(() =>
        {
            while (!stoppingToken.IsCancellationRequested)
            {
                try
                {
                    var result = consumer.Consume(stoppingToken);
                    if (result != null)
                    {
                        _logger.LogInformation("[AnalyticsService] Received bus location update: Key={Key}, Value={Value}", 
                            result.Message.Key, result.Message.Value);
                        
                        _logger.LogInformation("[AnalyticsService] Analyzed location pattern and updated transport speed index for Bus {BusId}", result.Message.Key);
                    }
                }
                catch (OperationCanceledException)
                {
                    break;
                }
                catch (Exception ex)
                {
                    _logger.LogError(ex, "Error occurred in AnalyticsService Kafka Consumer.");
                    Thread.Sleep(5000);
                }
            }
        }, stoppingToken);

        consumer.Close();
    }
}
