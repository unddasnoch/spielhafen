FROM debian:bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates curl lib32gcc-s1 lib32stdc++6 && rm -rf /var/lib/apt/lists/*
RUN useradd -m -u 1000 game
USER game
WORKDIR /home/game
RUN mkdir steam && curl -fsSL https://steamcdn-a.akamaihd.net/client/installer/steamcmd_linux.tar.gz -o steam.tar.gz && tar xzf steam.tar.gz -C steam && rm steam.tar.gz
WORKDIR /home/game/steam
ENTRYPOINT ["/home/game/steam/steamcmd.sh"]
