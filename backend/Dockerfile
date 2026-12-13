# Stage 1: Build & Publish .NET 8 API
FROM mcr.microsoft.com/dotnet/sdk:8.0 AS build
WORKDIR /src

# Copiem întâi fișierele .csproj pentru cache eficient la restore
COPY src/GymRPG.Domain/GymRPG.Domain.csproj src/GymRPG.Domain/
COPY src/GymRPG.Application/GymRPG.Application.csproj src/GymRPG.Application/
COPY src/GymRPG.Infrastructure/GymRPG.Infrastructure.csproj src/GymRPG.Infrastructure/
COPY src/GymRPG.Api/GymRPG.Api.csproj src/GymRPG.Api/

RUN dotnet restore src/GymRPG.Api/GymRPG.Api.csproj

# Copiem restul codului și publicăm în Release
COPY src/ src/
RUN dotnet publish src/GymRPG.Api/GymRPG.Api.csproj -c Release -o /app/publish --no-restore

# Stage 2: Runtime ușor ASP.NET Core 8
FROM mcr.microsoft.com/dotnet/aspnet:8.0 AS runtime
WORKDIR /app

ENV ASPNETCORE_URLS=http://+:8080
EXPOSE 8080

COPY --from=build --chown=app:app /app/publish .
RUN chown app:app /app
USER app

ENTRYPOINT ["dotnet", "GymRPG.Api.dll"]
