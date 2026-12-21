// ============================================================================
//  Central application state + tiny event emitter.
//  Keeps the 3D world, the simulation and the HTML dashboard in sync.
// ============================================================================

import { CONFIG, TOTAL_SPOTS } from './config.js';

class Emitter {
  constructor() { this._h = new Map(); }
  on(evt, fn) { if (!this._h.has(evt)) this._h.set(evt, new Set()); this._h.get(evt).add(fn); return () => this._h.get(evt)?.delete(fn); }
  emit(evt, payload) { this._h.get(evt)?.forEach((fn) => { try { fn(payload); } catch (e) { console.error(e); } }); }
}

export const bus = new Emitter();

// Per-spot state
function makeSpots() {
  const spots = [];
  let id = 0;
  for (let r = 0; r < CONFIG.rows; r++) {
    for (let c = 0; c < CONFIG.columns; c++) {
      spots.push({
        id: id++,
        row: r,
        col: c,
        status: 'free',          // free | occupied | reserved
        car: null,               // vehicle object reference
        arrivalTime: 0,          // performance.now() when occupied
        vehicleColor: null,
      });
    }
  }
  return spots;
}

export const state = {
  spots: makeSpots(),
  selectedSpot: null,

  // Live sensor readings
  sensors: {
    occupation: 0, // average distance across occupied detection (cm)
    passage: 0,   // cumulative passage count
    presence: 0,  // 0/1
    light: 600,   // lux
    climate: { temp: 22.5, humidity: 45 }, // DHT22
    barrier: 0,   // 0 closed, 1 open
  },

  // RFID
  rfid: { status: 'idle', lastCard: null, role: null }, // idle | granted | denied

  // Environment
  timeOfDay: 'day', // day | night
  autoSim: false,

  // Prediction
  prediction: { current: TOTAL_SPOTS, persistence: TOTAL_SPOTS, rf: TOTAL_SPOTS, mae: 0, rmse: 0, history: [] },

  // Statistics helpers
  counts() {
    let free = 0, occupied = 0, reserved = 0;
    for (const s of this.spots) {
      if (s.status === 'free') free++;
      else if (s.status === 'occupied') occupied++;
      else reserved++;
    }
    return { free, occupied, reserved, total: this.spots.length };
  },

  spotById(id) { return this.spots[id]; },
  freeSpots() { return this.spots.filter((s) => s.status === 'free'); },
  occupiedSpots() { return this.spots.filter((s) => s.status === 'occupied'); },
};

export function emitChange(evt, payload) { bus.emit(evt, payload); }
