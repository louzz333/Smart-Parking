// ============================================================================
//  Smart Parking — bootstrap: renderer, camera, controls, wiring, loop.
// ============================================================================

import * as THREE from 'three';
import { OrbitControls } from './vendor/jsm/controls/OrbitControls.js';
import { CONFIG, TOTAL_SPOTS } from './js/config.js';
import { state, bus } from './js/state.js';
import { createLighting } from './js/lighting.js';
import { createParking } from './js/parking.js';
import { createSensors } from './js/sensors.js';
import { createSimulation } from './js/simulation.js';
import { createML } from './js/ml.js';
import { createAudio } from './js/audio.js';
import { createMqttConnection } from './js/mqtt.js';
import { formatTime } from './js/utils.js';

// ---------- Renderer / scene / camera ----------
const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

const scene = new THREE.Scene();
scene.background = new THREE.Color(CONFIG.colors.skyDay);
scene.fog = new THREE.Fog(CONFIG.colors.fogDay, 55, 130);

const camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.1, 400);
camera.position.set(30, 34, 58);

const controls = new OrbitControls(camera, canvas);
controls.target.set(0, 0, 0);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.minDistance = 14;
controls.maxDistance = 160;
controls.maxPolarAngle = Math.PI / 2.15;
controls.update();

// ---------- Build world ----------
const lighting = createLighting(scene);
const parking = createParking(scene);
const sensors = createSensors(scene);
const audio = createAudio();

// Optional local config (gitignored). Overrides js/mqtt-config.js template.
async function loadLocalMqttConfig() {
  return new Promise((resolve) => {
    const s = document.createElement('script');
    s.src = 'js/mqtt-config.local.js';
    s.onload = resolve;
    s.onerror = resolve;
    document.head.appendChild(s);
  });
}

const sim = createSimulation({ scene, parking, sensors, audio });
const ml = createML();

// --- MQTT / HiveMQ Cloud (optional — requires js/mqtt-config.js credentials)
const brokerPill = document.getElementById('brokerPill');
function setBrokerPill(s) {
  if (!brokerPill) return;
  const map = {
    'not-configured': ['non configuré', '⟁ Cloud : non configuré'],
    connecting: ['connecting', '⟁ Cloud : connexion…'],
    connected: ['connected', '⟁ Cloud : connecté ✅'],
    disconnected: ['disconnected', '⟁ Cloud : déconnecté ❌'],
    error: ['error', '⟁ Cloud : erreur ❌'],
  };
  const [cls, label] = map[s] || ['', '?'];
  brokerPill.className = 'db-pill ' + cls;
  brokerPill.textContent = label;
}
function onState(s) { setBrokerPill(s); }
function onAlertFromCloud(a) {
  if (a && a.msg) toast(`Alerte cloud : ${a.msg}`, 'warn');
}
let mqttClient = null;
loadLocalMqttConfig().then(() => {
  mqttClient = createMqttConnection({ onState, onPrediction: () => {}, onAlert: onAlertFromCloud });
  mqttClient.connect();
});
function publishTelemetry() {
  if (!mqttClient || !mqttClient.isConnected()) return;
  const c = state.counts();
  mqttClient.publishTelemetry({
    free: c.free, occupied: c.occupied, reserved: c.reserved, total: c.total,
    occupation: Math.round(state.sensors.occupation), light: Math.round(state.sensors.light),
    temp: Number(state.sensors.climate.temp.toFixed(1)), humidity: Math.round(state.sensors.climate.humidity),
  });
}
let lastTelemetry = 0;
function throttledTelemetry() {
  const now = Date.now();
  if (now - lastTelemetry < 1500) return;
  lastTelemetry = now;
  publishTelemetry();
}

// ---------- Interaction ----------
let selected = null;

const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
function pick(e) {
  const rect = canvas.getBoundingClientRect();
  pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  const pickables = [];
  for (const s of parking.spots) pickables.push(s.pad);
  const hits = raycaster.intersectObjects(pickables, false);
  if (hits.length) {
    const pad = hits[0].object;
    const spot = parking.spots.find((s) => s.pad === pad);
    if (spot) {
      const logic = spot.state;
      selectSpot(spot.id);
    }
  }
}
canvas.addEventListener('click', pick);

function selectSpot(id) {
  selected = id;
  state.selectedSpot = id;
  for (const s of parking.spots) parking.setSpotAppearance(s, s.id === id);
  const s = parking.spots[id];
  const logic = s.state;
  const c = state.counts();
  bus.emit('spot-selected', { spot: s, logic });
  toast(`Place #${id + 1} — ${statusLabel(logic)}`, 'info', 1800);
  refreshSpotPanel(s, logic);
}
function statusLabel(logic) {
  if (logic.status === 'occupied') return 'Occupée';
  if (logic.status === 'reserved') return 'Réservée';
  if (logic.incoming) return 'Occupation imminente';
  return 'Libre';
}

