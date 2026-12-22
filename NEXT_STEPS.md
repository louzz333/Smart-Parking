# Next Steps — How to finish Projet 05 (Smart Parking)

> Beginner guide. These are the 4 "prochaines étapes" the previous agent left you.
> Your project files are complete in PR #1 (branch `arena/4a20d8c4-smart-parking`);
> a working copy has been placed in this folder so you can run it.

---

## Where are the files?
- `index.html` + `js/` + `main.js` + `vendor/` → the 3D dashboard you open in a browser
- `wokwi/` → the ESP32 simulation (hardware)
- `docs/mqtt-hivemq.md` → the HiveMQ cloud contract (how the dashboard talks to the cloud)
- `docs/tests.md` → what was tested and what is NOT yet verified (read this!)
- `js/mqtt-config.js` → the template config (no secrets)
- `js/mqtt-config.local.js.example` → the file you copy to make `js/mqtt-config.local.js`

---

## STEP 1 — Connect your HiveMQ Cloud broker (real cloud link)

**Goal:** make the dashboard talk to a real MQTT broker in the cloud.
**Result you are aiming for:** the pill at the top of the page turns green →
`⟁ Cloud : connecté ✅`

### 1a. Get a free HiveMQ Cloud account
1. Go to https://www.hivemq.com/cloud/ and create a **free cluster**.
2. Wait ~1 minute for the cluster to be created.
3. In the console you will see a **broker URL** like:
   `wss://YOUR-CLUSTER.s1.eu.hivemq.cloud:8884/mqtt`
   (the `wss://...:8884/mqtt` part is what the browser needs.)
4. In **Access Management → Credentials**, create a **username** and **password**
   (these are the "identifiants Access Management" the agent mentioned).

### 1b. Create the local config file (NEVER commit it)
The dashboard automatically loads a file called `js/mqtt-config.local.js` if it exists.
It is listed in `.gitignore`, so your secrets will never be pushed to GitHub. ✅

Open a terminal in this folder and run:
```bash
cp js/mqtt-config.local.js.example js/mqtt-config.local.js
```

Then open `js/mqtt-config.local.js` and replace the placeholder values:
```js
window.MQTT_CONFIG = {
  brokerUrl: 'wss://YOUR-CLUSTER.s1.eu.hivemq.cloud:8884/mqtt',  // paste YOUR wss URL
  username:  'YOUR-HIVEMQ-USERNAME',
  password:  'YOUR-HIVEMQ-PASSWORD',
  baseTopic: 'iot/groupe05',
  clientId:  'smart-parking-dashboard',
  qos: 1,
};
```
Save the file.

> **What each value means**
> - `brokerUrl` = the address of your cloud broker, using secure WebSocket (wss) on port 8884.
> - `username` / `password` = the credentials you created in HiveMQ Access Management.
> - `baseTopic` = `iot/groupe05/` is the "room" where messages are exchanged (matches the cahier I.2).

---

## STEP 2 — Open the dashboard and check the pill

**Goal:** open the running dashboard and confirm the cloud connection state.

The previous agent ran a local server on port 8000. It is already running here.
Open the live preview (the "Website" preview in your Arena session) — it points to port 8000.
If you run it yourself locally, use:
```bash
python3 -m http.server 8000
```
then open http://localhost:8000

### What the pill means (top-right of the page)
| Pill text | Meaning |
|---|---|
| `⟁ Cloud : non configuré` | No `mqtt-config.local.js` yet, or it is empty → dashboard runs **locally only** (this is fine for class) |
| `⟁ Cloud : connexion…` | Trying to connect to HiveMQ |
| `⟁ Cloud : connecté ✅` | ✅ Connected to your real HiveMQ broker |
| `⟁ Cloud : déconnecté ❌` / `erreur ❌` | Something is wrong (check URL / username / password / port 8884) |

