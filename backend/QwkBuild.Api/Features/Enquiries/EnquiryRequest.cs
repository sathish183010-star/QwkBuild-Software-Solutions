namespace QwkBuild.Api.Features.Enquiries;

/// <summary>Contains the visitor-provided fields for a new enquiry.</summary>
public sealed record EnquiryRequest(
    string? Name,
    string? Email,
    string? MobileNumber,
    string? Company,
    string? Message);
