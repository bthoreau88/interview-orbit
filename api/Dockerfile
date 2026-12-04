# API container for Render (BTHOR-16). Build context: the api/ folder.
FROM mcr.microsoft.com/dotnet/sdk:9.0 AS build
WORKDIR /src
COPY global.json ./
COPY InterviewOrbit.Api/InterviewOrbit.Api.csproj InterviewOrbit.Api/
RUN dotnet restore InterviewOrbit.Api/InterviewOrbit.Api.csproj
COPY InterviewOrbit.Api/ InterviewOrbit.Api/
RUN dotnet publish InterviewOrbit.Api/InterviewOrbit.Api.csproj -c Release -o /app --no-restore

FROM mcr.microsoft.com/dotnet/aspnet:9.0
WORKDIR /app
COPY --from=build /app .
# Render passes the port in $PORT; 8080 when run elsewhere. The Deepgram key arrives as the
# Deepgram__ApiKey environment variable (a Render secret), never baked into the image.
ENV ASPNETCORE_ENVIRONMENT=Production
EXPOSE 8080
CMD ["sh", "-c", "dotnet InterviewOrbit.Api.dll --urls http://0.0.0.0:${PORT:-8080}"]
