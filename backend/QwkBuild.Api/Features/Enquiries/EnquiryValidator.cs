using System.Net.Mail;
using System.Text.RegularExpressions;

namespace QwkBuild.Api.Features.Enquiries;

internal static class EnquiryValidator
{
    public static Dictionary<string, string[]> Validate(EnquiryRequest? request)
    {
        var errors = new Dictionary<string, string[]>(StringComparer.Ordinal);
        if (request is null)
        {
            errors["request"] = ["A request body is required."];
            return errors;
        }

        if (string.IsNullOrWhiteSpace(request.Name))
        {
            errors["name"] = ["Your name is required."];
        }
        else if (request.Name.Trim().Length > 120)
        {
            errors["name"] = ["Your name must be 120 characters or fewer."];
        }

        if (string.IsNullOrWhiteSpace(request.Email))
        {
            errors["email"] = ["Your email address is required."];
        }
        else if (request.Email.Trim().Length > 254 || !IsValidEmail(request.Email.Trim()))
        {
            errors["email"] = ["Enter a valid email address (maximum 254 characters)."];
        }

        if (string.IsNullOrWhiteSpace(request.MobileNumber))
        {
            errors["mobileNumber"] = ["Your mobile number is required."];
        }
        else if (!IsValidMobileNumber(request.MobileNumber.Trim()))
        {
            errors["mobileNumber"] = ["Enter a valid mobile number with 7 to 15 digits."];
        }

        if (request.Company?.Trim().Length > 160)
        {
            errors["company"] = ["Company must be 160 characters or fewer."];
        }

        if (string.IsNullOrWhiteSpace(request.Message))
        {
            errors["message"] = ["Tell us briefly about your requirement."];
        }
        else if (request.Message.Trim().Length > 5000)
        {
            errors["message"] = ["Your message must be 5000 characters or fewer."];
        }

        return errors;
    }

    private static bool IsValidEmail(string email)
    {
        try
        {
            return string.Equals(new MailAddress(email).Address, email, StringComparison.OrdinalIgnoreCase);
        }
        catch (FormatException)
        {
            return false;
        }
    }

    private static bool IsValidMobileNumber(string mobileNumber)
    {
        return mobileNumber.Length <= 25
            && Regex.IsMatch(mobileNumber, @"^\+?[0-9\s().-]{6,24}$", RegexOptions.CultureInvariant)
            && mobileNumber.Count(char.IsDigit) is >= 7 and <= 15;
    }
}
