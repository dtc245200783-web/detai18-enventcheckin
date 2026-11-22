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
            HostName = configuration["RabbitMQ:HostName"] ?? "localhost",
            Port = configuration.GetValue("RabbitMQ:Port", 5672),
            UserName = configuration["RabbitMQ:UserName"] ?? "guest",
            Password = configuration["RabbitMQ:Password"] ?? "guest"
        };
        await using var connection = await factory.CreateConnectionAsync(cancellationToken);
        await using var channel = await connection.CreateChannelAsync(cancellationToken: cancellationToken);
        await channel.ExchangeDeclareAsync(
            "event.topic",
            ExchangeType.Topic,
            durable: true,
            cancellationToken: cancellationToken);
        var body = Encoding.UTF8.GetBytes(JsonSerializer.Serialize(payload, JsonSerializerOptions.Web));
        await channel.BasicPublishAsync("event.topic", routingKey, body, cancellationToken);
    }
}
