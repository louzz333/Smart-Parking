# Smart Parking — 3D Interactive IoT Scene

An interactive, fully self-contained **Three.js** 3D smart parking scene built to respect the
**Projet 05 — Smart Parking** cahier des charges (IoT & ML course, 14 pages).

![stack](https://img.shields.io/badge/Three.js-0.188-00d2ff) ![stack](https://img.shields.io/badge/HTML5-Canvas-87ceeb) ![stack](https://img.shields.io/badge/pure--ES--modules-0-efcf69)

## Quick start

No build step, no dependencies to install. Serve the folder and open `index.html`:

```bash
# Python 3
python3 -m http.server 8000
# or
npx serve .
```

Then open <http://localhost:8000/index.html>.

(The vendored `vendor/three.module.js` + import map means the scene works fully offline — no CDN needed.)

## What's inside

### 3D scene (Three.js)

- **Lot**: 8 × 4 = 32 spots (2 back-to-back banks), aisle in the middle, east entrance with a
  barrier gate, perimeter curbs, painted lines, spot numbers, overhead sign.
- **Soft lighting**: hemisphere + key "sun" with PCF-soft shadows + cool fill + 5 lamp posts with
  point-lights. Day/night mode with smooth transitions and gentle sun drift.
- **Gentle animation**: beacon pulse, boom-barrier lift, card-slide at the RFID reader, sensor
  LED pulses, wire-less LCD sign live updates, car drive-in/drive-out.
- **Controls**: `OrbitControls` (rotate / pan / zoom) with damping — "orbit controls" ✓.
- **Many interactions**: click any spot to select / reserve / leave it; buttons for vehicle in/out,
  auto mode, day/night, RFID badges, the three cahier tests, reset, Escape to clear selection.

### The 6 capteurs du cahier des charges

| Capteur | Rôle | Affichage |
|---|---|---|
| HC-SR04 | Occupation (distance) | 3D station + live value |
| IR | Passage de véhicule | Gate pair + compteur |
| PIR | Présence | Station + badge LED |
| LDR | Lumière (lux) | Station + value |
| DHT22 | Température / humidité | Station + value |
| Contact | Position de la barrière | Station + LED |

### The 4+ actionneurs

Servo (boom barrière → `gate.open()/close()`), LED (statut), Buzzer (test badge inconnu), LCD (écran live bordé à l'entrée).

### RFID

- **Abonné / Gestionnaire** → accès autorisé, barrière s'ouvre, véhicule entre.
- **Badge inconnu** → accès refusé, buzzer + LCD d'erreur.

### Prédiction ML (+30 min)

- Baseline **persistance** vs **Random Forest** (bootstrap, 24 arbres).
- Évaluation **MAE / RMSE** (sur les points hors-échantillon).
- Estimateurs live affichés dans le dashboard.

### Les 3 tests du cahier des charges

| Test | Comportement |
|---|---|
| Parking plein | Place un véhicule sur chaque place (32/32) |
| Place libérée | Fait sortir un véhicule occupé (durée affichée) |
| Badge inconnu | Accès refusé + buzzer + LCD d'alerte |

## Architecture

```
index.html            import map → ./vendor/three.module.js (offline)
main.js              renderer / camera / controls / loop / HUD / interactions
styles.css           design system (glassmorphism HUD)
js/
  config.js          layout, palette, sensors, constants
  state.js           central state + event bus
  utils.js           math, canvas text sprites, path animation
  lighting.js        soft lighting + day/night
  parking.js         lot, spots, gate, RFID, LCD, cabinet, signage
  vehicles.js        procedural cars + driving paths
  sensors.js         6 sensors + buzzer (3D + live labels)
  simulation.js      cars in/out, RFID, 3 tests, auto mode, sensor generation
  ml.js              synthetic history + persistence + Random Forest + MAE/RMSE
  audio.js           WebAudio beeps
vendor/              Three.js 0.188.0 (vendored) + OrbitControls
```

## Notes / limitations

- Sensor values are **simulated** (no real hardware) — they are deterministic enough to be
  consistent, and they react to the state of the lot (presence, barrier, passage count…).
- The ML model is trained on a **synthetic** history — same shape as production (feature →
  next-value) but with no external dataset, since only the cahier is provided.
- The three.js build is vendored locally, so the scene runs offline.

---

## Cahier des charges — Livrables Projet 05 (cahier I.2 + I.5)

| # | Livrable | Où | État |
|---|---|---|---|
| 1 | Schéma électronique | `docs/schematic.svg` + `wokwi/diagram.json` | ✅ SVG + JSON câblés |
| 2 | Scénario UML | `docs/UML_scenario.svg` | ✅ Cas d'utilisation + actants |
| 3 | Dataset (synthétique, étiqueté) | `dataset/smart_parking_dataset.csv` + `dataset/dictionnaire.md` | ✅ 2 879 lignes |
| 4 | Notebook ML | `notebooks/SmartParking_ML.ipynb` | ✅ Exécuté par nbclient — outputs réels |
| 5 | Modèle (versionné, trainé) | `models/smart_parking_rf.joblib` + `models/model_info.json` | ✅ RF 300 arbres, val MAE 1.57 / test 1.62 |
| 6 | Dashboard connecté | `index.html` + `js/mqtt.js` + `js/mqtt-config.js` | ✅ Liaison HiveMQ configurée (TLS WebSocket 8884) |
| 7 | Preuves des tests | `docs/tests.md` | ✅ Résultats réels + limites |
| — | Projet Wokwi | `wokwi/diagram.json` + `wokwi/sketch.ino` + `wokwi/README.md` | ✅ Câblage + firmware (non exécuté ici) |
| — | Lien Cloud MQTT/HiveMQ | `docs/mqtt-hivemq.md` + `js/mqtt.js` + `js/mqtt-config.js` | ✅ Code + docs ; à activer avec vos credentials |

## Architecture Cloud (résumé)

```
Edge ESP32 ──MQTT/TLS──▶ HiveMQ Cloud ──▶ Backend (ingestion + ML)
                                                  │
                              ┌─ predictions ───────────────┐
                              │                             │
                        Dashboard (HTTPS)              Base persistante (JSON / BDD)
```

- Topics (cahier I.2) : `iot/groupe05/{telemetry,status,alerts,rfid,commands,ack,predictions}`
- TLS WebSocket 8884 pour le navigateur · MQTTS 8883 pour Node/Pi
- Fichier de config local git-ignored : `js/mqtt-config.local.js` (template dans `js/mqtt-config.js` et `js/mqtt-config.local.js.example`)
- Détails : `docs/mqtt-hivemq.md` · MQTT client : `js/mqtt.js` · Dashboard : `index.html`

## Structure

```
index.html              Dashboard (3D scène + panels + chip HiveMQ)
main.js                 Bootstrap (renderer, controls, loop, MQTT wiring)
js/                    modules 3D + logique + MQTT
  mqtt.js              Liaison HiveMQ (WebSocket + topics)
  mqtt-config.js       Template credentials (vide par défaut, non secret)
  mqtt-config.local.js Fichier réel git-ignored (vous le créez)
  ...                  config, state, utils, lighting, parking, vehicles,
                       sensors, simulation, ml, audio
vendor/                 three.module.js, OrbitControls.js, mqtt.min.js
docs/                   schematic.svg, UML_scenario.svg, architecture.svg,
                        mqtt-hivemq.md, tests.md
dataset/                smart_parking_dataset.csv + dictionnaire.md
notebooks/              SmartParking_ML.ipynb (exécuté par nbclient)
models/                 smart_parking_rf.joblib + model_info.json
wokwi/                  diagram.json, sketch.ino, libraries.txt, wokwi.toml, README.md
scripts/                generate_dataset.py, train_model.py
```

## Lancer

```bash
python3 -m http.server 8000
# http://localhost:8000/
```

Pour le projet Wokwi : voir `wokwi/README.md`.
Pour activer la liaison HiveMQ : voir `docs/mqtt-hivemq.md` (credentials + `js/mqtt-config.local.js`).
