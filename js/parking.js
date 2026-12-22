// ============================================================================
//  Builds the 3D parking lot: slab, painted slots, perimeter, gate/barrier,
//  RFID reader, LCD sign and the control cabinet with a rotating beacon.
// ============================================================================

import * as THREE from 'three';
import { CONFIG } from './config.js';
import { makeTextSprite, lerp, clamp } from './utils.js';
import { state } from './state.js';

const C = CONFIG.colors;

function statusColor(status) {
  return status === 'free' ? C.free : status === 'occupied' ? C.occupied : C.reserved;
}

// A simple, lightweight supermarket placed behind the lot so the scene looks
// like a real-life car park next to a shop. Built from a few primitives only.
function buildSupermarket(scene) {
  const m = new THREE.Group();
  const wall = new THREE.MeshStandardMaterial({ color: 0xece4d2, roughness: 0.95 });
  const trim = new THREE.MeshStandardMaterial({ color: 0xcf3a2e, roughness: 0.7 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x18324a, roughness: 0.2, metalness: 0.3, emissive: 0x0a1a2a, emissiveIntensity: 0.45 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x8b929a, roughness: 0.9 });
  const mullMat = new THREE.MeshStandardMaterial({ color: 0xb8b0a0 });

  const W = 48, H = 11, D = 14, z0 = -32;
  const body = new THREE.Mesh(new THREE.BoxGeometry(W, H, D), wall);
  body.position.set(0, H / 2, z0); body.castShadow = true; body.receiveShadow = true; m.add(body);

  const roof = new THREE.Mesh(new THREE.BoxGeometry(W + 1.4, 0.9, D + 1.4), roofMat);
  roof.position.set(0, H + 0.45, z0); m.add(roof);

  // Storefront glass band on the +Z (lot-facing) side
  const fz = z0 + D / 2 + 0.05;
  const front = new THREE.Mesh(new THREE.BoxGeometry(W - 3, 4.6, 0.3), glass);
  front.position.set(0, 3.0, fz); m.add(front);

  // Window mullions
  for (let x = -W / 2 + 2.6; x <= W / 2 - 2.6; x += 2.8) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.2, 4.6, 0.34), mullMat);
    bar.position.set(x, 3.0, fz); m.add(bar);
  }
  // Entrance doors (centre)
  const doorMat = new THREE.MeshStandardMaterial({ color: 0x0d2030, emissive: 0x12354f, emissiveIntensity: 0.5, roughness: 0.2 });
  for (const dx of [-1.6, 1.6]) {
    const door = new THREE.Mesh(new THREE.BoxGeometry(2.4, 4.8, 0.35), doorMat);
    door.position.set(dx, 2.5, fz); m.add(door);
  }
  // Red/white striped awning
  const awning = new THREE.Mesh(new THREE.BoxGeometry(W - 2, 0.5, 2.4), trim);
  awning.position.set(0, 5.8, fz + 1.1); m.add(awning);
  for (let x = -W / 2 + 2.2; x < W / 2 - 2.2; x += 2.6) {
    const st = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.52, 2.45), new THREE.MeshStandardMaterial({ color: 0xffffff }));
    st.position.set(x, 5.8, fz + 1.1); m.add(st);
  }
  // Rooftop sign
  const sign = makeTextSprite('SUPERMARCHÉ', {
    font: '800 64px ui-sans-serif, system-ui, sans-serif', color: '#0a1622',
    bg: '#00d2ff', border: '#ffffff', scale: 2.6, pad: 38,
  });
  sign.position.set(0, H + 3.2, fz); m.add(sign);

  // A few trees for a lived-in look
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b4a2b, roughness: 1 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x2e7d4f, roughness: 1 });
  const treePos = [[-W / 2 - 5, z0 + 3], [W / 2 + 5, z0 + 3], [-W / 2 - 5, z0 - 4], [W / 2 + 5, z0 - 4]];
  for (const [tx, tz] of treePos) {
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.55, 3, 8), trunkMat);
    trunk.position.set(tx, 1.5, tz); trunk.castShadow = true; m.add(trunk);
    const leaves = new THREE.Mesh(new THREE.IcosahedronGeometry(2.3, 0), leafMat);
    leaves.position.set(tx, 4.4, tz); leaves.castShadow = true; m.add(leaves);
  }
  // A small "P" totem near the entrance road for realism
  const totem = new THREE.Mesh(new THREE.BoxGeometry(1.4, 3.2, 0.4), new THREE.MeshStandardMaterial({ color: 0x0a1622 }));
  totem.position.set(CONFIG.gateX + 6, 1.6, -10); totem.castShadow = true; m.add(totem);
  const pSign = makeTextSprite('P', { font: '800 80px ui-sans-serif, system-ui, sans-serif', color: '#ffffff', bg: '#1f8b4c', border: '#ffffff', scale: 1.1, pad: 18 });
  pSign.position.set(CONFIG.gateX + 6, 1.6, -9.78); m.add(pSign);

  scene.add(m);
}

