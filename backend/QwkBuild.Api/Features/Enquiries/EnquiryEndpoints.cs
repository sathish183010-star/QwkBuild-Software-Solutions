using Microsoft.AspNetCore.Http.HttpResults;
using Oracle.ManagedDataAccess.Client;

namespace QwkBuild.Api.Features.Enquiries;

public static class EnquiryEndpoints
{
    public static IEndpointRouteBuilder MapEnquiryEndpoints(this IEndpointRouteBuilder endpoints)
    {
        endpoints.MapPost("/api/enquiries", async Task<Results<
            JsonHttpResult<EnquiryResponse>,
            ValidationProblem,
            ProblemHttpResult>> (
            EnquiryRequest? request,
            ISubmitEnquiryHandler handler,
            ILogger<SubmitEnquiryHandler> logger,
            CancellationToken cancellationToken) =>
        {
            try
            {
                var result = await handler.HandleAsync(request, cancellationToken);
                return result switch
                {
                    SubmitEnquiryValidationFailure failure =>
                        TypedResults.ValidationProblem(failure.Errors),
                    SubmitEnquirySucceeded submitted =>
                        TypedResults.Json(
                            new EnquiryResponse(submitted.Id, true),
                            statusCode: StatusCodes.Status201Created),
                    _ => throw new InvalidOperationException("Unexpected enquiry submission result.")
                };
            }
            catch (OracleException exception)
            {
                logger.LogError(exception, "Could not store a website enquiry.");
                return TypedResults.Problem(
                    title: "Unable to submit your enquiry",
                    detail: "Please try again later.",
                    statusCode: StatusCodes.Status503ServiceUnavailable);
            }
        })
        .RequireRateLimiting("public-enquiries")
        .WithName("SubmitEnquiry")
        .WithSummary("Submit a public enquiry")
        .WithDescription("Validates and stores a website enquiry.")
        .Produces<EnquiryResponse>(StatusCodes.Status201Created)
        .ProducesValidationProblem(StatusCodes.Status400BadRequest)
        .ProducesProblem(StatusCodes.Status503ServiceUnavailable);

        return endpoints;
    }
}
