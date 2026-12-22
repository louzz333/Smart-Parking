// ============================================================================
//  Simulation: véhicules (entrée/sortie), RFID, génération des capteurs,
//  mode auto et les 3 tests du cahier des charges
//  (parking plein, place libérée, badge inconnu).
// ============================================================================

import { CONFIG } from './config.js';
import { state, bus } from './state.js';
import { createCar, buildPath } from './vehicles.js';
import { animatePath, rand, choice, clamp, lerp, formatTime } from './utils.js';

export function createSimulation({ scene, parking, sensors, audio }) {
  const activeCars = new Set();
  const animations = new Set();
  let auto = false, autoTimer = 0, sensorTimer = 0;

  function trackAnim(handle) { animations.add(handle); return handle; }

  // 3D spot object for a logic spot object (same id)
  const spot3d = (logicSpot) => parking.spots[logicSpot.id];

  // ---- place a car instantly at a slot (used by tests / auto) -------------
  function placeCarAt(spot3) {
    const logic = spot3.state;
    const color = choice(CONFIG.colors.carPalette);
    const car = createCar(color);
    car.position.copy(spot3.center);
    car.rotation.y = spot3.parkRotation;
    scene.add(car); activeCars.add(car);
    logic.car = car; logic.vehicleColor = color; logic.status = 'occupied'; logic.arrivalTime = performance.now();
    refresh();
    return car;
  }

  function removeCar(car) {
    scene.remove(car);
    car.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
    activeCars.delete(car);
  }

  // ---- a vehicle drives IN -----------------------------------------------
  function carArrives(spotLogic) {
    if (!spotLogic) {
      const candidates = state.freeSpots().filter((s) => !s.incoming && !s.outgoing);
      spotLogic = choice(candidates);
    }
    if (!spotLogic) { parking.lcd.draw(['Parking complet', `Libres: ${state.counts().free}`]); return false; }
    if (spotLogic.status !== 'free' || spotLogic.incoming) return false;

    const spot = spot3d(spotLogic);
    const color = choice(CONFIG.colors.carPalette);
    const car = createCar(color);
    scene.add(car); activeCars.add(car);
    spotLogic.incoming = true; spotLogic._countedIn = false;
    state.sensors.presence = 1;

    const path = buildPath(spot, 'in');
    trackAnim(animatePath(car, path, CONFIG.driveSpeed, (pos, heading) => {
      car.position.copy(pos); car.position.y = 0; car.rotation.y = heading;
      if (pos.x < CONFIG.gateX + 0.5 && !spotLogic._countedIn) { spotLogic._countedIn = true; state.sensors.passage++; }
    }, () => {
      car.position.copy(spot.center); car.rotation.y = spot.parkRotation; car.position.y = 0;
      spotLogic.incoming = false; spotLogic._countedIn = false;
      spotLogic.status = 'occupied'; spotLogic.car = car; spotLogic.vehicleColor = color; spotLogic.arrivalTime = performance.now();
      state.sensors.presence = 0;
      refresh(); lcdStatus(); bus.emit('toast', { msg: `Véhicule stationné — place #${spotLogic.id + 1}`, type: 'ok' });
    }));
    refresh();
    return true;
  }

  // ---- a vehicle drives OUT ----------------------------------------------
  function carLeaves(spotLogic) {
    if (!spotLogic) {
      const candidates = state.occupiedSpots().filter((s) => !s.outgoing && !s.incoming);
      spotLogic = choice(candidates);
    }
    if (!spotLogic || !spotLogic.car) { parking.lcd.draw(['Aucun véhicule', 'à faire sortir']); return false; }
    if (spotLogic.outgoing) return false;

    const spot = spot3d(spotLogic);
    spotLogic.outgoing = true; spotLogic._countedOut = false;
    const car = spotLogic.car;
    state.sensors.presence = 1;

    const path = buildPath(spot, 'out');
    trackAnim(animatePath(car, path, CONFIG.driveSpeed, (pos, heading) => {
      car.position.copy(pos); car.position.y = 0; car.rotation.y = heading;
      if (pos.x > CONFIG.gateX - 0.5 && !spotLogic._countedOut) { spotLogic._countedOut = true; state.sensors.passage++; }
    }, () => {
      const dur = formatTime(performance.now() - spotLogic.arrivalTime);
      removeCar(car);
      spotLogic.outgoing = false; spotLogic._countedOut = false;
      spotLogic.status = 'free'; spotLogic.car = null; spotLogic.vehicleColor = null; spotLogic.arrivalTime = 0;
      state.sensors.presence = 0;
      refresh(); lcdStatus(); bus.emit('toast', { msg: `Départ — durée: ${dur}`, type: 'info' });
    }));
    refresh();
    return true;
  }

  // ---- RFID ---------------------------------------------------------------
  function scanBadge(role) {
    const known = role === 'subscriber' || role === 'manager';
    state.rfid = { status: known ? 'granted' : 'denied', lastCard: role, role };
    parking.rfid.scan(known ? 'granted' : 'denied');
    bus.emit('rfid-changed', state.rfid);

    if (known) {
      const free = state.counts().free;
      parking.lcd.draw([`Badge ${role === 'manager' ? 'gestionnaire' : 'abonné'}`, `Places libres: ${free}`, 'Ouverture...']);
      audio?.beep(880, 0.08);
      parking.gate.open();
      state.sensors.barrier = 1;
      setTimeout(() => {
        if (state.counts().free > 0) carArrives();
        setTimeout(() => { parking.gate.close(); state.sensors.barrier = 0; lcdStatus(); }, 2600);
      }, 900);
    } else {
      parking.lcd.draw(['Accès refusé', 'Badge inconnu', 'Alerte sécurité']);
      sensors.buzz(); audio?.beep(220, 0.25);
      parking.gate.close();
      state.sensors.barrier = 0;
      setTimeout(() => { if (state.rfid.status === 'denied') { state.rfid.status = 'idle'; bus.emit('rfid-changed', state.rfid); lcdStatus(); } }, 2200);
    }
    refresh();
  }

  // ---- manual spot actions ------------------------------------------------
  function reserveSpot(id) {
    const s = state.spotById(id); if (!s) return;
    if (s.status === 'free' && !s.incoming) { s.status = 'reserved'; bus.emit('toast', { msg: `Place #${s.id + 1} réservée`, type: 'info' }); }
    else if (s.status === 'reserved') { s.status = 'free'; bus.emit('toast', { msg: `Réservation annulée #${s.id + 1}`, type: 'info' }); }
    refresh();
  }
  function freeSpot(id) {
    const s = state.spotById(id); if (!s) return;
    if (s.car && !s.outgoing) { carLeaves(s); }
    else if (s.status === 'reserved') { s.status = 'free'; refresh(); }
  }

  // ---- required TESTS -----------------------------------------------------
  function testFull() {
    const free = state.freeSpots().filter((s) => !s.incoming && !s.outgoing);
    if (!free.length) { bus.emit('toast', { msg: 'Parking déjà plein', type: 'warn' }); parking.lcd.draw(['Déjà plein', 'Libres: 0']); return; }
    for (const s of free) placeCarAt(spot3d(s));
    parking.lcd.draw(['TEST: parking plein', `Libres: 0 / ${state.spots.length}`]);
    bus.emit('toast', { msg: `Test parking plein — ${state.spots.length} places occupées`, type: 'warn' });
    refresh();
  }
  function testFreeSpot() {
    const occ = state.occupiedSpots().filter((s) => !s.outgoing && !s.incoming);
    if (!occ.length) { bus.emit('toast', { msg: 'Aucune place à libérer', type: 'warn' }); return; }
    carLeaves(occ[0]);
    bus.emit('toast', { msg: `Test place libérée — place #${occ[0].id + 1}`, type: 'ok' });
  }
  function testUnknownBadge() { scanBadge('unknown'); }

  // ---- helpers ------------------------------------------------------------
  function refresh() {
    for (const s of parking.spots) parking.setSpotAppearance(s, state.selectedSpot === s.id);
    bus.emit('spots-changed', state.spots);
    bus.emit('counts-changed', state.counts());
  }
  function lcdStatus() {
    const c = state.counts();
    parking.lcd.draw([`Libres: ${c.free}/${c.total}`, `Occupées: ${c.occupied}`, `Réservées: ${c.reserved}`]);
  }

  // ---- sensor generation --------------------------------------------------
  function updateSensors(dt, t) {
    const counts = state.counts();
    const freeRatio = counts.free / counts.total;
    const targetOcc = clamp(freeRatio * 210 + rand(-6, 6), 12, 220);
    state.sensors.occupation = clamp(lerp(state.sensors.occupation || targetOcc, targetOcc, 0.05), 12, 220);
    const dayLux = state.timeOfDay === 'day' ? rand(720, 980) : rand(8, 70);
    state.sensors.light = lerp(state.sensors.light, dayLux, 0.04);
    state.sensors.climate.temp = clamp(
      lerp(state.sensors.climate.temp, 22 + Math.sin(t * 0.05) * 3 + (state.timeOfDay === 'day' ? 2 : -2), 0.02),
      8, 40);
    state.sensors.climate.humidity = clamp(
      lerp(state.sensors.climate.humidity, 48 + Math.cos(t * 0.04) * 8, 0.02), 10, 95);
    state.sensors.barrier = parking.gate.isOpen ? 1 : 0;
    if (state.sensors.presence === 0 && Math.random() < 0.002) {
      state.sensors.presence = 1;
      setTimeout(() => (state.sensors.presence = 0), 800);
    }
  }

  // ---- main update --------------------------------------------------------
  function update(dt) {
    updateSensors(dt, performance.now() / 1000);
    if (auto) {
      autoTimer -= dt;
      if (autoTimer <= 0) {
        autoTimer = rand(2.5, 5.5);
        const c = state.counts();
        if (c.occupied > 0 && (c.free === 0 || Math.random() < 0.45)) carLeaves();
        else if (c.free > 0) carArrives();
      }
    }
    sensorTimer += dt;
    if (sensorTimer > 0.25) { sensorTimer = 0; bus.emit('sensors-changed', state.sensors); }
  }

  function toggleAuto() { auto = !auto; bus.emit('toast', { msg: auto ? 'Mode automatique ACTIVÉ' : 'Mode automatique désactivé', type: 'info' }); return auto; }

  function reset() {
    for (const h of [...animations]) { try { h.cancel(); } catch {} }
    animations.clear();
    for (const c of [...activeCars]) removeCar(c);
    for (const s of state.spots) { s.status = 'free'; s.car = null; s.vehicleColor = null; s.arrivalTime = 0; s.incoming = s.outgoing = false; s._countedIn = s._countedOut = false; }
    state.sensors.passage = 0; state.sensors.presence = 0;
    state.rfid = { status: 'idle', lastCard: null, role: null };
    parking.gate.close(); state.sensors.barrier = 0;
    lcdStatus(); refresh();
    bus.emit('rfid-changed', state.rfid);
  }

  // initial LCD + refresh
  lcdStatus();
  refresh();

  return {
    carArrives, carLeaves, scanBadge, reserveSpot, freeSpot,
    testFull, testFreeSpot, testUnknownBadge,
    toggleAuto, reset, update, refresh, lcdStatus,
    placeCarAt,
    get auto() { return auto; },
  };
}