// ---------- HUD ----------
const $ = (id) => document.getElementById(id);
const hud = {
  stats: $('hudStats'),
  sensorList: $('sensorList'),
  rfidStatus: $('rfidStatus'),
  mlCurrent: $('mlCurrent'),
  mlPersistence: $('mlPersistence'),
  mlRF: $('mlRF'),
  mlMae: $('mlMae'),
  mlRmse: $('mlRmse'),
  mlMaePersist: $('mlMaePersist'),
  mlRmsePersist: $('mlRmsePersist'),
  mlGain: $('mlGain'),
  mlHistory: $('mlHistory'),
  toastStack: $('toastStack'),
  spotPanel: $('spotPanel'),
  spotTitle: $('spotTitle'),
  spotBody: $('spotBody'),
};

function renderStats() {
  const c = state.counts();
  hud.stats.innerHTML = `
    <div class="stat-chip free"><div class="num">${c.free}</div><div class="lbl">Libres</div></div>
    <div class="stat-chip occ"><div class="num">${c.occupied}</div><div class="lbl">Occupées</div></div>
    <div class="stat-chip res"><div class="num">${c.reserved}</div><div class="lbl">Réservées</div></div>
    <div class="stat-chip"><div class="num">${c.total}</div><div class="lbl">Total</div></div>
  `;
}
bus.on('counts-changed', () => { renderStats(); throttledTelemetry(); });
bus.on('prediction-changed', (p) => { mqttClient?.publishPrediction(p); });
bus.on('spots-changed', () => {
  renderStats();
  if (selected != null) { const s = parking.spots[selected]; if (s) refreshSpotPanel(s, s.state); }
});

function renderSensors() {
  const s = state.sensors;
  const rows = [
    ['HC-SR04', `${Math.round(s.occupation)} cm`, '0x2980ff'],
    ['IR passage', `${s.passage}`, '0x8e44ad'],
    ['PIR présence', s.presence ? 'OUI' : 'non', '0xe67e22'],
    ['LDR lumière', `${Math.round(s.light)} lx`, '0xf1c40f'],
    ['DHT22', `${s.climate.temp.toFixed(1)} °C · ${Math.round(s.climate.humidity)}%`, '0x1abc9c'],
    ['Contact barrière', s.barrier ? 'OUVRTE' : 'ferme', '0x95a5a6'],
  ];
  hud.sensorList.innerHTML = rows.map(([n, v, col]) => `
    <li><span class="s-name"><span class="s-dot" style="background:#${col}; box-shadow:0 0 6px #${col}"></span>${n}</span><span class="s-val">${v}</span></li>
  `).join('');
}
bus.on('sensors-changed', () => { renderSensors(); throttledTelemetry(); });

function renderPrediction() {
  const p = state.prediction;
  hud.mlCurrent.textContent = `${Math.round(p.current)}`;
  hud.mlPersistence.textContent = `${Math.round(p.persistence)}`;
  hud.mlRF.textContent = `${Math.round(p.rf)}`;
  hud.mlMae.textContent = p.mae ? p.mae.toFixed(2) : '—';
  hud.mlRmse.textContent = p.rmse ? p.rmse.toFixed(2) : '—';
  if (hud.mlMaePersist) hud.mlMaePersist.textContent = p.maePersist ? p.maePersist.toFixed(2) : '—';
  if (hud.mlRmsePersist) hud.mlRmsePersist.textContent = p.rmsePersist ? p.rmsePersist.toFixed(2) : '—';
  const gain = (p.maePersist && p.mae) ? Math.max(0, Math.round((1 - p.mae / p.maePersist) * 100)) : null;
  if (hud.mlGain) hud.mlGain.textContent = gain == null ? '—' : `-${gain} % vs persistance`;
  hud.mlHistory.innerHTML = (p.history || []).slice(-18).map((v) => `<div class="bar" title="${v} libres" style="height:${(v / TOTAL_SPOTS) * 100}%"></div>`).join('');
}
bus.on('prediction-changed', renderPrediction);

function renderRFID() {
  const r = state.rfid;
  const el = hud.rfidStatus;
  el.className = 'rfid-status ' + (r.status === 'granted' ? 'granted' : r.status === 'denied' ? 'denied' : 'idle');
  if (r.status === 'granted') el.textContent = `✓ ${r.role === 'manager' ? 'Gestionnaire' : 'Abonné'} — accès autorisé`;
  else if (r.status === 'denied') el.textContent = `✗ Badge inconnu — accès refusé`;
  else el.textContent = 'En attente de badge…';
}
bus.on('rfid-changed', (r) => {
  renderRFID();
  if (r && r.status === 'denied') mqttClient?.publishAlert({ msg: 'Badge inconnu', role: r.role || 'unknown' });
  if (r && r.status === 'granted') mqttClient?.publishRFID(r.role, 'granted');
});

