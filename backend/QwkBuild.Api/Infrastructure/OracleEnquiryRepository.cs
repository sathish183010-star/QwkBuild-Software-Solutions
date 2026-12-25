using System.Data;
using System.Globalization;
using Oracle.ManagedDataAccess.Client;
using QwkBuild.Api.Features.Enquiries;

namespace QwkBuild.Api.Infrastructure;

internal sealed class OracleEnquiryRepository(string connectionString) : IEnquiryRepository
{
    public async Task<long> InsertAsync(
        string name,
        string email,
        string mobileNumber,
        string? company,
        string message,
        CancellationToken cancellationToken)
    {
        await using var connection = new OracleConnection(connectionString);
        await connection.OpenAsync(cancellationToken);

        await using var command = connection.CreateCommand();
        command.BindByName = true;
        command.CommandText = """
            INSERT INTO enquiries (
                name, email, mobile_number, company, message, created_at_utc)
            VALUES (
                :name, :email, :mobile_number, :company, :message,
                SYS_EXTRACT_UTC(SYSTIMESTAMP))
            RETURNING id INTO :id
            """;
        command.Parameters.Add("name", OracleDbType.Varchar2, name, ParameterDirection.Input);
        command.Parameters.Add("email", OracleDbType.Varchar2, email, ParameterDirection.Input);
        command.Parameters.Add("mobile_number", OracleDbType.Varchar2, mobileNumber, ParameterDirection.Input);
        command.Parameters.Add(
            "company",
            OracleDbType.Varchar2,
            (object?)company ?? DBNull.Value,
            ParameterDirection.Input);
        command.Parameters.Add("message", OracleDbType.Clob, message, ParameterDirection.Input);
        var idParameter = command.Parameters.Add("id", OracleDbType.Int64, ParameterDirection.Output);

        await command.ExecuteNonQueryAsync(cancellationToken);
        return long.Parse(
            idParameter.Value.ToString() ?? throw new InvalidOperationException("Oracle returned no enquiry ID."),
            CultureInfo.InvariantCulture);
    }
}
