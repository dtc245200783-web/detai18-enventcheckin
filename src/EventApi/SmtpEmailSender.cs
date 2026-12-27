using System.Net;
using System.Net.Mail;
using EventApi.Services;

namespace EventApi;

public sealed class SmtpEmailSender(IConfiguration configuration) : IEmailSender
{
    public async Task SendAsync(
        string recipient,
        string subject,
        string body,
        CancellationToken cancellationToken)
    {
        var host = configuration["Email:SmtpHost"];
        if (string.IsNullOrWhiteSpace(host))
        {
            throw new InvalidOperationException("Email:SmtpHost must be configured.");
        }

        var from = configuration["Email:From"];
        if (string.IsNullOrWhiteSpace(from))
        {
            throw new InvalidOperationException("Email:From must be configured.");
        }

        using var message = new MailMessage(new MailAddress(from), new MailAddress(recipient))
        {
            Subject = subject,
            Body = body,
            SubjectEncoding = System.Text.Encoding.UTF8,
            BodyEncoding = System.Text.Encoding.UTF8
        };

        using var client = new SmtpClient(host, configuration.GetValue("Email:SmtpPort", 1025))
        {
            EnableSsl = configuration.GetValue<bool>("Email:EnableSsl"),
            UseDefaultCredentials = false
        };

        var userName = configuration["Email:UserName"];
        var password = configuration["Email:Password"];
        if (!string.IsNullOrEmpty(userName) || !string.IsNullOrEmpty(password))
        {
            if (string.IsNullOrEmpty(userName) || string.IsNullOrEmpty(password))
            {
                throw new InvalidOperationException(
                    "Email:UserName and Email:Password must both be configured for SMTP authentication.");
            }

            client.Credentials = new NetworkCredential(userName, password);
        }

        await client.SendMailAsync(message, cancellationToken);
    }
}
