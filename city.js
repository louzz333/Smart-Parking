import * as THREE from 'three';
import { createMqttConnection } from './js/mqtt.js';

const $ = id => document.getElementById(id), rnd = (a, b) => a + Math.random() * (b - a);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight); renderer.shadowMap.enabled = true; document.body.prepend(renderer.domElement);
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, .1, 600);
addEventListener('resize', () => { cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });

// sunset sky
const sky = document.createElement('canvas'); sky.width = 2; sky.height = 256;
const sg = sky.getContext('2d'), grad = sg.createLinearGradient(0, 0, 0, 256);
[[0, '#2b2a72'], [.3, '#c2507f'], [.5, '#ffb066'], [1, '#ffd9a0']].forEach(s => grad.addColorStop(...s));
sg.fillStyle = grad; sg.fillRect(0, 0, 2, 256);
scene.background = new THREE.CanvasTexture(sky); scene.background.colorSpace = THREE.SRGBColorSpace;
scene.fog = new THREE.Fog('#e88f7a', 90, 280);
scene.add(new THREE.HemisphereLight('#ffd6c2', '#3a3560', 1.6));
const sun = new THREE.DirectionalLight('#ffb070', 2.4); sun.position.set(-50, 45, 30); sun.castShadow = true;
Object.assign(sun.shadow.camera, { left: -60, right: 60, top: 60, bottom: -60 }); sun.shadow.mapSize.set(2048, 2048); scene.add(sun);

const mat = (c, o) => new THREE.MeshStandardMaterial({ color: c, roughness: .7, ...o });
function box(w, h, d, c, x, y, z, parent = scene, o) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(c, o));
  m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m;
}
// ground, road, sidewalks
box(400, 1, 400, '#8a7a68', 0, -.6, 0); box(58, .1, 40, '#3b3b46', 0, -.05, 0);
box(14, .1, 200, '#2e2e36', 38, -.04, 0); box(2, .3, 200, '#b9ada0', 46, .1, 0);
for (let z = -96; z < 100; z += 8) box(.3, .02, 3.5, '#ffd24a', 38, .03, z);

// city blocks and palm trees
const colors = ['#e8a598', '#8fb8c9', '#f2d0a4', '#a78bb5', '#7fae9f'];
for (let i = 0; i < 90; i++) {
  const a = i / 90 * Math.PI * 2, r = rnd(72, 125), x = Math.cos(a) * r, z = Math.sin(a) * r;
  if (Math.abs(x - 38) < 16) continue;
  const h = rnd(8, 34), w = rnd(7, 13);
  box(w, h, w, colors[i % 5], x, h / 2, z);
  for (let y = 3; y < h - 1; y += 3.4) box(w + .1, 1, w * .75, '#ffe9a8', x, y, z, scene, { emissive: '#c98a3a' });
}
for (let z = -60; z <= 60; z += 15) for (const x of [-34, 48]) {
  box(.5, 7, .5, '#7a5236', x, 3.5, z);
  for (let k = 0; k < 6; k++) { const leaf = box(3.6, .15, .8, '#2f8f5b', x, 7, z); leaf.rotation.set(0, k * Math.PI / 3, -.3); leaf.translateX(1.6); }
}

function car(color) {
  const g = new THREE.Group(), paint = { metalness: .5, roughness: .25 };
  box(2, .55, 4.2, color, 0, .75, 0, g, paint); box(1.8, .6, 2, '#1d2638', 0, 1.3, -.3, g, { metalness: .8, roughness: .1 });
  box(1.7, .12, 1.6, color, 0, 1.65, -.35, g, paint);
  for (const x of [-.65, .65]) { box(.45, .2, .05, '#fff6c0', x, .8, 2.12, g, { emissive: '#ffe98a' }); box(.45, .2, .05, '#f22', x, .8, -2.12, g, { emissive: '#a00' }); }
  for (const x of [-1, 1]) for (const z of [-1.35, 1.35]) {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(.48, .48, .4, 16), mat('#111'));
    w.rotation.z = Math.PI / 2; w.position.set(x, .48, z); w.castShadow = true; g.add(w);
  }
  scene.add(g); return g;
}

