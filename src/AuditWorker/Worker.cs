using System.Text;
using System.Text.Json;
using Microsoft.Data.Sqlite;
using RabbitMQ.Client;
using RabbitMQ.Client.Events;

namespace AuditWorker;

public sealed class Worker(IConfiguration configuration, ILogger<Worker> logger) : BackgroundService
{
    private const string Exchange = "event.topic";
    private const string Queue = "audit.queue";
    private readonly string _connectionString = CreateConnectionString(configuration["AuditDatabase:Path"]);

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        await InitializeDatabaseAsync(stoppingToken);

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
                    Exchange,
                    ExchangeType.Topic,
                    durable: true,
                    cancellationToken: stoppingToken);
                await channel.QueueDeclareAsync(
                    Queue,
                    durable: true,
                    exclusive: false,
                    autoDelete: false,
                    cancellationToken: stoppingToken);
                await channel.QueueBindAsync(
                    Queue,
                    Exchange,
                    "participant.*",
                    cancellationToken: stoppingToken);

                var consumer = new AsyncEventingBasicConsumer(channel);
                consumer.ReceivedAsync += async (_, delivery) =>
                {
                    try
                    {
                        await SaveAuditLogAsync(
                            delivery.RoutingKey,
                            Encoding.UTF8.GetString(delivery.Body.Span),
                            stoppingToken);
                        logger.LogInformation("Audit saved: {RoutingKey}", delivery.RoutingKey);
                        await channel.BasicAckAsync(delivery.DeliveryTag, false, stoppingToken);
                    }
                    catch (Exception exception) when (exception is not OperationCanceledException)
                    {
                        logger.LogError(exception, "Failed to persist audit message {RoutingKey}.", delivery.RoutingKey);
                        await channel.BasicNackAsync(delivery.DeliveryTag, false, true, stoppingToken);
                    }
                };
                await channel.BasicConsumeAsync(Queue, false, consumer, stoppingToken);
                logger.LogInformation("AuditWorker subscribed on audit.queue to participant.*");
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

    private async Task InitializeDatabaseAsync(CancellationToken cancellationToken)
    {
        await using var connection = new SqliteConnection(_connectionString);
        await connection.OpenAsync(cancellationToken);
        await using var command = connection.CreateCommand();
        command.CommandText = """
            CREATE TABLE IF NOT EXISTS AuditLogs (
                Id INTEGER PRIMARY KEY AUTOINCREMENT,
                OccurredAt TEXT NOT NULL,
                EventType TEXT NOT NULL,
                EventId INTEGER NOT NULL,
                RegistrationId INTEGER NOT NULL,
                ParticipantName TEXT NOT NULL,
                Email TEXT NOT NULL,
                RegistrationCode TEXT NOT NULL,
                Payload TEXT NOT NULL
            );
            """;
        await command.ExecuteNonQueryAsync(cancellationToken);
    }

    private async Task SaveAuditLogAsync(
        string routingKey,
        string payload,
        CancellationToken cancellationToken)
    {
        using var document = JsonDocument.Parse(payload);
        var root = document.RootElement;
        var occurredAt = root.TryGetProperty("occurredAt", out var timestamp)
            && timestamp.TryGetDateTimeOffset(out var parsedTimestamp)
                ? parsedTimestamp
                : DateTimeOffset.UtcNow;

        await using var connection = new SqliteConnection(_connectionString);
        await connection.OpenAsync(cancellationToken);
        await using var command = connection.CreateCommand();
        command.CommandText = """
            INSERT INTO AuditLogs (
                OccurredAt, EventType, EventId, RegistrationId,
                ParticipantName, Email, RegistrationCode, Payload)
            VALUES (
                $occurredAt, $eventType, $eventId, $registrationId,
                $participantName, $email, $registrationCode, $payload);
            """;
        command.Parameters.AddWithValue("$occurredAt", occurredAt.ToString("O"));
        command.Parameters.AddWithValue("$eventType", GetString(root, "eventType") ?? routingKey);
        command.Parameters.AddWithValue("$eventId", GetInt32(root, "eventId"));
        command.Parameters.AddWithValue("$registrationId", GetInt32(root, "registrationId"));
        command.Parameters.AddWithValue("$participantName", GetString(root, "participantName") ?? "");
        command.Parameters.AddWithValue("$email", GetString(root, "email") ?? "");
        command.Parameters.AddWithValue("$registrationCode", GetString(root, "registrationCode") ?? "");
        command.Parameters.AddWithValue("$payload", payload);
        await command.ExecuteNonQueryAsync(cancellationToken);
    }

    private static string CreateConnectionString(string? configuredPath)
    {
        var databasePath = Path.GetFullPath(
            configuredPath ?? Path.Combine(Directory.GetCurrentDirectory(), "data", "audit.db"));
        Directory.CreateDirectory(Path.GetDirectoryName(databasePath)!);
        return new SqliteConnectionStringBuilder
        {
            DataSource = databasePath
        }.ToString();
    }

    private static string? GetString(JsonElement element, string propertyName) =>
        element.TryGetProperty(propertyName, out var property) && property.ValueKind == JsonValueKind.String
            ? property.GetString()
            : null;

    private static int GetInt32(JsonElement element, string propertyName) =>
        element.TryGetProperty(propertyName, out var property) && property.TryGetInt32(out var value)
            ? value
            : 0;
}
