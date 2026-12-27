using System.Data;
using System.Text.Json;
using EventApi;
using Microsoft.EntityFrameworkCore;

namespace EventApi.Services;

public sealed class EventService(AppDb db) : IEventService
{
    private static readonly SemaphoreSlim RegistrationLock = new(1, 1);

    public async Task<IReadOnlyList<EventResponse>> GetEventsAsync(CancellationToken cancellationToken)
    {
        return await db.Events.AsNoTracking()
            .Select(eventItem => new EventResponse(
                eventItem.Id,
                eventItem.Name,
                eventItem.Location,
                eventItem.StartsAt,
                eventItem.Capacity,
                eventItem.Registrations.Count(registration => !registration.IsCancelled),
                eventItem.Capacity - eventItem.Registrations.Count(registration => !registration.IsCancelled)))
            .ToListAsync(cancellationToken);
    }

    public async Task<EventResponse> GetEventAsync(int id, CancellationToken cancellationToken)
    {
        var eventItem = await db.Events.AsNoTracking()
            .Where(item => item.Id == id)
            .Select(item => new EventResponse(
                item.Id,
                item.Name,
                item.Location,
                item.StartsAt,
                item.Capacity,
                item.Registrations.Count(registration => !registration.IsCancelled),
                item.Capacity - item.Registrations.Count(registration => !registration.IsCancelled)))
            .SingleOrDefaultAsync(cancellationToken);

        return eventItem ?? throw NotFound("Không tìm thấy sự kiện.");
    }

    public async Task<RegistrationResponse> RegisterAsync(
        int eventId,
        RegisterRequest request,
        CancellationToken cancellationToken)
    {
        await RegistrationLock.WaitAsync(cancellationToken);
        RegistrationResponse response;
        try
        {
            await using var transaction = await db.Database.BeginTransactionAsync(
                IsolationLevel.Serializable, cancellationToken);
            var eventItem = await db.Events
                .Include(item => item.Registrations)
                .SingleOrDefaultAsync(item => item.Id == eventId, cancellationToken)
                ?? throw NotFound("Không tìm thấy sự kiện.");

            var email = request.Email.Trim();
            var normalizedEmail = email.ToUpperInvariant();
            var participant = await db.Participants
                .SingleOrDefaultAsync(item => item.NormalizedEmail == normalizedEmail, cancellationToken);
            if (participant is null)
            {
                participant = new Participant
                {
                    FullName = request.ParticipantName.Trim(),
                    Email = email,
                    NormalizedEmail = normalizedEmail
                };
                db.Participants.Add(participant);
                await db.SaveChangesAsync(cancellationToken);
            }

            var registration = eventItem.Registrations
                .SingleOrDefault(item => item.ParticipantId == participant.Id);
            if (registration is { IsCancelled: false })
            {
                throw Conflict("Email đã đăng ký sự kiện này.");
            }

            if (eventItem.Registrations.Count(item => !item.IsCancelled) >= eventItem.Capacity)
            {
                throw Conflict("Sự kiện đã hết chỗ.");
            }

            participant.FullName = request.ParticipantName.Trim();
            participant.Email = email;
            if (registration is null)
            {
                registration = new Registration
                {
                    EventItem = eventItem,
                    Participant = participant
                };
                db.Registrations.Add(registration);
            }

            registration.RegistrationCode = CreateRegistrationCode();
            registration.IsCancelled = false;
            registration.IsCheckedIn = false;
            registration.CheckedInAt = null;
            await db.SaveChangesAsync(cancellationToken);
            response = ToResponse(registration);
            var publishedEvent = CreateEvent("ParticipantRegistered", eventItem.Id, registration, participant);
            AddOutboxMessage("participant.registered", publishedEvent);
            db.EmailOutboxMessages.Add(new EmailOutboxMessage
            {
                Recipient = participant.Email,
                Subject = $"Mã đăng ký: {eventItem.Name}",
                Body = $"Xin chào {participant.FullName},\n\n" +
                       $"Bạn đã đăng ký tham dự sự kiện \"{eventItem.Name}\".\n" +
                       $"Mã đăng ký dùng để check-in: {registration.RegistrationCode}\n\n" +
                       "Vui lòng giữ lại mã này để check-in tại sự kiện."
            });
            await db.SaveChangesAsync(cancellationToken);
            await transaction.CommitAsync(cancellationToken);
        }
        finally
        {
            RegistrationLock.Release();
        }

        return response;
    }

