using System.Text.Json;
using Microsoft.AspNetCore.SignalR;

namespace DashboardService;

public sealed class DashboardHub : Hub
{
}

public sealed record DashboardEvent(string Type, DateTimeOffset OccurredAt, JsonElement Data);

public sealed record DashboardSnapshot(int Registered, int Cancelled, int CheckedIn, IReadOnlyList<DashboardEvent> RecentEvents);

public sealed class DashboardState
{
    private const int RecentEventLimit = 12;
    private readonly object _gate = new();
    private readonly Queue<DashboardEvent> _recentEvents = new();
    private int _registered;
    private int _cancelled;
    private int _checkedIn;

    public DashboardSnapshot Apply(string routingKey, JsonElement data)
    {
        var occurredAt = data.TryGetProperty("occurredAt", out var timestamp)
            && timestamp.TryGetDateTimeOffset(out var value)
                ? value
                : DateTimeOffset.UtcNow;

        lock (_gate)
        {
            switch (routingKey)
            {
                case "participant.registered":
                    _registered++;
                    break;
                case "participant.cancelled":
                    _cancelled++;
                    break;
                case "participant.checkedin":
                    _checkedIn++;
                    break;
            }

            _recentEvents.Enqueue(new DashboardEvent(routingKey, occurredAt, data.Clone()));
            while (_recentEvents.Count > RecentEventLimit)
            {
                _recentEvents.Dequeue();
            }

            return SnapshotUnsafe();
        }
    }

    public DashboardSnapshot Snapshot()
    {
        lock (_gate)
        {
            return SnapshotUnsafe();
        }
    }

    private DashboardSnapshot SnapshotUnsafe() =>
        new(_registered, _cancelled, _checkedIn, _recentEvents.Reverse().ToArray());
}
