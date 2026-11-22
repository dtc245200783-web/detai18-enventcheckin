using EventApi.Services;
using Microsoft.AspNetCore.Http.HttpResults;

namespace EventApi.Endpoints;

public static class EventEndpoints
{
    public static WebApplication MapEventEndpoints(this WebApplication app)
    {
        app.MapGet("/events", async Task<Ok<IReadOnlyList<EventResponse>>> (
            IEventService service,
            CancellationToken cancellationToken) =>
            TypedResults.Ok(await service.GetEventsAsync(cancellationToken)))
            .WithName("GetEvents")
            .WithSummary("List events and remaining capacity.");

        app.MapGet("/events/{id:int}", async Task<Results<Ok<EventResponse>, ProblemHttpResult>> (
            int id,
            IEventService service,
            CancellationToken cancellationToken) =>
        {
            try
            {
                return TypedResults.Ok(await service.GetEventAsync(id, cancellationToken));
            }
            catch (EventApiException exception) when (exception.StatusCode == StatusCodes.Status404NotFound)
            {
                return TypedResults.Problem(
                    exception.Message,
                    statusCode: StatusCodes.Status404NotFound,
                    title: exception.Title);
            }
        })
            .WithName("GetEventById")
            .WithSummary("Get event details and remaining capacity.")
            .ProducesProblem(StatusCodes.Status404NotFound);

        return app;
    }
}
