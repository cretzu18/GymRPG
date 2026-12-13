using System.Net;
using System.Text.Json;
using GymRPG.Domain.Exceptions;

namespace GymRPG.Api.Middleware;

public class GlobalExceptionMiddleware
{
    private readonly RequestDelegate _next;
    private readonly ILogger<GlobalExceptionMiddleware> _logger;

    public GlobalExceptionMiddleware(RequestDelegate next, ILogger<GlobalExceptionMiddleware> logger)
    {
        _next = next;
        _logger = logger;
    }

    public async Task InvokeAsync(HttpContext context)
    {
        try
        {
            await _next(context);
        }
        catch (OperationCanceledException) when (context.RequestAborted.IsCancellationRequested)
        {
            _logger.LogDebug("Request aborted by client on {Method} {Path}", context.Request.Method, context.Request.Path);
            if (!context.Response.HasStarted)
            {
                context.Response.StatusCode = 499;
            }
        }
        catch (Exception ex)
        {
            await HandleExceptionAsync(context, ex);
        }
    }

    private async Task HandleExceptionAsync(HttpContext context, Exception exception)
    {
        var (statusCode, title, detail, errors) = exception switch
        {
            ValidationException ve => (HttpStatusCode.BadRequest, "Eroare de validare", ve.Message, ve.Errors),
            NotFoundException nfe => (HttpStatusCode.NotFound, "Resursa nu a fost găsită", nfe.Message, null),
            ForbiddenAccessException fae => (HttpStatusCode.Forbidden, "Acces interzis", fae.Message, null),
            ConflictException ce => (HttpStatusCode.Conflict, "Conflict de date", ce.Message, null),
            UnauthorizedAccessException uae => (HttpStatusCode.Unauthorized, "Neautorizat", uae.Message, null),
            _ => (HttpStatusCode.InternalServerError, "Eroare internă de server", "A apărut o eroare neașteptată. Vă rugăm să încercați din nou.", null)
        };

        if (statusCode == HttpStatusCode.InternalServerError)
            _logger.LogError(exception, "Unhandled exception on {Method} {Path}", context.Request.Method, context.Request.Path);
        else
            _logger.LogWarning("Handled domain exception ({StatusCode}) on {Path}: {Message}", (int)statusCode, context.Request.Path, exception.Message);

        if (context.Response.HasStarted)
        {
            _logger.LogWarning("Response already started for {Method} {Path}; skipping error payload.", context.Request.Method, context.Request.Path);
            return;
        }

        context.Response.ContentType = "application/problem+json";
        context.Response.StatusCode = (int)statusCode;

        var payload = new
        {
            status = (int)statusCode,
            title,
            detail,
            errors,
            traceId = context.TraceIdentifier
        };

        var json = JsonSerializer.Serialize(payload, new JsonSerializerOptions
        {
            PropertyNamingPolicy = JsonNamingPolicy.CamelCase
        });

        await context.Response.WriteAsync(json);
    }
}
