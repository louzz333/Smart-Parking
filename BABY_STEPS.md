# Baby Steps — Smart Parking, from zero to "ready to present"
> Read top to bottom. Do ONE step at a time. If a step says "you will see", check your screen.
> You don't need to understand everything — just follow the clicks in order.

---

## PART A — LOOK AT THE PROJECT (15 minutes, do this first)

### Step 1. Open the dashboard
- A "Website" preview should already be open for you (it's running on port 8000).
- If you don't see it, in this folder run:
  ```
  python3 -m http.server 8000
  ```
  then open **http://localhost:8000** in your browser.
- **You will see:** a 3D parking lot with little car-shaped tiles, a top bar, a left panel, and a right panel.

### Step 2. Just look around (don't click anything yet)
- **Top bar** (top of screen): says "SMART PARKING" and shows 4 numbers: Libres (free), Occupées (taken), Réservées (reserved), Total (32).
- **3D scene** (middle): 32 parking spots. Some are 🟢 green (free).
- **Left panel**: groups of buttons.
- **Right panel**: "Capteurs" (sensors list) and "Prédiction ML" (a prediction box).
- **Mouse:** left-click-drag = rotate the 3D view, scroll wheel = zoom in/out.

> That's the whole project in one screen. Everything below is just "click a button and watch what changes."

---

## PART B — PLAY WITH THE BUTTONS (30 minutes)

### Step 3. Make a car enter
- In the left panel, click **Entrée véhicule** (green button).
- **You will see:** a car tile appears on a free spot, and the top "Occupées" number goes up by 1, "Libres" goes down by 1.

### Step 4. Make a car leave
- Click **Sortie véhicule** (orange button).
- **You will see:** a car tile disappears, "Occupées" goes down, "Libres" goes up.

### Step 5. Day / Night
- Click **Jour** (day) then **Nuit** (night).
- **You will see:** the 3D scene gets bright / dark.

### Step 6. Auto mode (let the computer drive)
- Click **Mode auto** (violet).
- **You will see:** cars start arriving and leaving by themselves, numbers keep changing.
- Click **Réinitialiser** (reset) when you want to stop and clear everything.

### Step 7. Click a single parking spot
- In the 3D view, **click one green spot** with your mouse.
- **You will see:** a small panel appears on the right-bottom with buttons **Réserver** (reserve) and **Libérer** (free).
- Click **Réserver** → that spot turns yellow (reserved). Click **Libérer** → it turns green again.
- *(This is exactly the "manipulate parking" we talked about earlier — reserve/free a spot.)*

### Step 8. Watch the sensors (right panel)
- Look at **Capteurs** on the right. It lists 6 sensors with live numbers:
  - HC-SR04 (distance), IR passage, PIR présence, LDR lumière, DHT22 (temp/humidity), Contact barrière.
- **You will see:** these numbers change as you click things (e.g. PIR shows OUI when motion).

### Step 9. Watch the ML prediction (right panel)
- Look at **Prédiction ML (+30 min)** on the right.
- **You will see:** three numbers — Actuel (current free spots), Persistance (naive guess), Random Forest (the smart guess) — plus MAE/RMSE and "Gain RF".
- This is the machine-learning part: it predicts how many spots will be free in 30 minutes.

---

## PART C — THE 3 REQUIRED TESTS (the important bit for your grade)

Your project spec ("cahier") asks for 3 demonstration tests. They are already built as buttons.

### Step 10. Test 1 — "Parking plein" (full parking)
- In the left panel, under **Tests du cahier des charges**, click **Parking plein** (red).
- **You will see:** all 32 spots become occupied (red), top bar shows "Libres: 0 / 32".

### Step 11. Test 2 — "Place libérée" (a spot freed)
- Click **Place libérée** (green) (or click a spot then **Libérer**).
- **You will see:** one car leaves, the panel/duration shows how long it was parked, "Libres: 1 / 32".

### Step 12. Test 3 — "Badge inconnu" (unknown badge / access denied)
- In the **RFID** group, click **Badge inconnu** (red), OR under Tests click **Badge inconnu** (dark).
- **You will see:** a message "Accès refusé" + a red toast "✗ Badge inconnu" + the buzzer/red LED light up in the simulation.

✅ **That's it — the 3 required tests are done.** You can show these three clicks to your professor.

---

## PART D — (OPTIONAL) CONNECT THE REAL CLOUD — HiveMQ

> You can SKIP this and still present. The dashboard works fully without the cloud.
> Only do this if your teacher wants a live internet connection.

### Step 13. Make a free HiveMQ account
- Go to https://www.hivemq.com/cloud/ → sign up → create a **free cluster**.
- Wait about 1 minute. Copy the **broker URL** (looks like `wss://VOTRE-CLUSTER.s1.eu.hivemq.cloud:8884/mqtt`).
- In **Access Management → Credentials**, create a **username** and **password**.

### Step 14. Create your secret file
- In this folder, run once:
  ```
  cp js/mqtt-config.local.js.example js/mqtt-config.local.js
  ```
- Open `js/mqtt-config.local.js` and replace the placeholder text with your real values:
  - `brokerUrl` → your `wss://...:8884/mqtt` URL
  - `username` → your HiveMQ username
  - `password` → your HiveMQ password
- Save the file. (It is hidden from GitHub automatically — safe.)

### Step 15. Confirm the connection
- Refresh the dashboard page.
- Look at the top-right pill:
  - `⟁ Cloud : connecté ✅` → 🎉 you are connected to the real cloud.
  - `⟁ Cloud : erreur ❌` → re-check the URL / username / password / make sure it ends in `:8884/mqtt`.

---

## PART E — (OPTIONAL) ESP32 HARDWARE IN WOKWI

> The person who built this did NOT run the hardware simulator. So you verify it yourself here.

### Step 16. Open Wokwi
- Go to https://wokwi.com → **New project** → choose **ESP32 DevKit V1**.

### Step 17. Load the wiring + code
- Open `wokwi/diagram.json` (in this folder) → copy its contents → paste into Wokwi's diagram area.
- Open `wokwi/sketch.ino` → copy → paste as the sketch.
- Open `wokwi/libraries.txt` → add those 3 libraries inside Wokwi.

### Step 18. Run it
- Click **Start simulation**, then open the **Serial Monitor** at the bottom.
- **You will see:** the 6 sensors being read and a `telemetry` JSON line printed. That means the firmware works.

---

## PART F — KNOW WHAT WAS TESTED (read this before presenting)

### Step 19. Read the tests file
- Open `docs/tests.md`.
- Focus on: the 3 cahier tests (✅ done above), the ML numbers (RF MAE 1.62 / RMSE 2.04, gain −14.4%), and the "Limites" (limits) section.
- **Say this honestly to your professor if asked:** "Wokwi and the live HiveMQ cloud were not run in the build environment; I verified them myself by following the steps. The dashboard runs fully as a local simulator."

---

## PART G — PRESENT (your 5-minute script)

### Step 20. Say this, in this order
1. "This is a Smart Parking system: sensors detect cars, a computer predicts availability, and a dashboard shows it live."
2. Click **Entrée véhicule** → "A car arrives, the spot turns red, free count drops." (Step 3)
3. Click a spot → **Réserver** → "A user can reserve a free spot; it turns yellow." (Step 7)
4. Click **Parking plein** → "Test 1: full parking, 0 free." (Step 10)
5. Click **Badge inconnu** → "Test 3: unknown badge is denied with a red alert." (Step 12)
6. Point at **Prédiction ML** → "The model predicts free spots in 30 minutes (Random Forest, MAE 1.62)."
7. "It also connects to a cloud broker (HiveMQ) for real deployment." (if you did Part D)

---

## QUICK REFERENCE — what each button does
| Button | What it does |
|---|---|
| Entrée véhicule | One car parks (spot → red) |
| Sortie véhicule | One car leaves (spot → green) |
| Mode auto | Cars arrive/leave by themselves |
| Réinitialiser | Clear everything back to start |
| Jour / Nuit | Bright / dark scene |
| Abonné / Gestionnaire | "Known" RFID badge → access OK |
| Badge inconnu | "Unknown" badge → access denied |
| Parking plein | Test 1: all 32 spots occupied |
| Place libérée | Test 2: one spot freed + duration |
| Badge inconnu (Tests) | Test 3: denied access demo |
| Click a spot → Réserver / Libérer | Reserve (yellow) / free (green) a spot |

---
**You are done.** Follow Steps 1→12 to see the whole project, Steps 13→18 only if you want the cloud/hardware, Step 19→20 to present.
