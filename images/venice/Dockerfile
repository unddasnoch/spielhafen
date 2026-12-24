FROM debian:bookworm-slim
RUN dpkg --add-architecture i386 && apt-get update && apt-get install -y --no-install-recommends ca-certificates curl unzip xvfb xauth wine wine32 wine64 libwine procps && rm -rf /var/lib/apt/lists/*
RUN useradd -m -u 1000 game && mkdir -p /data /vu/client /vu/vendor && chown -R game:game /data /vu
USER game
COPY --chown=game:game vu.zip /tmp/vu.zip
RUN cd /vu/client && unzip -q /tmp/vu.zip && rm /tmp/vu.zip && test -s vu.com && test -s vu.exe
RUN curl -fsSL --proto '=https' --max-time 300 --max-filesize 20971520 -o /vu/vendor/vcredist_x86.exe https://download.microsoft.com/download/5/D/8/5D8C65CB-C849-4025-8E95-C3966CAFD8AE/vcredist_x86.exe && test -s /vu/vendor/vcredist_x86.exe
COPY --chown=game:game --chmod=755 run.sh /home/game/run.sh
RUN sed -i 's/\r$//' /home/game/run.sh
WORKDIR /data
ENV WINEPREFIX=/data/.wine WINEARCH=win32 WINEDEBUG=-all
ENTRYPOINT ["/home/game/run.sh"]
