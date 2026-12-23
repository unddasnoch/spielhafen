FROM debian:bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates xz-utils && rm -rf /var/lib/apt/lists/* && useradd --create-home --uid 1000 fivem
WORKDIR /opt/cfx
COPY fx.tar.xz /tmp/fx.tar.xz
RUN mkdir /opt/cfx/server && tar -xJf /tmp/fx.tar.xz -C /opt/cfx/server && rm /tmp/fx.tar.xz
COPY server-data.tar.gz /tmp/server-data.tar.gz
RUN mkdir -p /data && tar -xzf /tmp/server-data.tar.gz --strip-components=1 -C /data && rm /tmp/server-data.tar.gz && chown -R fivem:fivem /data /opt/cfx && chmod +x /opt/cfx/server/run.sh
COPY --chmod=755 entrypoint.sh /entrypoint.sh
USER fivem:fivem
WORKDIR /data
ENTRYPOINT ["/entrypoint.sh"]
