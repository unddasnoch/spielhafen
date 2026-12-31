FROM debian:bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates curl lib32gcc-s1 lib32stdc++6 libatomic1 libpulse0 libpulse-mainloop-glib0 procps xvfb libxi6 libgl1 libxcursor1 libxrandr2 libxinerama1 libx11-6 && rm -rf /var/lib/apt/lists/*
RUN useradd -m -u 1000 game && mkdir /data && chown game:game /data
USER game
WORKDIR /home/game
RUN mkdir steam && curl -fsSL https://steamcdn-a.akamaihd.net/client/installer/steamcmd_linux.tar.gz -o steam.tar.gz && tar xzf steam.tar.gz -C steam && rm steam.tar.gz
COPY --chown=game:game --chmod=755 run.sh run.sh
RUN sed -i 's/\r$//' run.sh
WORKDIR /data
STOPSIGNAL SIGINT
ENTRYPOINT ["/home/game/run.sh"]
