namespace GymRPG.Domain.Exceptions;

public abstract class DomainException : Exception
{
    protected DomainException(string message) : base(message) { }
}

public sealed class ValidationException : DomainException
{
    public IDictionary<string, string[]> Errors { get; }

    public ValidationException(string message, IDictionary<string, string[]>? errors = null)
        : base(message)
    {
        Errors = errors ?? new Dictionary<string, string[]>();
    }
}

public sealed class NotFoundException : DomainException
{
    public NotFoundException(string entityName, object key)
        : base($"{entityName} cu identificatorul '{key}' nu a fost găsit.") { }

    public NotFoundException(string message) : base(message) { }
}

public sealed class ForbiddenAccessException : DomainException
{
    public ForbiddenAccessException(string message = "Nu aveți permisiunea de a accesa această resursă.")
        : base(message) { }
}

public sealed class ConflictException : DomainException
{
    public ConflictException(string message) : base(message) { }
}
