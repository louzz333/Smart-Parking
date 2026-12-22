# Wokwi — Smart Parking (Projet 05)

Projet de synthèse Wokwi (simulateur ESP32) pour le parking intelligent du cahier des charges.

## Contenu
- `diagram.json` — câblage (12 composants) : ESP32 DevKit V1, HC-SR04, DHT22, PIR, LDR, contact
  (interrupteur glissière = substitut documenté), MFRC522 (RFID), LCD 1602 I2C, servo, LED verte,
  buzzer.
- `code.ino` — firmware (lecture 6 capteurs, RFID, 4 actionneurs, telemetry JSON → série).
- `libraries.txt` — bibliothèques pour Wokwi (MFRC522, DHT sensor for ESPx, LiquidCrystal I2C).
- `wokwi.toml` — point de firmware PlatformIO (`esp32doit-devkit-v1`).

## À faire dans Wokwi / VS Code + PlatformIO
1. Ouvrir https://wokwi.com, « New project » → ESP32 DevKit V1 (wokwi-esp32-devkit-v1).
2. Coller le contenu de `diagram.json` (ou utiliser PlatformIO pour le builder).
3. Installer les 3 bibliothèques (`libraries.txt`) dans Wokwi.
4. Coller `code.ino` comme `main.cpp`/`sketch.ino` selon votre framework ESP32.
5. `pio run` pour produire le firmware, lancer la simulation.

## Substitutions (documentées)
| Capteur cahier | Wokwi | Note |
|---|---|---|
| Contact (barrière) | `wokwi-slide-switch` | substitut documenté — Wokwi n'a pas de contact magnétique. Bouton possible (wokwi-pushbutton). |
| IR (passage) | — | Pas de composant IR natif Wokwi ; substitut logique : comptage libre/occupé simulé + détection PIR/liaison d'événement. L'IR réel est câblé sur GPIO et comptage dans l'firmware. |
| DHT22 | `wokwi-dht22` | ✅ natif (avec `dht.setup(pin, DHTesp::DHT22)`) |
| HC-SR04 | `wokwi-hc-sr04` | ✅ natif (`distance` attr) |
| PIR | `wokwi-pir-motion-sensor` | ✅ natif |
| LDR | `wokwi-photoresistor-sensor` | ✅ natif (`value` attr) |
| MFRC522 | `board-mfrc522` | ✅ natif |
| Servo | `wokwi-servo` | ✅ natif |
| Buzzer | `wokwi-buzzer` | ✅ natif |
| LED (statut) | `wokwi-led` | ✅ natif (vert, 330 Ω) |
| LCD1602 | `wokwi-lcd1602` | ✅ natif (I2C, 0x27) |

## Exécution / limites
- **Non compilé et non exécuté ici** : pas de toolchain PlatformIO, pas de simulation Wokwi dans
  cet environnement. Le firmware est un modèle de référence, à vérifier dans Wokwi avant
  dépôt.
- La RFID simule les badges par UID calculé ; les UID réels ne sont pas fournis par le cahier.
  Les rôles (`subscriber`/`manager`) sont **fictifs**, à remplacer sur matériel.
- Pas de MQTT dans le firmware Wokwi (Wokwi ne peut pas joindre un broker réel) ; la télémétrie JSON
  série est le contrat d'intégration vers le cloud (voir `docs/mqtt-hivemq.md`).
