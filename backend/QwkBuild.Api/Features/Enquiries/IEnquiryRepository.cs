namespace QwkBuild.Api.Features.Enquiries;

internal interface IEnquiryRepository
{
    Task<long> InsertAsync(
        string name,
        string email,
        string mobileNumber,
        string? company,
        string message,
        CancellationToken cancellationToken);
}
