FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /source
COPY src/DashboardService/DashboardService.csproj src/DashboardService/
RUN dotnet restore src/DashboardService/DashboardService.csproj
COPY src/DashboardService/ src/DashboardService/
RUN dotnet publish src/DashboardService/DashboardService.csproj \
    --configuration Release \
    --no-restore \
    --output /app/publish

FROM mcr.microsoft.com/dotnet/aspnet:10.0
WORKDIR /app
ARG APP_UID=1654
COPY --from=build --chown=1654:1654 /app/publish .
USER ${APP_UID}
ENV ASPNETCORE_URLS=http://+:8080
EXPOSE 8080
ENTRYPOINT ["dotnet", "DashboardService.dll"]
