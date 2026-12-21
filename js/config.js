// ============================================================================
//  Smart Parking — 3D Interactive Scene
//  Configuration & layout constants (derived from the "Cahier des charges":
//  Projet 05 - Parking intelligent).
// ============================================================================

export const CONFIG = {
  // --- Parking grid -------------------------------------------------------
  columns: 8, // spots per row
  rows: 4,    // 2 banks x 2 rows (back-to-back)
  spotSpacingX: 3.6,
  spotWidth: 3.2,
  spotDepth: 6.2,
  // Z centre of each row (bank A = +Z, bank B = -Z, aisle at z = 0)
  rowZ: [5.0, 9.0, -5.0, -9.0],
  // X centre of each column
  get columnX() {
    const arr = [];
    for (let c = 0; c < this.columns; c++) arr.push((c - (this.columns - 1) / 2) * this.spotSpacingX);
    return arr;
  },

  // --- World bounds -------------------------------------------------------
  floorMinX: -16,
  floorMaxX: 18,
  floorMinZ: -12.5,
  floorMaxZ: 12.5,

  // --- Entrance / gate ----------------------------------------------------
  gateX: 16,           // barrier plane (world X)
  gateGapZ: 3.2,       // half-width of the driving gap at the gate
  entryPoint: [21, 0],  // [x, z] where cars spawn / despawn (off-lot, east)

  // --- Animation ----------------------------------------------------------
  driveSpeed: 7.0,      // world units / second along paths

  // --- Visual palette -----------------------------------------------------
  colors: {
    asphalt: 0x2b2f36,
    curb: 0x3a4049,
    line: 0xe8eef2,
    free: 0x2ecc71,
    occupied: 0xe74c3c,
    reserved: 0xf1c40f,
    selected: 0x00d2ff,
    carPalette: [0x3498db, 0xe67e22, 0x9b59b6, 0x1abc9c, 0xe74c3c, 0xf39c12, 0xecf0f1, 0x34495e, 0xff6b9d, 0x2c3e50],
    accent: 0x00d2ff,
    skyDay: 0x9fc6e8,
    skyNight: 0x0b1020,
    fogDay: 0xb9d4ea,
    fogNight: 0x0b1020,
  },

  // --- Sensors (the 6 required + RFID) ------------------------------------
  // id, label, unit, description, simulation range
  sensors: [
    { id: 'hcsr04',  name: 'HC-SR04',  label: 'Occupation', unit: 'cm',  key: 'occupation', min: 12, max: 220, color: 0x2980ff, desc: 'Capteur ultrasonique de place' },
    { id: 'ir',      name: 'IR',       label: 'Passage',    unit: 'cnt', key: 'passage',    min: 0,  max: 999, color: 0x8e44ad, desc: 'Compteur infrarouge de passage' },
    { id: 'pir',     name: 'PIR',      label: 'Présence',   unit: '',    key: 'presence',   min: 0,  max: 1,   color: 0xe67e22, desc: 'Détecteur de présence' },
    { id: 'ldr',     name: 'LDR',      label: 'Lumière',    unit: 'lx',  key: 'light',      min: 0,  max: 1000,color: 0xf1c40f, desc: 'Cellule photorésistive' },
    { id: 'dht22',   name: 'DHT22',    label: 'Temp/Hum',   unit: '°C',  key: 'climate',    min: 10, max: 35,  color: 0x1abc9c, desc: 'Température & humidité' },
    { id: 'contact', name: 'Contact',  label: 'Barrière',   unit: '',    key: 'barrier',    min: 0,  max: 1,   color: 0x95a5a6, desc: 'Contact de position de barrière' },
  ],

  // --- Actuators ----------------------------------------------------------
  actuators: ['Servo (barrière)', 'LED statut', 'Buzzer', 'LCD'],

  // --- ML prediction horizon ----------------------------------------------
  predictHorizonMin: 30,
};

// Free / occupied / reserved counts derive from the grid at runtime.
export const TOTAL_SPOTS = CONFIG.columns * CONFIG.rows;