> **Honest note for the professor:** if you have NOT created the HiveMQ account,
> the pill will say `non configuré` and the dashboard still works fully as a
> **local simulator** (cars, sensors, RFID, ML prediction all run without the cloud).
> That is expected and documented in `docs/tests.md`.

---

## STEP 3 — Verify the Wokwi ESP32 simulation

**Goal:** open the hardware project in the Wokwi simulator and confirm the firmware runs.
**Important:** the previous agent did NOT run Wokwi here, so this is the one part still "to verify".

### How to do it (in your browser, no install)
1. Go to https://wokwi.com → **"New project"** → choose **ESP32 DevKit V1** (type `wokwi-esp32-devkit-v1`).
2. Open `wokwi/diagram.json` from this folder and **paste its content** into Wokwi's
   "diagram" tab (it describes all 12 components + their wires).
3. Open `wokwi/libraries.txt` and add the 3 libraries listed there inside Wokwi
   (MFRC522, LiquidCrystal I2C, DHT sensor library for ESPx).
4. Open `wokwi/sketch.ino` and paste it as the sketch (Wokwi calls it `sketch.ino` / `main.cpp`).
5. Click **"Start simulation"**.
6. Open the **Serial Monitor** (bottom of Wokwi). You should see the firmware reading the
   6 sensors (HC-SR04, IR, PIR, LDR, DHT22, contact) and printing **telemetry JSON** lines.

### What you are checking
- The 6 sensors are read → ✅
- The LCD / servo / LED / buzzer react → ✅
- The Serial Monitor prints a JSON `telemetry` line (this JSON is the contract that would
  later be sent to HiveMQ Cloud — see `docs/mqtt-hivemq.md`) → ✅

> **Note (documented in `wokwi/README.md`):** Wokwi cannot reach a real MQTT broker,
> so the firmware only prints telemetry to Serial. The MQTT/cloud link is done by the
> dashboard (`js/mqtt.js`) using your `js/mqtt-config.local.js`. That is normal.

---

## STEP 4 — Read docs/tests.md (limits + how to reproduce)

**Goal:** know exactly what was proven and what is still "to verify", so you can answer the professor honestly.

Open `docs/tests.md`. The important sections:

- **Tests spécifiques (3 cahier tests):** "Parking plein", "Place libérée", "Badge inconnu"
  → all ✅ simulated in the dashboard (click the buttons in the left panel).
- **Tests communs (I.1 / I.4):** 6 capteurs, commandes, refus RFID, MQTT, HTTPS, persistance, ML.
- **Résultats ML:** RF test MAE 1.62 / RMSE 2.04 vs persistence 1.89 / 2.40 → **gain −14.4 %**.
  (Trained on a **synthetic** dataset — clearly labeled, not real physical data.)
- **Limites (be honest about these):**
  - Wokwi was **not executed** here → you verify it in Step 3.
  - HiveMQ Cloud was **not deployed** → you activate it in Step 1.
  - Dashboard served over **HTTP locally** → production needs HTTPS (Nginx/CloudFront).

### How to reproduce the ML results yourself
```bash
python3 scripts/generate_dataset.py      # makes dataset/smart_parking_dataset.csv
python3 scripts/train_model.py           # trains models/smart_parking_rf.joblib
# open notebooks/SmartParking_ML.ipynb in Jupyter to see the full analysis
```

---

## Quick checklist (what to do, in order)
- [ ] **Step 1:** create HiveMQ free cluster → copy `mqtt-config.local.js.example` → fill your creds
- [ ] **Step 2:** open the preview → confirm the pill (`non configuré` is OK if no cloud yet)
- [ ] **Step 3:** paste `wokwi/diagram.json` + `sketch.ino` into wokwi.com → run → read Serial
- [ ] **Step 4:** read `docs/tests.md` → practice the 3 cahier buttons in the dashboard

> **Golden rule:** the dashboard works WITHOUT the cloud (local simulator). The cloud link
> (Step 1) is the only thing that needs your own HiveMQ account. Do Steps 2–4 first — they
> cost nothing and prove the project works.
