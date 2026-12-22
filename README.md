# Smart Parking (Projet 05, IoT & ML)

## Run the 3D dashboard
    python server.py
Then open http://localhost:8010 (friends on the same Wi-Fi use the address printed in the window).

## Run the electronics
Copy `wokwi/sketch.ino`, `wokwi/diagram.json` and the libraries in `wokwi/libraries.txt` into an ESP32 project on wokwi.com.

## Folders
- `city.js`, `index.html`: dashboard. `server.py`: multiplayer demo server
- `js/`: MQTT client. `vendor/`: 3D and MQTT libraries
- `wokwi/`: circuit and ESP32 code
- `dataset/`, `scripts/`, `notebooks/`, `models/`: machine learning
- `docs/`: diagrams, MQTT notes and test notes (**not yet updated to this version**)

Not done yet: ESP32 MQTT, backend, database, login, HTTPS. Data and sensors in the dashboard are simulated.
