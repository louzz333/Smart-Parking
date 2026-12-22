// ============================================================================
//  6 capteurs du cahier des charges + buzzer : modèles 3D, LED et libellés
//  live. (HC-SR04, IR, PIR, LDR, DHT22, Contact) + actionneurs visuels.
// ============================================================================

import * as THREE from 'three';
import { CONFIG } from './config.js';
import { makeTextSprite } from './utils.js';

const C = CONFIG.colors;

function makePole(x, z, h = 2.2, color = 0x2c3038) {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.09, 0.11, h, 12),
    new THREE.MeshStandardMaterial({ color, roughness: 0.7, metalness: 0.3 })
  );
  pole.position.y = h / 2; pole.castShadow = true; g.add(pole);
  g.position.set(x, 0, z);
  return { group: g, top: h };
}

function makeLED(color = 0x2ecc71) {
  return new THREE.Mesh(
    new THREE.SphereGeometry(0.1, 12, 8),
    new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 1.2 })
  );
}

export function createSensors(scene) {
  const stations = [];
  const devicesGroup = new THREE.Group();
  scene.add(devicesGroup);

  function addStation(def, x, z, buildDevice) {
    const { group, top } = makePole(x, z, 2.2, 0x2c3038);
    const device = buildDevice();
    device.position.y = top + 0.1;
    group.add(device);

    const led = makeLED(0x2ecc71);
    led.position.set(0.0, 0.35, 0.0);
    device.add(led);

    const label = makeTextSprite(`${def.name}\n${def.label}`, {
      font: '600 30px ui-sans-serif, system-ui, sans-serif', color: '#eef6ff',
      bg: 'rgba(8,16,28,0.78)', border: `#${def.color.toString(16).padStart(6, '0')}`, scale: 1.15, pad: 20, align: 'center',
    });
    label.position.set(0, 0.9, 0);
    device.add(label);

    devicesGroup.add(group);
    const st = { def, group, device, led, label, pulse: Math.random() * 6 };
    stations.push(st);
    return st;
  }

  // HC-SR04 — ultrasonic, eye facing down
  addStation(CONFIG.sensors[0], -9, 2.6, () => {
    const d = new THREE.Group();
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.3, 0.3),
      new THREE.MeshStandardMaterial({ color: 0x2980ff, roughness: 0.5 }));
    d.add(box);
    const eye = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.12, 12),
      new THREE.MeshStandardMaterial({ color: 0x0a0a0a }));
    eye.rotation.x = Math.PI / 2; eye.position.set(0, -0.18, 0); d.add(eye);
    return d;
  });

  // PIR — white dome
  addStation(CONFIG.sensors[2], 9, 2.6, () => {
    const d = new THREE.Group();
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.2, 0.36),
      new THREE.MeshStandardMaterial({ color: 0xdfe6ec, roughness: 0.6 }));
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: 0xf5f8fa, roughness: 0.3 }));
    dome.position.y = 0.1; d.add(base, dome);
    return d;
  });

  // LDR — photocell
  addStation(CONFIG.sensors[3], -9, -2.6, () => {
    const d = new THREE.Group();
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 0.3),
      new THREE.MeshStandardMaterial({ color: 0x3a4049, roughness: 0.7 }));
    const cell = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.04, 0.34),
      new THREE.MeshStandardMaterial({ color: 0x111418, roughness: 0.2, metalness: 0.4 }));
    cell.position.y = 0.17; d.add(box, cell);
    return d;
  });

  // DHT22 — vented white box
  addStation(CONFIG.sensors[4], 9, -2.6, () => {
    const d = new THREE.Group();
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.34, 0.18),
      new THREE.MeshStandardMaterial({ color: 0xeef0f2, roughness: 0.6 }));
    for (let i = -1; i <= 1; i++) {
      const v = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.02, 0.2),
        new THREE.MeshStandardMaterial({ color: 0x9aa3ab }));
      v.position.set(0, i * 0.09, 0.1); d.add(v);
    }
    return d;
  });

  // Contact — barrier position sensor near the boom
  const contactDef = CONFIG.sensors[5];
  const { group: cg, top: ct } = makePole(CONFIG.gateX, CONFIG.gateGapZ + 0.5, 1.6, 0x2c3038);
  const cdev = new THREE.Group();
  const cbox = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 0.5),
    new THREE.MeshStandardMaterial({ color: 0x95a5a6, roughness: 0.6 }));
  cdev.add(cbox);
  const cled = makeLED(0x2ecc71); cled.position.set(0, 0.25, 0); cdev.add(cled);
  const clabel = makeTextSprite(`${contactDef.name}\n${contactDef.label}`, {
    font: '600 30px ui-sans-serif, system-ui, sans-serif', color: '#eef6ff',
    bg: 'rgba(8,16,28,0.78)', border: '#95a5a6', scale: 1.15, pad: 20,
  });
  clabel.position.set(0, 0.8, 0); cdev.add(clabel);
  cdev.position.y = ct + 0.1; cg.add(cdev); devicesGroup.add(cg);
  const contactStation = { def: contactDef, group: cg, device: cdev, led: cled, label: clabel, pulse: 0 };
  stations.push(contactStation);

  // IR passage pair at the gate (emitter / receiver)
  const irDef = CONFIG.sensors[1];
  const irGroup = new THREE.Group();
  const irMat = new THREE.MeshStandardMaterial({ color: 0x8e44ad, roughness: 0.5 });
  const irLedPairs = [];
  for (const sz of [1.1, -1.1]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1.4, 10),
      new THREE.MeshStandardMaterial({ color: 0x2c3038 }));
    post.position.set(CONFIG.gateX, 0.7, sz); irGroup.add(post);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.2), irMat);
    head.position.set(CONFIG.gateX, 1.4, sz); irGroup.add(head);
    const led = makeLED(0x8e44ad); led.position.set(CONFIG.gateX, 1.4, sz + (sz > 0 ? 0.12 : -0.12)); irGroup.add(led);
    irLedPairs.push(led);
  }
  // faint beam
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 2.2, 8),
    new THREE.MeshBasicMaterial({ color: 0x8e44ad, transparent: true, opacity: 0.25 }));
  beam.rotation.x = Math.PI / 2; beam.position.set(CONFIG.gateX, 1.4, 0); irGroup.add(beam);
  const irLabel = makeTextSprite(`${irDef.name}\n${irDef.label}`, {
    font: '600 30px ui-sans-serif, system-ui, sans-serif', color: '#eef6ff',
    bg: 'rgba(8,16,28,0.78)', border: '#8e44ad', scale: 1.15, pad: 20,
  });
  irLabel.position.set(CONFIG.gateX, 2.2, 0); irGroup.add(irLabel);
  devicesGroup.add(irGroup);
  const irStation = { def: irDef, group: irGroup, device: irGroup, led: irLedPairs[0], label: irLabel, pulse: 0, leds: irLedPairs };
  stations.push(irStation);

  // --- Buzzer (actionneur) ------------------------------------------------
  const buzzer = new THREE.Group();
  buzzer.position.set(CONFIG.gateX - 1.2, 1.7, CONFIG.gateGapZ + 1.0);
  const bbody = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.18, 20),
    new THREE.MeshStandardMaterial({ color: 0x222831, roughness: 0.6 }));
  buzzer.add(bbody);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.04, 8, 24),
    new THREE.MeshBasicMaterial({ color: 0xe74c3c, transparent: true, opacity: 0 }));
  ring.rotation.x = Math.PI / 2; buzzer.add(ring);
  devicesGroup.add(buzzer);
  let buzzT = 0;

  // --- Update -------------------------------------------------------------
  let acc = 0;
  function format(st, s) {
    switch (st.def.key) {
      case 'occupation': return `${st.def.name}\nDist: ${Math.round(s.occupation)} cm`;
      case 'passage': return `${st.def.name}\nPassages: ${s.passage}`;
      case 'presence': return `${st.def.name}\nPrésence: ${s.presence ? 'OUI' : 'NON'}`;
      case 'light': return `${st.def.name}\nLumière: ${Math.round(s.light)} lx`;
      case 'climate': return `${st.def.name}\n${s.climate.temp.toFixed(1)}°C ${Math.round(s.climate.humidity)}%`;
      case 'barrier': return `${st.def.name}\nBarrière: ${s.barrier ? 'OUVRTE' : 'FERMÉE'}`;
      default: return st.def.name;
    }
  }

  function update(s, dt, t) {
    acc += dt;
    const doText = acc > 0.2; if (doText) acc = 0;
    for (const st of stations) {
      // LED pulse / colour
      st.pulse += dt;
      let active = false, col = 0x2ecc71;
      if (st.def.key === 'presence') { active = !!s.presence; col = active ? 0x2ecc71 : 0x1a3a1a; }
      else if (st.def.key === 'barrier') { active = !!s.barrier; col = active ? 0x2ecc71 : 0x1a3a1a; }
      else if (st.def.key === 'passage') { active = s.passage > 0; col = 0x8e44ad; }
      else if (st.def.key === 'light') { active = s.light > 50; col = 0xf1c40f; }
      else { active = true; col = st.def.color; }
      const base = active ? 1.1 : 0.25;
      const inten = base + Math.sin(st.pulse * 4) * 0.35;
      if (st.leds) st.leds.forEach((l) => { l.material.emissive.setHex(col); l.material.emissiveIntensity = inten; });
      else { st.led.material.emissive.setHex(col); st.led.material.emissiveIntensity = inten; }
      if (doText) st.label.userData.update(format(st, s), {});
    }
    // buzzer ring fade
    if (buzzT > 0) {
      buzzT -= dt;
      ring.material.opacity = Math.max(0, buzzT) * 1.6;
      ring.scale.setScalar(1 + (1 - Math.max(0, buzzT)) * 0.8);
    }
  }

  return {
    stations, group: devicesGroup, update,
    buzz() { buzzT = 0.6; },
  };
}