// 32 spots: 4 rows of 8
const spots = [];
[-15, -6, 6, 15].forEach(z => { for (let i = 0; i < 8; i++) {
  const x = -24 + i * 5.6;
  for (const dx of [-2.6, 2.6]) box(.12, .02, 5.4, '#eee', x + dx, .02, z);
  const floor = box(4.8, .02, 5, '#fc3', x, .03, z, scene, { transparent: true, opacity: .45 }); floor.visible = false;
  spots.push({ floor, x, z, car: null, reserved: false, pad: box(4.6, .02, .5, '#3f6', x, .02, z + (z > 0 ? 2.8 : -2.8)) });
} });
// fence, barrier, RFID post, LCD sign
for (const z of [-20, 20]) box(58, .9, .4, '#c9c0b4', 0, .45, z);
box(.4, .9, 40, '#c9c0b4', -29, .45, 0); for (const z of [-12.5, 12.5]) box(.4, .9, 15, '#c9c0b4', 29, .45, z);
const arm = new THREE.Group(); arm.position.set(29, 1.2, -5); scene.add(arm);
for (let i = 0; i < 10; i++) box(.25, .25, 1, i % 2 ? '#fff' : '#e8243c', 0, 0, i + .5, arm);
box(.8, 1.4, .8, '#222', 29, .7, -5.5);
const reader = box(.6, 1.8, .6, '#29c', 31, .9, 5.5), buzzer = box(.5, .5, .5, '#222', 29, 1.65, -5.5);
const lcdC = document.createElement('canvas'); lcdC.width = 512; lcdC.height = 160;
const lcdT = new THREE.CanvasTexture(lcdC);
const sign = new THREE.Mesh(new THREE.PlaneGeometry(9, 2.8), new THREE.MeshBasicMaterial({ map: lcdT, side: THREE.DoubleSide }));
sign.position.set(29, 5, 9); sign.rotation.y = Math.PI / 2; scene.add(sign); box(.3, 4, .3, '#222', 29, 2, 9);

const me = car('#ff2e63'); let speed = 0, open = false, openUntil = 0, presence = false, passages = 0, auto = false, msgUntil = 0;
const spawn = () => { me.position.set(36, 0, 0); me.rotation.y = -Math.PI / 2; speed = 0; }; spawn();
const mqtt = createMqttConnection({ onState: () => {}, onAlert: a => say(a.msg || 'Alerte') }); mqtt.connect();

