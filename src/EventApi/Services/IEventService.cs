namespace EventApi.Services;

public interface IEventService
{
    Task<IReadOnlyList<EventResponse>> GetEventsAsync(CancellationToken cancellationToken);
    Task<EventResponse> GetEventAsync(int id, CancellationToken cancellationToken);
    Task<RegistrationResponse> RegisterAsync(int eventId, RegisterRequest request, CancellationToken cancellationToken);
    Task CancelAsync(int registrationId, CancellationToken cancellationToken);
    Task<RegistrationResponse> CheckInAsync(int registrationId, CheckInRequest request, CancellationToken cancellationToken);
    Task<RegistrationResponse> GetRegistrationAsync(int registrationId, CancellationToken cancellationToken);
    Task<IReadOnlyList<RegistrationResponse>> GetRegistrationsAsync(int eventId, CancellationToken cancellationToken);
}

public interface IRabbitPublisher
{
    Task PublishAsync(string routingKey, ParticipantEvent payload, CancellationToken cancellationToken);
}

public interface IEmailSender
{
    Task SendAsync(string recipient, string subject, string body, CancellationToken cancellationToken);
}
