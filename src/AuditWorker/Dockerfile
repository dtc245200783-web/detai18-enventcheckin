FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /source
COPY src/AuditWorker/AuditWorker.csproj src/AuditWorker/
RUN dotnet restore src/AuditWorker/AuditWorker.csproj
COPY src/AuditWorker/ src/AuditWorker/
RUN dotnet publish src/AuditWorker/AuditWorker.csproj \
    --configuration Release \
    --no-restore \
    --output /app/publish

FROM mcr.microsoft.com/dotnet/runtime:10.0
WORKDIR /app
ARG APP_UID=1654
COPY --from=build --chown=1654:1654 /app/publish .
RUN mkdir -p /app/data && chown -R ${APP_UID}:${APP_UID} /app/data
USER ${APP_UID}
ENTRYPOINT ["dotnet", "AuditWorker.dll"]