    public async Task CancelAsync(int registrationId, CancellationToken cancellationToken)
    {
        await RegistrationLock.WaitAsync(cancellationToken);
        try
        {
            var registration = await db.Registrations
                .Include(item => item.Participant)
                .SingleOrDefaultAsync(item => item.Id == registrationId, cancellationToken)
                ?? throw NotFound("Không tìm thấy lượt đăng ký.");

            if (registration.IsCheckedIn)
            {
                throw Conflict("Không thể hủy đăng ký sau khi check-in.");
            }

            if (!registration.IsCancelled)
            {
                registration.IsCancelled = true;
                var publishedEvent = CreateEvent(
                    "ParticipantCancelled",
                    registration.EventItemId,
                    registration,
                    registration.Participant);
                AddOutboxMessage("participant.cancelled", publishedEvent);
                await db.SaveChangesAsync(cancellationToken);
            }
        }
        finally
        {
            RegistrationLock.Release();
        }

    }

    public async Task<RegistrationResponse> CheckInAsync(
        int registrationId,
        CheckInRequest request,
        CancellationToken cancellationToken)
    {
        await RegistrationLock.WaitAsync(cancellationToken);
        RegistrationResponse response;
        try
        {
            var registration = await db.Registrations
                .Include(item => item.Participant)
                .SingleOrDefaultAsync(item => item.Id == registrationId, cancellationToken)
                ?? throw NotFound("Không tìm thấy lượt đăng ký.");

            if (registration.IsCancelled)
            {
                throw Conflict("Đăng ký đã bị hủy.");
            }

            if (registration.IsCheckedIn)
            {
                throw Conflict("Mã đăng ký đã check-in trước đó.");
            }

            if (!string.Equals(
                    request.RegistrationCode.Trim(),
                    registration.RegistrationCode,
                    StringComparison.OrdinalIgnoreCase))
            {
                throw new EventApiException(
                    StatusCodes.Status400BadRequest,
                    "Bad Request",
                    "Mã đăng ký không chính xác.");
            }

            registration.IsCheckedIn = true;
            registration.CheckedInAt = DateTimeOffset.UtcNow;
            var publishedEvent = CreateEvent(
                "ParticipantCheckedIn",
                registration.EventItemId,
                registration,
                registration.Participant);
            AddOutboxMessage("participant.checkedin", publishedEvent);
            await db.SaveChangesAsync(cancellationToken);
            response = ToResponse(registration);
        }
        finally
        {
            RegistrationLock.Release();
        }

        return response;
    }

    public async Task<RegistrationResponse> GetRegistrationAsync(
        int registrationId,
        CancellationToken cancellationToken)
    {
        var registration = await db.Registrations.AsNoTracking()
            .Where(item => item.Id == registrationId)
            .Select(item => new RegistrationResponse(
                item.Id,
                item.Participant.FullName,
                item.Participant.Email,
                item.RegistrationCode,
                item.IsCancelled ? "Cancelled" : "Registered",
                item.IsCheckedIn,
                item.CheckedInAt))
            .SingleOrDefaultAsync(cancellationToken);

        return registration ?? throw NotFound("Không tìm thấy lượt đăng ký.");
    }

    public async Task<IReadOnlyList<RegistrationResponse>> GetRegistrationsAsync(
        int eventId,
        CancellationToken cancellationToken)
    {
        if (!await db.Events.AnyAsync(item => item.Id == eventId, cancellationToken))
        {
            throw NotFound("Không tìm thấy sự kiện.");
        }

        return await db.Registrations.AsNoTracking()
            .Where(registration => registration.EventItemId == eventId)
            .OrderBy(registration => registration.Id)
            .Select(registration => new RegistrationResponse(
                registration.Id,
                registration.Participant.FullName,
                registration.Participant.Email,
                registration.RegistrationCode,
                registration.IsCancelled ? "Cancelled" : "Registered",
                registration.IsCheckedIn,
                registration.CheckedInAt))
            .ToListAsync(cancellationToken);
    }

    private static RegistrationResponse ToResponse(Registration registration) =>
        new(
            registration.Id,
            registration.Participant.FullName,
            registration.Participant.Email,
            registration.RegistrationCode,
            registration.IsCancelled ? "Cancelled" : "Registered",
            registration.IsCheckedIn,
            registration.CheckedInAt);

    private static ParticipantEvent CreateEvent(
        string eventType,
        int eventId,
        Registration registration,
        Participant participant) =>
        new(
            eventType,
            eventId,
            registration.Id,
            participant.FullName,
            participant.Email,
            registration.RegistrationCode,
            DateTimeOffset.UtcNow);

    private void AddOutboxMessage(string routingKey, ParticipantEvent payload) =>
        db.OutboxMessages.Add(new OutboxMessage
        {
            RoutingKey = routingKey,
            Payload = JsonSerializer.Serialize(payload, JsonSerializerOptions.Web),
            CreatedAt = DateTimeOffset.UtcNow
        });

    private static string CreateRegistrationCode() =>
        $"EV{Guid.NewGuid():N}"[..18].ToUpperInvariant();

    private static EventApiException NotFound(string message) =>
        new(StatusCodes.Status404NotFound, "Not Found", message);

    private static EventApiException Conflict(string message) =>
        new(StatusCodes.Status409Conflict, "Conflict", message);
}
