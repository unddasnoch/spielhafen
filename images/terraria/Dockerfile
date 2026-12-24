FROM debian:bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates curl unzip libc6 libgcc-s1 libstdc++6 zlib1g libgdiplus libx11-6 libice6 libsm6 libfontconfig1 libfreetype6 && rm -rf /var/lib/apt/lists/*
RUN useradd -m -u 1000 game && mkdir -p /data && chown game:game /data
USER game
COPY --chown=game:game --chmod=755 run.sh /home/game/run.sh
RUN sed -i 's/\r$//' /home/game/run.sh
WORKDIR /data
ENTRYPOINT ["/home/game/run.sh"]