function say(text) { $('msg').textContent = text; $('msg').style.display = 'block'; msgUntil = performance.now() + 2500; }
function beep() { try { const a = new AudioContext(), o = a.createOscillator(); o.connect(a.destination); o.start(); o.stop(a.currentTime + .3); o.onended = () => a.close(); } catch {} buzzer.material.emissive.set('#f00'); setTimeout(() => buzzer.material.emissive.set('#000'), 900); }
const used = s => !!(s.car || s.mine || s.other), isFree = s => !used(s) && !s.reserved;
const taken = () => spots.filter(used).length, free = () => spots.filter(isFree).length;
function badge(known) {
  if (!known || !free()) { open = false; beep(); say(known ? 'Parking plein' : 'Accès refusé : badge inconnu'); mqtt.publishAlert({ msg: known ? 'Parking plein' : 'Badge inconnu' }); return; }
  open = true; openUntil = performance.now() + 8000; say('Accès autorisé'); mqtt.publishRFID('subscriber', 'granted');
}
let entries = 0, exits = 0;
function park(s) { if (s && !used(s)) { s.car = car(colors[Math.random() * 5 | 0]); s.car.position.set(s.x, 0, s.z); ops.push(['park', spots.indexOf(s)]); entries++; passages++; } }
function leave(s) { if (s?.car) { scene.remove(s.car); s.car = null; ops.push(['leave', spots.indexOf(s)]); exits++; passages++; say('Place libérée'); } }
// multiplayer and reservations
const uid = Math.random().toString(36).slice(2, 8), others = {};
let ops = [];
const hue = id => `hsl(${parseInt(id, 36) % 360}, 75%, 55%)`;
const menu = document.createElement('div');
menu.className = 'h'; menu.style.cssText = 'display:none;z-index:2;text-align:center'; document.body.append(menu);
function choose(spot, x = innerWidth / 2 - 80, y = innerHeight / 2) {
  const i = spots.indexOf(spot), own = spot.reserved === uid;
  const button = (label, f) => { const n = document.createElement('button'); n.textContent = label; n.onclick = () => { f(); menu.style.display = 'none'; }; menu.append(n); };
  menu.replaceChildren(`Place ${i + 1} : ${own ? 'réservée par vous' : isFree(spot) ? 'libre' : 'indisponible'}`, document.createElement('br'));
  if (own) button('Annuler ma réservation', () => { spot.reserved = false; ops.push(['unreserve', i]); say('Réservation annulée'); });
  else if (isFree(spot)) button('Réserver', () => {
    if (!isFree(spot)) return say('Place indisponible');
    spots.forEach(o => { if (o.reserved === uid) o.reserved = false; });
    spot.reserved = uid; ops.push(['reserve', i]); say(`Place ${i + 1} réservée`);
  });
  button('Fermer', () => {});
  Object.assign(menu.style, { display: 'block', left: Math.min(x, innerWidth - 270) + 'px', top: Math.max(10, Math.min(y - 100, innerHeight - 110)) + 'px' });
}
let placed = false, online = false;
async function sync() {
  const sent = ops; ops = [];
  try {
    const res = await fetch('sync', { method: 'POST', body: JSON.stringify({ id: uid, ops: sent,
      car: { x: me.position.x, z: me.position.z, a: me.rotation.y, spot: spots.findIndex(s => s.mine), open } }) });
    if (!res.ok) throw 0;
    const d = await res.json();
    online = true;
    if (!placed) { placed = true;
      const rivals = Object.entries(d.players).filter(([id]) => id !== uid).map(([, c]) => c);
      const slot = [[36, 0], [43, 0], [36, 9], [36, -9], [43, 9], [43, -9]].find(([x, z]) => rivals.every(c => Math.hypot(c.x - x, c.z - z) > 4));
      if (slot) me.position.set(slot[0], 0, slot[1]);
    }
    for (const [id, c] of Object.entries(d.players)) if (id !== uid) {
      others[id] ??= { mesh: car(hue(id)) };
      others[id].mesh.position.set(c.x, 0, c.z); others[id].mesh.rotation.y = c.a; others[id].data = c;
    }
    for (const id in others) if (!d.players[id]) { scene.remove(others[id].mesh); delete others[id]; }
    if (!ops.length) spots.forEach((s, i) => {
      s.other = Object.values(others).some(o => o.data.spot === i);
      s.reserved = d.reserved[i] || false;
      const want = d.parked.includes(i);
      if (want && !s.car) { s.car = car(colors[i % 5]); s.car.position.set(s.x, 0, s.z); entries++; }
      if (!want && s.car) { scene.remove(s.car); s.car = null; exits++; }
    });
  } catch { online = false; ops = [...sent, ...ops].slice(-50); }
  setTimeout(sync, 100);
}
const pick = f => { const l = spots.filter(f); return l[Math.random() * l.length | 0]; };

// Real model: simulated clock, one sample = 15 simulated minutes every 3 s
let trees = null, clock = Date.UTC(2026, 0, 5, 8) , hist = [], prediction = null;
fetch('models/rf.json').then(r => r.json()).then(t => trees = t).catch(() => say('Modèle introuvable'));
const avg = a => a.reduce((x, y) => x + y, 0) / a.length;
function sample() {
  clock += 9e5; if (auto) Math.random() < .6 ? park(pick(s => isFree(s))) : leave(pick(s => s.car));
  const now = 32 - taken(); prediction = null;
  if (trees && hist.length >= 5) {
    const f = hist.map(h => h.free), a3 = avg(f.slice(-3)), d = new Date(clock), h = d.getUTCHours(), dow = (d.getUTCDay() + 6) % 7, last2 = hist.slice(-2);
    const x = [now, a3, avg(f.slice(-5)), a3 - avg(f.slice(-4, -1)), Math.sin(h / 24 * 2 * Math.PI), Math.cos(h / 24 * 2 * Math.PI), dow, dow < 5 ? 1 : 0,
      last2.reduce((s, v) => s + v.in, 0), last2.reduce((s, v) => s + v.out, 0)];
    prediction = avg(trees.map(t => { let n = t[0]; while (n[0] >= 0) n = t[x[n[0]] <= n[1] ? n[2] : n[3]]; return n[1]; }));
    mqtt.publishPrediction({ current: now, rf: prediction, persistence: now });
  }
  hist = [...hist.slice(-5), { free: now, in: entries, out: exits }]; entries = exits = 0;
  mqtt.publishTelemetry({ free: now, occupied: taken(), presence, passages, barrierOpen: open });
}
setInterval(sample, 3000);

