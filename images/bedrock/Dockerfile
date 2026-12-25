FROM ubuntu:22.04
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates curl unzip libcurl4 libssl3 libstdc++6 zlib1g libgcc-s1 libc6 && rm -rf /var/lib/apt/lists/*
RUN useradd -m -u 1000 game && mkdir -p /data && chown game:game /data
USER game
COPY --chown=game:game --chmod=755 run.sh /home/game/run.sh
RUN sed -i 's/\r$//' /home/game/run.sh
WORKDIR /data
ENTRYPOINT ["/home/game/run.sh"]
