using System.ComponentModel.DataAnnotations;

namespace EventApi;

/// <summary>Information required to register for an event.</summary>
public sealed record RegisterRequest
{
    [Required, StringLength(200, MinimumLength = 1)]
    public required string ParticipantName { get; init; }

    [Required, EmailAddress, StringLength(320)]
    public required string Email { get; init; }
}

/// <summary>Registration code used to check in an attendee.</summary>
public sealed record CheckinRequest
{
    [Required, StringLength(32, MinimumLength = 1)]
    public required string RegistrationCode { get; init; }
}

/// <summary>Event details and current registration capacity.</summary>
public sealed record EventResponse(
    int Id,
    string Name,
    string Location,
    DateTimeOffset StartsAt,
    int Capacity,
    int Registered,
    int Remaining);

/// <summary>Attendee and check-in details for a registration.</summary>
public sealed record RegistrationResponse(
    int Id,
    string ParticipantName,
    string Email,
    string RegistrationCode,
    string Status,
    bool IsCheckedIn,
    DateTimeOffset? CheckedInAt);

/// <summary>Published event data shared by dashboard and audit subscribers.</summary>
public sealed record ParticipantEvent(
    string EventType,
    int EventId,
    int RegistrationId,
    string ParticipantName,
    string Email,
    string RegistrationCode,
    DateTimeOffset OccurredAt);