const actions = {
  'Badge abonné (E)': () => badge(true), 'Badge inconnu (X)': () => badge(false),
  'Entrée': () => { const s = pick(s => isFree(s)); s ? park(s) : say('Parking plein'); },
  'Sortie': () => leave(pick(s => s.car)), 'Parking plein': () => spots.forEach(park),
  'Réserver (R)': () => { const s = spots.filter(s => isFree(s)).sort((a, b) => dist(a) - dist(b))[0]; if (s) choose(s); },
  'Mode auto': () => { auto = !auto; say(auto ? 'Mode auto activé' : 'Mode manuel'); },
  'Réinitialiser': () => { spots.forEach(s => { leave(s); if (s.reserved === uid) { s.reserved = false; ops.push(['unreserve', spots.indexOf(s)]); } }); spawn(); hist = []; entries = exits = passages = 0; }
};
for (const [n, f] of Object.entries(actions)) { const b = document.createElement('button'); b.textContent = n; b.onclick = () => { f(); b.blur(); }; $('bar').append(b); }
const keys = {}, dist = s => Math.hypot(s.x - me.position.x, s.z - me.position.z);
addEventListener('keydown', e => { keys[e.code] = 1; if (e.code.startsWith('Arrow')) e.preventDefault();
  if (e.code === 'KeyE') badge(true); if (e.code === 'KeyX') badge(false); if (e.code === 'KeyR') actions['Réserver (R)'](); });
addEventListener('keyup', e => keys[e.code] = 0);

// click a space, on the round map or in the 3D view, to reserve it (then confirm in the pop-up)
const at = (x, z) => spots.find(s => Math.abs(s.x - x) < 2.8 && Math.abs(s.z - z) < 4);
$('map').onclick = e => { const b = $('map').getBoundingClientRect(), k = 170 / b.width;
  const s = at(((e.clientX - b.left) * k - 75) / 2.2, ((e.clientY - b.top) * k - 85) / 2.2); if (s) choose(s, e.clientX, e.clientY); };
