FROM debian:bookworm-slim AS base
RUN useradd -m -u 1000 game && mkdir /data /input && chown game:game /data /input
COPY --chmod=755 run.sh /home/game/run.sh
RUN sed -i 's/\r$//' /home/game/run.sh
WORKDIR /data
ENTRYPOINT ["/home/game/run.sh"]

FROM base AS java
COPY --from=eclipse-temurin:25-jre-jammy /opt/java/openjdk /opt/java/openjdk
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates libstdc++6 libfontconfig1 && rm -rf /var/lib/apt/lists/*
USER game

FROM base AS steam
RUN apt-get update && apt-get install -y --no-install-recommends curl ca-certificates lib32gcc-s1 lib32stdc++6 libatomic1 libcurl4 libpulse0 libgl1 libx11-6 procps && rm -rf /var/lib/apt/lists/*
USER game
RUN mkdir /home/game/steam && curl -fsSL https://steamcdn-a.akamaihd.net/client/installer/steamcmd_linux.tar.gz -o /tmp/steam.tar.gz && tar xzf /tmp/steam.tar.gz -C /home/game/steam && rm /tmp/steam.tar.gz

FROM steam AS linux
USER game

FROM steam AS wine
USER root
RUN apt-get update && apt-get install -y --no-install-recommends wine64 wine xvfb xauth fonts-liberation python3 && rm -rf /var/lib/apt/lists/*
ENV WINEDEBUG=-all
USER game
