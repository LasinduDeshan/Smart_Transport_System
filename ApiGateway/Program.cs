using Prometheus;

var builder = WebApplication.CreateBuilder(args);

// Add CORS policy
builder.Services.AddCors(options =>
{
    options.AddPolicy("AllowAll", policy =>
    {
        policy.AllowAnyOrigin()
              .AllowAnyHeader()
              .AllowAnyMethod();
    });
});

// Add YARP services to the container
builder.Services.AddReverseProxy()
    .LoadFromConfig(builder.Configuration.GetSection("ReverseProxy"));

var app = builder.Build();

app.UseMetricServer();
app.UseHttpMetrics();

app.UseHttpsRedirection();

// Enable CORS
app.UseCors("AllowAll");

// Map YARP routes
app.MapReverseProxy();

app.Run();
