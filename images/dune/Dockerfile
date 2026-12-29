FROM debian:trixie-slim
RUN apt-get update && apt-get install -y --no-install-recommends \
    bash ca-certificates curl file gawk gzip iproute2 jq lib32gcc-s1 lib32stdc++6 \
    libatomic1 openssl patchelf procps python3 tar util-linux xz-utils zstd \
    && rm -rf /var/lib/apt/lists/* && useradd -m -u 1000 game
# CubeCoders AMPTemplates, MIT. Keep the upstream license with the launch tools.
ARG REV=e3f0caa5cdfe7c97ab9dbdfb9e8df9e229f386bd
RUN set -eu; base="https://raw.githubusercontent.com/CubeCoders/AMPTemplates/$REV"; \
    mkdir -p /opt/dune/templates; cd /opt/dune; \
    curl -fsSL --retry 3 "$base/LICENSE" -o LICENSE; \
    for f in lib install prestart migrate-db start-pg start-mq-admin start-mq-game start-text-router start-director start-gateway start-mock-k8s start-ue5; do \
      curl -fsSL --retry 3 "$base/duneawakening-$f.sh" -o "$f.sh"; bash -n "$f.sh"; \
    done; \
    for f in ini-merge world-template-maps; do curl -fsSL --retry 3 "$base/duneawakening-$f.txt" -o "$f.py"; done; \
    curl -fsSL --retry 3 "$base/duneawakening-templates-director.ini" -o templates/director.ini; \
    curl -fsSL --retry 3 "$base/duneawakening-mock-k8s-go" -o mock-k8s-go; \
    chmod 755 *.sh *.py mock-k8s-go; \
    install -d -o game -g game /world /backups /home/game/steam; \
    ln -s /opt/dune /world/scripts
COPY --chmod=755 run.sh /opt/run.sh
RUN sed -i 's/\r$//' /opt/run.sh && bash -n /opt/run.sh
USER game
WORKDIR /world
ENV DUNE_RELEASE_VERSION=4754530 DUNE_BIND_IP=0.0.0.0 DUNE_HOST_DC_ID=Spielhafen \
    DUNE_MQ_GAME_PORT=31982 DUNE_MQ_GAME_MGMT_PORT=15673 K8S_POOL_GAME_PORT_BASE=7777 DUNE_MQ_START_TIMEOUT=120
ENTRYPOINT ["/opt/run.sh"]
