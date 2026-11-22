using EventApi.Services;
using Microsoft.AspNetCore.Http.HttpResults;

namespace EventApi.Endpoints;

public static class RegistrationEndpoints
{
    public static WebApplication MapRegistrationEndpoints(this WebApplication app)
    {
        app.MapPost("/events/{id:int}/registrations", async (
            int id,
            RegisterRequest request,
            IEventService service,
            CancellationToken cancellationToken) =>
        {
            var registration = await service.RegisterAsync(id, request, cancellationToken);
            return TypedResults.Created($"/registrations/{registration.Id}", registration);
        })
            .WithName("RegisterForEvent")
            .WithSummary("Register an attendee and publish ParticipantRegistered.")
            .Produces<RegistrationResponse>(StatusCodes.Status201Created)
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status409Conflict);

        app.MapGet("/registrations/{id:int}", async Task<Results<Ok<RegistrationResponse>, ProblemHttpResult>> (
            int id,
            IEventService service,
            CancellationToken cancellationToken) =>
        {
            try
            {
                return TypedResults.Ok(await service.GetRegistrationAsync(id, cancellationToken));
            }
            catch (EventApiException exception) when (exception.StatusCode == StatusCodes.Status404NotFound)
            {
                return TypedResults.Problem(
                    exception.Message,
                    statusCode: StatusCodes.Status404NotFound,
                    title: exception.Title);
            }
        })
            .WithName("GetRegistrationById")
            .WithSummary("Get the registration resource.")
            .ProducesProblem(StatusCodes.Status404NotFound);

        app.MapDelete("/registrations/{id:int}", async Task<Results<NoContent, ProblemHttpResult>> (
            int id,
            IEventService service,
            CancellationToken cancellationToken) =>
        {
            try
            {
                await service.CancelAsync(id, cancellationToken);
                return TypedResults.NoContent();
            }
            catch (EventApiException exception) when (exception.StatusCode == StatusCodes.Status404NotFound)
            {
                return TypedResults.Problem(
                    exception.Message,
                    statusCode: StatusCodes.Status404NotFound,
                    title: exception.Title);
            }
            catch (EventApiException exception) when (exception.StatusCode == StatusCodes.Status409Conflict)
            {
                return TypedResults.Problem(
                    exception.Message,
                    statusCode: StatusCodes.Status409Conflict,
                    title: exception.Title);
            }
        })
            .WithName("CancelRegistration")
            .WithSummary("Cancel a registration and publish ParticipantCancelled.")
            .Produces(StatusCodes.Status204NoContent)
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status409Conflict);

        app.MapPost("/registrations/{id:int}/checkin", async Task<Results<Ok<RegistrationResponse>, ProblemHttpResult>> (
            int id,
            CheckinRequest request,
            IEventService service,
            CancellationToken cancellationToken) =>
        {
            try
            {
                return TypedResults.Ok(await service.CheckInAsync(id, request, cancellationToken));
            }
            catch (EventApiException exception) when (exception.StatusCode is
                       StatusCodes.Status404NotFound or
                       StatusCodes.Status409Conflict or
                       StatusCodes.Status400BadRequest)
            {
                return TypedResults.Problem(
                    exception.Message,
                    statusCode: exception.StatusCode,
                    title: exception.Title);
            }
        })
            .WithName("CheckInRegistration")
            .WithSummary("Check in using a registration code and publish ParticipantCheckedIn.")
            .Produces<RegistrationResponse>()
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status409Conflict)
            .ProducesProblem(StatusCodes.Status400BadRequest);

        app.MapGet("/events/{id:int}/registrations", async Task<Results<Ok<IReadOnlyList<RegistrationResponse>>, ProblemHttpResult>> (
            int id,
            IEventService service,
            CancellationToken cancellationToken) =>
        {
            try
            {
                return TypedResults.Ok(await service.GetRegistrationsAsync(id, cancellationToken));
            }
            catch (EventApiException exception) when (exception.StatusCode == StatusCodes.Status404NotFound)
            {
                return TypedResults.Problem(
                    exception.Message,
                    statusCode: StatusCodes.Status404NotFound,
                    title: exception.Title);
            }
        })
            .WithName("GetEventRegistrations")
            .WithSummary("List all attendees, including cancelled registrations.")
            .ProducesProblem(StatusCodes.Status404NotFound);

        return app;
    }
}
