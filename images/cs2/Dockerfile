FROM debian:bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates curl lib32gcc-s1 lib32stdc++6 libatomic1 libcurl4 libtcmalloc-minimal4 libsdl2-2.0-0 procps && rm -rf /var/lib/apt/lists/*
RUN useradd -m -u 1000 game && mkdir /data && chown game:game /data
USER game
WORKDIR /home/game
RUN mkdir steam && curl -fsSL https://steamcdn-a.akamaihd.net/client/installer/steamcmd_linux.tar.gz -o steam.tar.gz && tar xzf steam.tar.gz -C steam && rm steam.tar.gz
COPY --chown=game:game --chmod=755 run.sh run.sh
RUN sed -i 's/\r$//' run.sh
WORKDIR /data
ENTRYPOINT ["/home/game/run.sh"]
