namespace QwkBuild.Api.Features.Enquiries;

/// <summary>Confirms that an enquiry was accepted by the API.</summary>
public sealed record EnquiryResponse(long Id, bool Received);