$('map').style.cursor = 'pointer';
const ray = new THREE.Raycaster(), ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hitPoint = new THREE.Vector3();
renderer.domElement.addEventListener('click', e => {
  ray.setFromCamera(new THREE.Vector2(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2), cam);
  if (ray.ray.intersectPlane(ground, hitPoint)) { const s = at(hitPoint.x, hitPoint.z); if (s) choose(s, e.clientX, e.clientY); }
});
sync();
const map = $('map').getContext('2d'), timer = new THREE.Clock(); let hud = 0;
cam.position.set(58, 12, 14);
renderer.setAnimationLoop(() => {
  const dt = Math.min(timer.getDelta(), .05), t = performance.now();
  const gas = (keys.KeyW || keys.KeyZ || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0);
  const turn = (keys.KeyA || keys.KeyQ || keys.ArrowLeft ? 1 : 0) - (keys.KeyD || keys.ArrowRight ? 1 : 0);
  speed = THREE.MathUtils.clamp((speed + gas * 18 * dt) * (gas ? 1 : .95), -6, 14);
  me.rotation.y += turn * dt * 2 * Math.min(1, Math.abs(speed) / 5) * Math.sign(speed);
  const old = me.position.clone(); me.translateZ(speed * dt);
  const p = me.position, crossing = (old.x - 29) * (p.x - 29) <= 0 && old.x !== p.x;
  const hit = (crossing && (Math.abs(p.z) > 5 || !open)) || Math.abs(p.z) > 19 && p.x < 29 || p.x < -28 || p.x > 45 || Math.abs(p.z) > 90 || spots.some(s => s.car && Math.abs(s.x - p.x) < 2.1 && Math.abs(s.z - p.z) < 3);
  if (hit) { p.copy(old); speed = 0; } else if (crossing) passages++;
  // occupancy sensor: a stopped car is detected, a car that drives off frees the spot
  for (const s of spots) {
    const over = !s.car && !s.other && (!s.reserved || s.reserved === uid) && Math.abs(s.x - p.x) < 2.4 && Math.abs(s.z - p.z) < 3;
    if (over && !s.mine && Math.abs(speed) < .5) { s.mine = true; s.reserved = false; entries++; say('Place occupée'); }
    else if (!over && s.mine) { s.mine = false; exits++; say('Place libérée'); }
  }
  presence = Math.hypot(p.x - 30, p.z) < 10;
  if (open && t > openUntil && !presence) open = false;
  arm.rotation.x += ((open || Object.values(others).some(o => o.data.open) ? -1.45 : 0) - arm.rotation.x) * .1;
  spots.forEach(s => s.pad.material.color.set(used(s) ? '#f33' : s.reserved ? (s.reserved === uid ? '#3cf' : '#fc3') : '#3f6'));
  spots.forEach(s => { s.floor.visible = !!s.reserved; s.floor.material.color.set(s.reserved === uid ? '#3cf' : '#fc3'); });
  const back = new THREE.Vector3(0, 5, -11).applyQuaternion(me.quaternion).add(p);
  cam.position.lerp(back, 1 - Math.pow(.02, dt)); cam.lookAt(p.x, 2, p.z);
  if (t > msgUntil) $('msg').style.display = 'none';
  if ((hud += dt) > .2) {
    hud = 0;
    $('free').textContent = `${free()} / 32 libres`;
    $('players').textContent = online ? `Joueurs connectés : ${Object.keys(others).length + 1}` : 'Multijoueur hors ligne : lancez python server.py';
    $('ml').textContent = prediction == null ? 'Prévision +30 min : indisponible (historique insuffisant)' : `Prévision +30 min : ${Math.round(prediction)} places (Random Forest)`;
    const d = new Date(clock);
    $('data').textContent = `${online ? `Multijoueur : ${Object.keys(others).length + 1} joueur(s)` : 'HORS LIGNE : lancez server.py'}\nHeure simulée ${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}\nUltrason : ${Math.min(400, dist(spots[0]) * 100 | 0)} cm\nPassages IR : ${passages}\nPrésence PIR : ${presence ? 'oui' : 'non'}\nLumière : 620 lux\nDHT22 : 24.5 °C, 55 %\nContact barrière : ${open ? 'ouvert' : 'fermé'}\nCloud : ${mqtt.status()}\n\nZQSD / flèches : conduire\nArrêtez-vous sur une place pour la prendre\nDonnées simulées`;
    lcdC.getContext('2d').fillStyle = '#063'; const l = lcdC.getContext('2d'); l.fillRect(0, 0, 512, 160); l.fillStyle = '#bfd'; l.font = 'bold 56px monospace'; l.fillText(`LIBRES ${free()}/32`, 40, 70); l.fillText(open ? 'BIENVENUE' : 'BADGE SVP', 40, 135); lcdT.needsUpdate = true;
    map.fillStyle = '#2b2b36'; map.fillRect(0, 0, 170, 170);
    spots.forEach(s => { map.fillStyle = used(s) ? '#f33' : s.reserved ? (s.reserved === uid ? '#3cf' : '#fc3') : '#3f6'; map.fillRect(75 + s.x * 2.2 - 4, 85 + s.z * 2.2 - 5, 8, 10); });
    Object.entries(others).forEach(([id, o]) => { map.fillStyle = hue(id); map.fillRect(75 + o.data.x * 2.2 - 4, 85 + o.data.z * 2.2 - 4, 8, 8); });
    map.fillStyle = '#fff'; map.beginPath(); map.arc(75 + p.x * 2.2, 85 + p.z * 2.2, 5, 0, 7); map.fill();
  }
  renderer.render(scene, cam);
});
