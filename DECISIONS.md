# Entscheidungen
- Fill v3, ausschließlich STABLE: keine Vorabversionen auf produktiven Servern.
- Die Java-Tabelle gilt nur für Paper. Modpacks folgen Loader und Pack-Metadaten (Forge 1.12.2: Java 8).
- Entwicklungsbetrieb lokal auf Loopback, vorerst eine Paper-Instanz. Docker-CLI mit festen Argumenten begrenzt die Operationen.
- Lizenztext vor Zustimmung und Installation prüfen. Die Zustimmung bleibt immer beim Nutzer.
- Paper läuft als UID 1000 ohne Capabilities. Volume-Besitz erst nach dem Kopieren setzen, damit Paper den Cache erstellen kann.
- Bereitschaft über Minecraft Server List Ping prüfen. Ein offener TCP-Port allein belegt keinen antwortenden Spielserver.