function refreshSpotPanel(spot3, logic) {
  if (selected == null) { hud.spotPanel.classList.remove('visible'); return; }
  const c = state.counts();
  hud.spotTitle.textContent = `Place #${spot3.id + 1} — ${spot3.bank === 'A' ? 'Rangée A' : 'Rangée B'}`;
  const arrived = logic.car ? ` · durée ${formatTime(performance.now() - logic.arrivalTime)}` : '';
  hud.spotBody.textContent = `${statusLabel(logic)} · ${c.free} libres · ${c.occupied} occupées${arrived}`;
  const reserveBtn = $('btnReserve'), freeBtn = $('btnFree');
  if (logic.status === 'free') { reserveBtn.textContent = 'Réserver'; reserveBtn.style.display = ''; freeBtn.style.display = 'none'; }
  else if (logic.status === 'reserved') { reserveBtn.textContent = 'Annuler réserv.'; reserveBtn.style.display = ''; freeBtn.style.display = 'none'; }
  else { reserveBtn.style.display = 'none'; freeBtn.style.display = ''; freeBtn.textContent = 'Faire partir'; }
  hud.spotPanel.classList.add('visible');
}

function toast(msg, type = 'info', duration = 2600) {
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.textContent = msg;
  hud.toastStack.appendChild(el);
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 420); }, duration);
}
bus.on('toast', ({ msg, type }) => toast(msg, type));

// Clicking elsewhere or pressing Escape clears selection
canvas.addEventListener('pointerdown', (e) => {
  if (e.button === 2) return;
  // only clear on right-drag? keep simple: record
});
window.addEventListener('keydown', (e) => { if (e.key === 'Escape') { selected = null; state.selectedSpot = null; hud.spotPanel.classList.remove('visible'); parking.spots.forEach((s) => parking.setSpotAppearance(s, false)); } });

// ---------- Buttons ----------
function ensureAudio() { audio.enable(); }
$('btnCarIn').addEventListener('click', () => { ensureAudio(); sim.carArrives(); });
$('btnCarOut').addEventListener('click', () => { ensureAudio(); sim.carLeaves(); });
$('btnAuto').addEventListener('click', () => { ensureAudio(); const a = sim.toggleAuto(); $('btnAuto').textContent = a ? 'Auto : ON' : 'Mode auto'; });
$('btnReset').addEventListener('click', () => { selected = null; state.selectedSpot = null; hud.spotPanel.classList.remove('visible'); sim.reset(); });
$('btnDay').addEventListener('click', () => setTimeOfDay('day'));
$('btnNight').addEventListener('click', () => setTimeOfDay('night'));
function setTimeOfDay(mode) {
  state.timeOfDay = mode;
  lighting.setMode(mode);
  bus.emit('toast', { msg: mode === 'day' ? 'Mode jour activé' : 'Mode nuit activé', type: 'info' });
}

$('btnSubscriber').addEventListener('click', () => { ensureAudio(); sim.scanBadge('subscriber'); });
$('btnManager').addEventListener('click', () => { ensureAudio(); sim.scanBadge('manager'); });
$('btnUnknown').addEventListener('click', () => { ensureAudio(); sim.scanBadge('unknown'); });

$('btnTestFull').addEventListener('click', () => { ensureAudio(); sim.testFull(); });
$('btnTestFree').addEventListener('click', () => { ensureAudio(); sim.testFreeSpot(); });
$('btnTestUnknown').addEventListener('click', () => { ensureAudio(); sim.testUnknownBadge(); });

$('btnReserve').addEventListener('click', () => { if (selected != null) { toggleReserve(selected); } });
$('btnFree').addEventListener('click', () => { if (selected != null) sim.freeSpot(selected); });
function toggleReserve(id) { sim.reserveSpot(id); const s = parking.spots[id]; refreshSpotPanel(s, s.state); }

// ---------- Lightweight UI: dock / drawer toggles ----------
function bindToggle(btnId, panelId, attr) {
  const btn = document.getElementById(btnId);
  const panel = document.getElementById(panelId);
  if (!btn || !panel) return;
  btn.addEventListener('click', () => {
    const willShow = panel.hasAttribute(attr);
    if (willShow) { panel.removeAttribute(attr); btn.classList.add('active'); }
    else { panel.setAttribute(attr, ''); btn.classList.remove('active'); }
  });
}
bindToggle('btnMore', 'dockSecondary', 'hidden');
bindToggle('btnInfo', 'infoDrawer', 'hidden');
const infoClose = document.getElementById('btnInfoClose');
if (infoClose) infoClose.addEventListener('click', () => {
  const d = document.getElementById('infoDrawer');
  if (d) d.setAttribute('hidden', '');
  const b = document.getElementById('btnInfo');
  if (b) b.classList.remove('active');
});

// ---------- Loop ----------
const clock = new THREE.Clock();
function tick() {
  requestAnimationFrame(tick);
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;

  lighting.update(dt);
  parking.update(dt, t);
  sim.update(dt);
  sensors.update(state.sensors, dt, t);
  controls.update();
  renderer.render(scene, camera);
}
tick();

renderStats(); renderSensors(); renderPrediction(); renderRFID();

// ---------- Resize ----------
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// ---------- Boot toast ----------
setTimeout(() => toast('Smart Parking prêt — choisissez un bouton ou cliquez une place', 'info', 3200), 400);
