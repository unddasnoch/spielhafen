FROM debian:bookworm-slim
RUN dpkg --add-architecture i386 && apt-get update && apt-get install -y --no-install-recommends ca-certificates curl xz-utils libc6:i386 libstdc++6:i386 zlib1g:i386 libgcc-s1:i386 && rm -rf /var/lib/apt/lists/*
RUN curl -fsSL --proto '=https' --tlsv1.2 --max-time 120 https://linuxgsm.download/libraries/libstdc++5-i386-3.3.6-34.tar.xz -o /tmp/libstdc5.tar.xz && echo "288a4cc9d6b7647f28c702028437e0f3  /tmp/libstdc5.tar.xz" | md5sum -c - && mkdir -p /opt/cod/lib && tar -xJf /tmp/libstdc5.tar.xz -C /opt/cod/lib && rm /tmp/libstdc5.tar.xz
RUN useradd -m -u 1000 game && mkdir -p /data && chown game:game /data
USER game
WORKDIR /data
COPY --chown=game:game --chmod=755 run.sh /home/game/run.sh
RUN sed -i 's/\r$//' /home/game/run.sh
ENTRYPOINT ["/home/game/run.sh"]
