using Microsoft.EntityFrameworkCore;

namespace EventApi;

public sealed class EventItem
{
    public int Id { get; set; }
    public string Name { get; set; } = "";
    public string Location { get; set; } = "";
    public DateTimeOffset StartsAt { get; set; }
    public int Capacity { get; set; }
    public List<Registration> Registrations { get; set; } = [];
}

public sealed class Participant
{
    public int Id { get; set; }
    public string FullName { get; set; } = "";
    public string Email { get; set; } = "";
    public string NormalizedEmail { get; set; } = "";
    public List<Registration> Registrations { get; set; } = [];
}

public sealed class Registration
{
    public int Id { get; set; }
    public int EventItemId { get; set; }
    public EventItem EventItem { get; set; } = null!;
    public int ParticipantId { get; set; }
    public Participant Participant { get; set; } = null!;
    public string RegistrationCode { get; set; } = "";
    public bool IsCheckedIn { get; set; }
    public DateTimeOffset? CheckedInAt { get; set; }
    public bool IsCancelled { get; set; }
}

public sealed class OutboxMessage
{
    public long Id { get; set; }
    public string RoutingKey { get; set; } = "";
    public string Payload { get; set; } = "";
    public DateTimeOffset CreatedAt { get; set; }
    public DateTimeOffset? PublishedAt { get; set; }
}

public sealed class EmailOutboxMessage
{
    public long Id { get; set; }
    public string Recipient { get; set; } = "";
    public string Subject { get; set; } = "";
    public string Body { get; set; } = "";
    public DateTimeOffset CreatedAt { get; set; }
    public DateTimeOffset? SentAt { get; set; }
}

public sealed class AppDb(DbContextOptions<AppDb> options) : DbContext(options)
{
    public DbSet<EventItem> Events => Set<EventItem>();
    public DbSet<Participant> Participants => Set<Participant>();
    public DbSet<Registration> Registrations => Set<Registration>();
    public DbSet<OutboxMessage> OutboxMessages => Set<OutboxMessage>();
    public DbSet<EmailOutboxMessage> EmailOutboxMessages => Set<EmailOutboxMessage>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<Participant>()
            .HasIndex(participant => participant.NormalizedEmail)
            .IsUnique();
        modelBuilder.Entity<Registration>()
            .HasIndex(registration => new { registration.EventItemId, registration.ParticipantId })
            .IsUnique();
        modelBuilder.Entity<Registration>()
            .HasIndex(registration => registration.RegistrationCode)
            .IsUnique();
        modelBuilder.Entity<Registration>()
            .HasOne(registration => registration.EventItem)
            .WithMany(eventItem => eventItem.Registrations)
            .HasForeignKey(registration => registration.EventItemId);
        modelBuilder.Entity<Registration>()
            .HasOne(registration => registration.Participant)
            .WithMany(participant => participant.Registrations)
            .HasForeignKey(registration => registration.ParticipantId);
        modelBuilder.Entity<OutboxMessage>()
            .HasIndex(message => message.PublishedAt);
        modelBuilder.Entity<EmailOutboxMessage>()
            .HasIndex(message => message.SentAt);
    }
}
