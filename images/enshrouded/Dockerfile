FROM debian:bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends wine64 xvfb xauth ca-certificates curl lib32gcc-s1 lib32stdc++6 procps fonts-liberation && rm -rf /var/lib/apt/lists/*
RUN useradd -m -u 1000 game && mkdir /data && chown game:game /data
USER game
WORKDIR /home/game
RUN mkdir steam && curl -fsSL https://steamcdn-a.akamaihd.net/client/installer/steamcmd_linux.tar.gz -o steam.tar.gz && tar xzf steam.tar.gz -C steam && rm steam.tar.gz
ENV WINEDEBUG=-all WINEDLLOVERRIDES=mscoree,mshtml=d WINEPREFIX=/home/game/prefix
WORKDIR /data
COPY --chown=game:game --chmod=755 run.sh /home/game/run.sh
RUN sed -i 's/\r$//' /home/game/run.sh
ENTRYPOINT ["/home/game/run.sh"]
