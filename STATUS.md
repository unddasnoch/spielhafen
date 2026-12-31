# Spielhafen 2.0 · Etappe 09 · 31.12.2026

Branch `v2`, 1.x-Referenz `7272a7d`. G08 siehe `git show 9803ef4:STATUS.md`. Nach grüner CI und Freigabe: A10.1. Keine öffentlichen Freigaben, externen Tests oder langen Downloads ohne Zustimmung.

- T09.1: Zwei SQLite-Verbindungen, eine vollständige Reservierung. TCP und UDP getrennt sowie als Gruppe. Standard erzeugt keine Routerregel.
- T09.2: 65535 mit Offset, Alternativgruppe, feste Ports, Wildcards, Dual-Stack, Jobs und belegter TCP-Socket. Echtes gestopptes Docker-Testobjekt mit TCP/UDP-Bindungen über SDK erkannt. 40 Profile aus Vorlagen; Herstellerabgleich folgt.
- T09.3: Zwei QEMU-Rechner mit getrennten Linux-Kerneln im isolierten Ethernet. Lokaler Dienst vom Peer unerreichbar, LAN-Dienst mit bestätigtem Datenaustausch. Keine Anbindung ans physische Heimnetz. IPv6- und Routerrisiken per Testprofil. Reproduktion im Debian-Buildcontainer ab `backend`: `bash ../scripts/check-lan.sh` mit Go, qemu-system-x86, linux-image-cloud-amd64, busybox-static, kmod und cpio.
- T09.4: Aktive Admin-Sitzung, falsche Bestätigung, Ablauf und Rückkehr sowie Bestätigung über TLS-Testlistener geprüft. Produktive Listener- und Browserintegration folgt.

Go vet/Race, Docker-Build, check-v2, check-storage, network-catalog --check, npm run check/templates und npm test (296 bestanden, 3 übersprungen). Kein öffentlicher Erreichbarkeitsnachweis.
