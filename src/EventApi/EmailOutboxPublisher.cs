using EventApi.Services;
using Microsoft.EntityFrameworkCore;

namespace EventApi;

public sealed class EmailOutboxPublisher(
    IServiceScopeFactory scopeFactory,
    IEmailSender emailSender,
    ILogger<EmailOutboxPublisher> logger) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                using var scope = scopeFactory.CreateScope();
                var db = scope.ServiceProvider.GetRequiredService<AppDb>();
                var messages = await db.EmailOutboxMessages
                    .Where(message => message.SentAt == null)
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
                        await emailSender.SendAsync(
                            message.Recipient,
                            message.Subject,
                            message.Body,
                            stoppingToken);
                        message.SentAt = DateTimeOffset.UtcNow;
                        await db.SaveChangesAsync(stoppingToken);
                        logger.LogInformation(
                            "Sent registration email outbox message {MessageId}.",
                            message.Id);
                    }
                    catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
                    {
                        throw;
                    }
                    catch (Exception exception)
                    {
                        logger.LogError(
                            exception,
                            "Could not send email outbox message {MessageId}; it will be retried.",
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
                logger.LogError(exception, "Email outbox processing failed; retrying in 5 seconds.");
                await Task.Delay(TimeSpan.FromSeconds(5), stoppingToken);
            }
        }
    }
}
