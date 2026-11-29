using System.Text;
using System.Text.Json;
using RabbitMQ.Client;
using RabbitMQ.Client.Events;
using Microsoft.AspNetCore.SignalR;

namespace DashboardService;

public sealed class RabbitConsumer(
    DashboardState state,
    IHubContext<DashboardHub> hub,
    IConfiguration configuration,
    ILogger<RabbitConsumer> logger) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                var factory = new ConnectionFactory
                {
                    HostName = configuration["RabbitMQ:HostName"]!,
                    Port = configuration.GetValue<int>("RabbitMQ:Port"),
                    UserName = configuration["RabbitMQ:UserName"]!,
                    Password = configuration["RabbitMQ:Password"]!,
                    AutomaticRecoveryEnabled = false
                };
                await using var connection = await factory.CreateConnectionAsync(stoppingToken);
                var connectionClosed = new TaskCompletionSource(
                    TaskCreationOptions.RunContinuationsAsynchronously);
                connection.ConnectionShutdownAsync += (_, args) =>
                {
                    logger.LogWarning("RabbitMQ connection closed: {Reason}", args.ReplyText);
                    connectionClosed.TrySetResult();
                    return Task.CompletedTask;
                };
                await using var channel = await connection.CreateChannelAsync(cancellationToken: stoppingToken);
                await channel.ExchangeDeclareAsync(
                    "event.topic",
                    ExchangeType.Topic,
                    durable: true,
                    cancellationToken: stoppingToken);
                await channel.QueueDeclareAsync(
                    "dashboard.queue",
                    durable: true,
                    exclusive: false,
                    autoDelete: false,
                    cancellationToken: stoppingToken);
                await channel.QueueBindAsync(
                    "dashboard.queue",
                    "event.topic",
                    "participant.*",
                    cancellationToken: stoppingToken);

                var consumer = new AsyncEventingBasicConsumer(channel);
                consumer.ReceivedAsync += async (_, delivery) =>
                {
                    try
                    {
                        using var document = JsonDocument.Parse(Encoding.UTF8.GetString(delivery.Body.Span));
                        var data = document.RootElement.Clone();
                        var stats = state.Apply(delivery.RoutingKey, data);
                        await hub.Clients.All.SendAsync(
                            "EventUpdated",
                            new { type = delivery.RoutingKey, data, stats },
                            stoppingToken);
                        await channel.BasicAckAsync(delivery.DeliveryTag, false, stoppingToken);
                    }
                    catch (Exception exception) when (exception is not OperationCanceledException)
                    {
                        logger.LogError(exception, "Failed to process dashboard message {RoutingKey}.", delivery.RoutingKey);
                        await channel.BasicNackAsync(delivery.DeliveryTag, false, true, stoppingToken);
                    }
                };
                await channel.BasicConsumeAsync("dashboard.queue", false, consumer, stoppingToken);
                logger.LogInformation("Dashboard subscribed on dashboard.queue to participant.*");
                await Task.WhenAny(connectionClosed.Task, Task.Delay(Timeout.Infinite, stoppingToken));
                if (!stoppingToken.IsCancellationRequested)
                {
                    throw new IOException("RabbitMQ connection closed.");
                }
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                break;
            }
            catch (Exception exception)
            {
                logger.LogError(exception, "RabbitMQ connection failed; retrying in 5 seconds.");
                await Task.Delay(TimeSpan.FromSeconds(5), stoppingToken);
            }
        }
    }
}
