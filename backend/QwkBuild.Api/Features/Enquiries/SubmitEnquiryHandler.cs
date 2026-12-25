namespace QwkBuild.Api.Features.Enquiries;

internal interface ISubmitEnquiryHandler
{
    Task<SubmitEnquiryResult> HandleAsync(
        EnquiryRequest? request,
        CancellationToken cancellationToken);
}

internal abstract record SubmitEnquiryResult;

internal sealed record SubmitEnquiryValidationFailure(
    Dictionary<string, string[]> Errors) : SubmitEnquiryResult;

internal sealed record SubmitEnquirySucceeded(long Id) : SubmitEnquiryResult;

internal sealed class SubmitEnquiryHandler(IEnquiryRepository repository) : ISubmitEnquiryHandler
{
    public async Task<SubmitEnquiryResult> HandleAsync(
        EnquiryRequest? request,
        CancellationToken cancellationToken)
    {
        var errors = EnquiryValidator.Validate(request);
        if (errors.Count > 0)
        {
            return new SubmitEnquiryValidationFailure(errors);
        }

        var name = request!.Name!.Trim();
        var email = request.Email!.Trim();
        var mobileNumber = request.MobileNumber!.Trim();
        var company = string.IsNullOrWhiteSpace(request.Company)
            ? null
            : request.Company.Trim();
        var message = request.Message!.Trim();

        var id = await repository.InsertAsync(
            name,
            email,
            mobileNumber,
            company,
            message,
            cancellationToken);

        return new SubmitEnquirySucceeded(id);
    }
}
