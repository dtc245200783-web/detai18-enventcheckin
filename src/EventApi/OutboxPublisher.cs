using System.Text.Json;
using EventApi.Services;
using Microsoft.EntityFrameworkCore;

namespace EventApi;

public sealed class OutboxPublisher(
    IServiceScopeFactory scopeFactory,
    IRabbitPublisher publisher,
    ILogger<OutboxPublisher> logger) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                using var scope = scopeFactory.CreateScope();
                var db = scope.ServiceProvider.GetRequiredService<AppDb>();
                var messages = await db.OutboxMessages
                    .Where(message => message.PublishedAt == null)
                    .OrderBy(message => message.Id)
                    .Take(20)
                    .ToListAsync(stoppingToken);

                if (messages.Count == 0)
                {
                    await Task.Delay(TimeSpan.FromSeconds(1), stoppingToken);
                    continue;
                }

                var retry = false;
                foreach (var message in messages)
                {
                    try
                    {
                        var payload = JsonSerializer.Deserialize<ParticipantEvent>(
                            message.Payload,
                            JsonSerializerOptions.Web)
                            ?? throw new InvalidOperationException(
                                $"Outbox message {message.Id} has an empty payload.");

                        await publisher.PublishAsync(message.RoutingKey, payload, stoppingToken);
                        message.PublishedAt = DateTimeOffset.UtcNow;
                        await db.SaveChangesAsync(stoppingToken);
                        logger.LogInformation(
                            "Published outbox message {MessageId} with routing key {RoutingKey}.",
                            message.Id,
                            message.RoutingKey);
                    }
                    catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
                    {
                        throw;
                    }
                    catch (Exception exception)
                    {
                        logger.LogError(
                            exception,
                            "Could not publish outbox message {MessageId}; it will be retried.",
                            message.Id);
                        retry = true;
                        break;
                    }
                }

                if (retry)
                {
                    await Task.Delay(TimeSpan.FromSeconds(5), stoppingToken);
                }
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                break;
            }
            catch (Exception exception)
            {
                logger.LogError(exception, "Outbox processing failed; retrying in 5 seconds.");
                await Task.Delay(TimeSpan.FromSeconds(5), stoppingToken);
            }
        }
    }
}
