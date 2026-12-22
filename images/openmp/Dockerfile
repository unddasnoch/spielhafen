FROM debian:bookworm-slim
RUN dpkg --add-architecture i386 && apt-get update && apt-get install -y --no-install-recommends libc6:i386 libatomic1:i386 libstdc++6:i386 libgcc-s1:i386 zlib1g:i386 ca-certificates && rm -rf /var/lib/apt/lists/*
WORKDIR /srv
ADD openmp.tar.gz /srv/
WORKDIR /srv/Server
RUN chmod +x omp-server qawno/pawncc && mkdir -p scriptfiles logs && chown -R 1000:1000 /srv/Server
USER 1000:1000
ENTRYPOINT ["./omp-server"]