export function createParking(scene) {
  const group = new THREE.Group();
  scene.add(group);

  // --- Ground context (grass + surrounding pavement) ----------------------
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(240, 200),
    new THREE.MeshStandardMaterial({ color: 0x223028, roughness: 1 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.13;
  ground.receiveShadow = true;
  scene.add(ground);

  // A light pavement apron around the lot so it reads as a real car park
  const apron = new THREE.Mesh(
    new THREE.PlaneGeometry(
      (CONFIG.floorMaxX - CONFIG.floorMinX) + 14,
      (CONFIG.floorMaxZ - CONFIG.floorMinZ) + 14
    ),
    new THREE.MeshStandardMaterial({ color: 0x39404a, roughness: 1 })
  );
  apron.rotation.x = -Math.PI / 2;
  apron.position.set((CONFIG.floorMinX + CONFIG.floorMaxX) / 2, -0.11, (CONFIG.floorMinZ + CONFIG.floorMaxZ) / 2);
  apron.receiveShadow = true;
  scene.add(apron);

  // --- Supermarket behind the lot (real-life context) --------------------
  buildSupermarket(scene);

  // --- Lot slab -----------------------------------------------------------
  const lotW = CONFIG.floorMaxX - CONFIG.floorMinX;
  const lotD = CONFIG.floorMaxZ - CONFIG.floorMinZ;
  const slab = new THREE.Mesh(
    new THREE.BoxGeometry(lotW, 0.4, lotD),
    new THREE.MeshStandardMaterial({ color: C.asphalt, roughness: 0.95, metalness: 0.0 })
  );
  slab.position.set((CONFIG.floorMinX + CONFIG.floorMaxX) / 2, -0.2, (CONFIG.floorMinZ + CONFIG.floorMaxZ) / 2);
  slab.receiveShadow = true;
  group.add(slab);

  // --- Spots --------------------------------------------------------------
  const spots = [];
  const lineMat = new THREE.MeshStandardMaterial({ color: C.line, emissive: 0x222222, emissiveIntensity: 0.15, roughness: 0.6 });

  for (let r = 0; r < CONFIG.rows; r++) {
    for (let c = 0; c < CONFIG.columns; c++) {
      const x = CONFIG.columnX[c];
      const z = CONFIG.rowZ[r];
      const bank = r < 2 ? 'A' : 'B';
      const parkRotation = bank === 'A' ? 0 : Math.PI;

      const spotGroup = new THREE.Group();
      spotGroup.position.set(x, 0, z);
      group.add(spotGroup);

      // colored pad
      const padMat = new THREE.MeshStandardMaterial({
        color: statusColor('free'), emissive: statusColor('free'), emissiveIntensity: 0.55,
        transparent: true, opacity: 0.5, roughness: 0.8, side: THREE.DoubleSide,
      });
      const pad = new THREE.Mesh(new THREE.PlaneGeometry(CONFIG.spotWidth, CONFIG.spotDepth), padMat);
      pad.rotation.x = -Math.PI / 2;
      pad.position.y = 0.03;
      pad.receiveShadow = true;
      spotGroup.add(pad);

      // painted border (4 thin boxes)
      const bw = 0.12, bl = CONFIG.spotWidth, bd = CONFIG.spotDepth;
      const border = new THREE.Group();
      const addBar = (w, d, px, pz) => {
        const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.06, d), lineMat);
        m.position.set(px, 0.05, pz); m.receiveShadow = true; border.add(m);
      };
      addBar(bl, bw, 0, bd / 2); addBar(bl, bw, 0, -bd / 2);
      addBar(bw, bd, bl / 2, 0); addBar(bw, bd, -bl / 2, 0);
      spotGroup.add(border);

      // number label near the aisle side
      const headZ = bank === 'A' ? -bd / 2 - 0.35 : bd / 2 + 0.35;
      const num = makeTextSprite(String(r * CONFIG.columns + c + 1), {
        font: '700 38px ui-sans-serif, system-ui, sans-serif', color: '#eef6ff',
        bg: 'rgba(8,16,28,0.55)', border: 'rgba(0,210,255,0.35)', scale: 0.85, pad: 18,
      });
      num.position.set(0, 0.42, headZ);
      spotGroup.add(num);

      const logical = state.spots[r * CONFIG.columns + c];
      spots.push({
        id: r * CONFIG.columns + c, row: r, col: c, bank, parkRotation,
        center: new THREE.Vector3(x, 0, z),
        group: spotGroup, pad, padMat, numberSprite: num,
        state: logical,
      });
    }
  }

  // --- Perimeter curbs (gap left at the east entrance) ---------------------
  const curbMat = new THREE.MeshStandardMaterial({ color: C.curb, roughness: 0.9 });
  const curbH = 0.5;
  const addCurb = (w, d, x, z) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, curbH, d), curbMat);
    m.position.set(x, curbH / 2, z); m.castShadow = true; m.receiveShadow = true; group.add(m);
  };
  const fx0 = CONFIG.floorMinX, fx1 = CONFIG.floorMaxX, fz0 = CONFIG.floorMinZ, fz1 = CONFIG.floorMaxZ;
  const gateGap = CONFIG.gateGapZ + 0.8;
  addCurb(lotW, 0.4, (fx0 + fx1) / 2, fz0);            // north
  addCurb(lotW, 0.4, (fx0 + fx1) / 2, fz1);            // south
  addCurb(0.4, lotD, fx0, (fz0 + fz1) / 2);            // west
  // east split by the entrance gap
  const segD = (fz1 - fz0 - 2 * gateGap) / 2;
  addCurb(0.4, segD, fx1, fz0 + segD / 2);   // south segment
  addCurb(0.4, segD, fx1, fz1 - segD / 2);   // north segment

  // --- Entrance road ------------------------------------------------------
  const road = new THREE.Mesh(
    new THREE.PlaneGeometry(10, gateGap * 2 + 1),
    new THREE.MeshStandardMaterial({ color: 0x20242a, roughness: 1 })
  );
  road.rotation.x = -Math.PI / 2; road.position.set(CONFIG.gateX + 4.5, -0.11, 0);
  road.receiveShadow = true; group.add(road);

  // --- Gate / barrier -----------------------------------------------------
  const gate = new THREE.Group();
  gate.position.set(CONFIG.gateX, 0, 0);
  group.add(gate);

  const postMat = new THREE.MeshStandardMaterial({ color: 0xf4c20d, roughness: 0.5, metalness: 0.3 });
  const postGeo = new THREE.CylinderGeometry(0.22, 0.22, 2.6, 16);
  const postA = new THREE.Mesh(postGeo, postMat); postA.position.set(0, 1.3, CONFIG.gateGapZ); postA.castShadow = true;
  const postB = new THREE.Mesh(postGeo, postMat); postB.position.set(0, 1.3, -CONFIG.gateGapZ); postB.castShadow = true;
  gate.add(postA, postB);

  // boom arm pivots at the +Z post top
  const armLen = CONFIG.gateGapZ * 2 + 0.6;
  const armPivot = new THREE.Group();
  armPivot.position.set(0, 2.3, CONFIG.gateGapZ);
  gate.add(armPivot);
  const arm = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.18, armLen),
    new THREE.MeshStandardMaterial({ color: 0xe74c3c, roughness: 0.5 })
  );
  arm.position.set(0, 0, -armLen / 2);
  arm.castShadow = true;
  // white stripes on the arm
  for (let i = 0; i < 6; i++) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.5), new THREE.MeshStandardMaterial({ color: 0xffffff }));
    s.position.set(0, 0, -0.6 - i * (armLen / 6));
    arm.add(s);
  }
  armPivot.add(arm);
  const housing = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.6, 0.6), new THREE.MeshStandardMaterial({ color: 0x2c3038 }));
  housing.position.set(0, 2.3, CONFIG.gateGapZ); gate.add(housing);

  // gate open/close state (animated)
  let gateTarget = 0; // 0 closed, 1 open
  let gateOpen = 0;
  function updateGate(dt) {
    gateOpen = lerp(gateOpen, gateTarget, clamp(dt * 3.0, 0, 1));
    armPivot.rotation.x = Math.PI / 2 * gateOpen;
  }

  // --- Control cabinet + rotating beacon ---------------------------------
  const cabinet = new THREE.Group();
  cabinet.position.set(CONFIG.gateX - 1.2, 0, CONFIG.gateGapZ + 1.0);
  group.add(cabinet);
  const cabBody = new THREE.Mesh(
    new THREE.BoxGeometry(1.0, 1.6, 0.6),
    new THREE.MeshStandardMaterial({ color: 0x34404d, roughness: 0.6, metalness: 0.2 })
  );
  cabBody.position.y = 0.8; cabBody.castShadow = true; cabinet.add(cabBody);
  const beaconMat = new THREE.MeshStandardMaterial({ color: 0x113355, emissive: 0x00d2ff, emissiveIntensity: 1.2 });
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 12), beaconMat);
  beacon.position.y = 1.75; cabinet.add(beacon);

  // --- RFID reader + card -------------------------------------------------
  const rfid = new THREE.Group();
  rfid.position.set(CONFIG.gateX + 0.6, 0, 0);
  group.add(rfid);
  const reader = new THREE.Mesh(
    new THREE.BoxGeometry(0.5, 1.2, 0.3),
    new THREE.MeshStandardMaterial({ color: 0x1f6f4a, roughness: 0.5 })
  );
  reader.position.y = 0.6; reader.castShadow = true; rfid.add(reader);
  const slot = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.1, 0.1), new THREE.MeshStandardMaterial({ color: 0x0a0a0a }));
  slot.position.set(0, 0.9, 0); rfid.add(slot);
  const readerLed = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 8),
    new THREE.MeshStandardMaterial({ color: 0x222222, emissive: 0x444444, emissiveIntensity: 1 }));
  readerLed.position.set(0, 1.25, 0.16); rfid.add(readerLed);

  const card = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.02, 0.26),
    new THREE.MeshStandardMaterial({ color: 0x9b59b6, emissive: 0x3a1f4d, emissiveIntensity: 0.4 })
  );
  card.position.set(0, 0.9, 0.9); card.visible = false; rfid.add(card);
  let cardAnim = 0; // 0 hidden, 1 inserted
  let cardTarget = 0;

  // --- LCD sign -----------------------------------------------------------
  const lcdCanvas = document.createElement('canvas');
  lcdCanvas.width = 512; lcdCanvas.height = 160;
  const lcdCtx = lcdCanvas.getContext('2d');
  const lcdTex = new THREE.CanvasTexture(lcdCanvas);
  lcdTex.colorSpace = THREE.SRGBColorSpace;
  const lcd = new THREE.Mesh(
    new THREE.PlaneGeometry(3.4, 1.05),
    new THREE.MeshBasicMaterial({ map: lcdTex })
  );
  lcd.position.set(CONFIG.gateX - 0.35, 3.0, 0);
  lcd.rotation.y = -Math.PI / 2;
  group.add(lcd);
  const lcdPost = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 3.0, 10),
    new THREE.MeshStandardMaterial({ color: 0x2c3038 }));
  lcdPost.position.set(CONFIG.gateX - 0.35, 1.5, 0); group.add(lcdPost);

  function drawLCD(lines, opts = {}) {
    const { accent = '#00d2ff', bg = '#06121f' } = opts;
    lcdCtx.fillStyle = bg; lcdCtx.fillRect(0, 0, 512, 160);
    lcdCtx.strokeStyle = accent; lcdCtx.lineWidth = 4; lcdCtx.strokeRect(6, 6, 500, 148);
    lcdCtx.fillStyle = accent; lcdCtx.font = '700 30px ui-monospace, monospace';
    lcdCtx.fillText('SMART PARKING', 20, 40);
    lcdCtx.font = '600 26px ui-monospace, monospace'; lcdCtx.fillStyle = '#dff6ff';
    (lines || []).forEach((ln, i) => lcdCtx.fillText(ln, 20, 78 + i * 30));
    lcdTex.needsUpdate = true;
  }
  drawLCD(['Initialisation...', 'Bienvenue']);

  // --- Overhead sign ------------------------------------------------------
  const sign = makeTextSprite('P  SMART  PARKING', {
    font: '800 40px ui-sans-serif, system-ui, sans-serif', color: '#0a1622',
    bg: '#00d2ff', border: '#ffffff', scale: 1.5, pad: 30,
  });
  sign.position.set(-2, 5.2, CONFIG.floorMaxZ + 0.5);
  group.add(sign);

  // --- Public API ---------------------------------------------------------
  function setSpotAppearance(spot, selected) {
    const status = spot.state ? spot.state.status : 'free';
    const col = selected ? C.selected : statusColor(status);
    spot.padMat.color.setHex(col);
    spot.padMat.emissive.setHex(col);
    spot.padMat.emissiveIntensity = selected ? 1.1 : (status === 'free' ? 0.5 : 0.75);
    spot.padMat.opacity = selected ? 0.8 : 0.5;
  }

  function update(dt, t) {
    updateGate(dt);
    // gentle beacon spin + pulse
    beacon.rotation.y += dt * 3.2;
    beacon.material.emissiveIntensity = 0.8 + Math.sin(t * 3) * 0.5;
    // card slide-in animation
    cardAnim = lerp(cardAnim, cardTarget, clamp(dt * 6, 0, 1));
    card.position.z = lerp(0.95, 0.05, cardAnim);
    card.visible = cardAnim > 0.02;
    // LCD subtle scanline shimmer
    lcd.material.opacity = 1;
  }

  return {
    group, spots,
    setSpotAppearance,
    gate: {
      open() { gateTarget = 1; },
      close() { gateTarget = 0; },
      get isOpen() { return gateOpen > 0.9; },
      get value() { return gateOpen; },
    },
    rfid: {
      led: readerLed,
      scan(role) {
        // role: 'granted' | 'denied' | 'idle'
        cardTarget = 1;
        const col = role === 'granted' ? 0x2ecc71 : role === 'denied' ? 0xe74c3c : 0x444444;
        readerLed.material.emissive.setHex(col);
        readerLed.material.color.setHex(col);
        setTimeout(() => { cardTarget = 0; }, 900);
      },
    },
    lcd: { draw: drawLCD },
    cabinet, beacon, update,
  };
}
