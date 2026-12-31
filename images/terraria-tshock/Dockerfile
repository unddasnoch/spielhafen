FROM mcr.microsoft.com/dotnet/runtime:9.0-bookworm-slim AS dotnet
FROM debian:bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates curl unzip jq libicu72 libssl3 zlib1g libgcc-s1 libstdc++6 libx11-6 libice6 libsm6 libfontconfig1 libfreetype6 libsqlite3-0 && rm -rf /var/lib/apt/lists/*
RUN useradd -m -u 1000 game && mkdir -p /data && chown game:game /data
COPY --from=dotnet /usr/share/dotnet /opt/dotnet
ENV DOTNET_ROOT=/opt/dotnet
ENV PATH="/opt/dotnet:${PATH}"
ENV DOTNET_CLI_TELEMETRY_OPTOUT=1
ENV DOTNET_NOLOGO=1
USER game
COPY --chown=game:game --chmod=755 run.sh /home/game/run.sh
RUN sed -i 's/\r$//' /home/game/run.sh
WORKDIR /data
ENTRYPOINT ["/home/game/run.sh"]
