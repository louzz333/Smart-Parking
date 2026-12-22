# Cloud HiveMQ — Liaison dashboard ↔ broker (Projet 05)

## Ce que vous devez fournir

Pour activer le vrai lien Cloud, le dashboard a besoin de :

- **URL du broker** : `https://<cluster>.s1.eu.hivemq.cloud/mqtt` ou WebSocket `wss://<cluster>.s1.eu.hivemq.cloud:8884/mqtt`
- **Credentials d'accès** : username / password (Access Management → Add Credentials), ou un client cert / JWT
- **Topic de base** : `iot/groupe05/` (groupe Projet 05 — adapté au `iot/groupeXX/` du cahier)
- **WebSocket** : port 8884 pour navigateur (WebSocket), port 8883 pour les clients TCP/Node

## Architecture Cloud (cahier I.1/I.2)

```
Edge ESP32  ──MQTT/TLS──▶  HiveMQ Cloud  ──▶  Backend (ingestion + ML)
                                               │
                                               ▼
                                        base persistante (histórico, predictions)
                                               │
                              ─────────────────┼──────────────────
                              ▼                                    ▼
                  Dashboard HTTPS (Vue: places)              Dashboard HTTPS (Vue: prédictions)
```

## Topics (contrat de communication — cahier I.2)

| Topic | Usage | QoS |
|---|---|---|
| `iot/groupe05/telemetry` | Mesures (JSON: HC-SR04, IR, PIR, LDR, DHT22, contact) | 1 |
| `iot/groupe05/status` | Disponibilité / état Edge | 0 |
| `iot/groupe05/alerts` | Alertes (badge inconnu, seuils) | 1 |
| `iot/groupe05/rfid` | Événements badges (abonné/gestionnaire/inconnu) | 0 |
| `iot/groupe05/commands` | Commandes du dashboard (barrière, mode) | 1 |
| `iot/groupe05/ack` | Accusé de réception des commandes | 1 |
| `iot/groupe05/predictions` | Inférence ML (Random Forest, version, horodatage) | 1 |

## TLS / sécurité

- Le dashboard se connecte **uniquement** en WebSocket sécurisé (`wss://`), port 8884 — TLS obligatoire.
- Le backend Edge/MQTT (ex. Node/Raspberry Pi) se connecte en MQTTS (`ssl://`), port 8883.
- TLS avec validation de certificats.
- Last Will : `iot/groupe05/status` → `{"status":"offline","device":"esp32","ts":...}` à la déconnexion.
- ACL par appareil : chaque Edge ne publie que sur ses topics ; Dashboard ne publie que sur `commands`.
- **Ne jamais** publier de secrets ni de données personnelles (le cahier interdit).
- Reconnexion automatique (backoff), dédup avec un identifiant unique par message.

## Sécurité des credentials

`js/mqtt-config.local.js` (git-ignored) contient les credentials locaux. En production : Secret Manager,
jamais dans le repo. Les credentials dans ce document sont **fictifs**.

## Flux Dashboard → HiveMQ

1. `main.js` charge `window.MQTT_CONFIG` (voir `js/mqtt-config.js`).
2. `js/mqtt.js` ouvre un WebSocket `wss://<broker>/8884/mqtt`, s'abonne à
   `iot/groupe05/predictions` et `iot/groupe05/alerts`.
3. Le dashboard publie sa propre `telemetry` (places, capteurs) dans `iot/groupe05/telemetry`
   et ses `predictions` dans `iot/groupe05/predictions` (JSON).
4. Statut du broker : un chip d'état (`db-pill`) en haut de la page :
   `non configuré` → `connexion` → `connecté` / `déconnecté`.
5. Sans credentials, le dashboard reste pleinement fonctionnel en local (simulateur).

## À faire une fois les credentials disponibles

1. Créer un cluster HiveMQ Cloud (free tier).
2. Ouvrir `js/mqtt-config.local.js`, renseigner `broker`, `username`, `password`.
3. Ouvrir la page dashboard → vérifier l'état du chip (`connecté`).
4. Publier un message de test avec MQTT-Explorer.
5. Activer l'ACL par appareil dans HiveMQ Cloud (Section Access Management).

## Tests vérifiés (déclarés)

- Connexion WSS + subscribe/publish : à vérifier avec le vrai compte HiveMQ (le dashboard est
  coded + documenté **ici**, mais pas déployé — aucun secret dans le dépôt).
- TLS, Last Will, reconnexion : à vérifier sur un vrai cluster.
