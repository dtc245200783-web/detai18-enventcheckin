FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /source
COPY src/EventApi/EventApi.csproj src/EventApi/
RUN dotnet restore src/EventApi/EventApi.csproj
COPY src/EventApi/ src/EventApi/
RUN dotnet publish src/EventApi/EventApi.csproj \
    --configuration Release \
    --no-restore \
    --output /app/publish

FROM mcr.microsoft.com/dotnet/aspnet:10.0
WORKDIR /app
ARG APP_UID=1654
COPY --from=build --chown=1654:1654 /app/publish .
RUN mkdir -p /app/data && chown -R ${APP_UID}:${APP_UID} /app/data
USER ${APP_UID}
ENV ASPNETCORE_URLS=http://+:8080
EXPOSE 8080
ENTRYPOINT ["dotnet", "EventApi.dll"]
