using System.Text;
using System.Text.Json;
using EventApi.Services;
using RabbitMQ.Client;

namespace EventApi;

public sealed class RabbitPublisher(IConfiguration configuration) : IRabbitPublisher
{
    private const string Exchange = "event.topic";

    public async Task PublishAsync(string routingKey, ParticipantEvent payload, CancellationToken cancellationToken)
    {
        var factory = new ConnectionFactory
        {
            HostName = configuration["RabbitMQ:HostName"]!,
            Port = configuration.GetValue<int>("RabbitMQ:Port"),
            UserName = configuration["RabbitMQ:UserName"]!,
            Password = configuration["RabbitMQ:Password"]!
        };
        await using var connection = await factory.CreateConnectionAsync(cancellationToken);
        await using var channel = await connection.CreateChannelAsync(
            new CreateChannelOptions(
                publisherConfirmationsEnabled: true,
                publisherConfirmationTrackingEnabled: true),
            cancellationToken);
        await channel.ExchangeDeclareAsync(
            "event.topic",
            ExchangeType.Topic,
            durable: true,
            cancellationToken: cancellationToken);
        foreach (var queue in new[] { "dashboard.queue", "audit.queue" })
        {
            await channel.QueueDeclareAsync(
                queue,
                durable: true,
                exclusive: false,
                autoDelete: false,
                cancellationToken: cancellationToken);
            await channel.QueueBindAsync(
                queue,
                "event.topic",
                "participant.*",
                cancellationToken: cancellationToken);
        }

        var body = Encoding.UTF8.GetBytes(JsonSerializer.Serialize(payload, JsonSerializerOptions.Web));
        var properties = new BasicProperties { DeliveryMode = DeliveryModes.Persistent };
        await channel.BasicPublishAsync(
            "event.topic",
            routingKey,
            mandatory: true,
            basicProperties: properties,
            body,
            cancellationToken);
    }
}
