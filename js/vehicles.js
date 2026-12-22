// ============================================================================
//  Procedural vehicles + driving paths between the gate and a parking slot.
// ============================================================================

import * as THREE from 'three';
import { CONFIG } from './config.js';

// Build a stylised car. Forward direction is local +Z.
export function createCar(color = 0x3498db) {
  const car = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({ color, roughness: 0.45, metalness: 0.35 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x0e1b26, roughness: 0.15, metalness: 0.6, transparent: true, opacity: 0.85 });
  const tyreMat = new THREE.MeshStandardMaterial({ color: 0x111418, roughness: 0.9 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.7, 4.4), bodyMat);
  body.position.y = 0.6; body.castShadow = true; car.add(body);

  // rounded-ish cabin
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.62, 2.2), bodyMat);
  cabin.position.set(0, 1.05, -0.15); cabin.castShadow = true; car.add(cabin);
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.5, 0.1), glassMat);
  windshield.position.set(0, 1.05, 0.96); car.add(windshield);
  const rearGlass = windshield.clone(); rearGlass.position.z = -1.26; car.add(rearGlass);

  // wheels
  const wheelGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.34, 18);
  const positions = [[0.98, 0.42, 1.35], [-0.98, 0.42, 1.35], [0.98, 0.42, -1.35], [-0.98, 0.42, -1.35]];
  for (const [x, y, z] of positions) {
    const w = new THREE.Mesh(wheelGeo, tyreMat);
    w.rotation.z = Math.PI / 2; w.position.set(x, y, z); w.castShadow = true; car.add(w);
  }

  // head + tail lights
  const headMat = new THREE.MeshStandardMaterial({ color: 0xfff6cc, emissive: 0xfff2b0, emissiveIntensity: 1.4 });
  const tailMat = new THREE.MeshStandardMaterial({ color: 0xff5533, emissive: 0xff3322, emissiveIntensity: 1.2 });
  for (const sx of [0.62, -0.62]) {
    const h = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.18, 0.1), headMat);
    h.position.set(sx, 0.6, 2.22); car.add(h);
    const t = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.18, 0.1), tailMat);
    t.position.set(sx, 0.62, -2.22); car.add(t);
  }

  car.userData.length = 4.4;
  return car;
}

// Driving path: 'in' (gate -> slot) or 'out' (slot -> gate).
export function buildPath(spot, mode) {
  const { x, z } = spot.center;
  const bank = spot.bank;
  const startX = CONFIG.entryPoint[0];
  const aisle = new THREE.Vector3(x, 0, 0);
  const approach = new THREE.Vector3(x, 0, bank === 'A' ? z - 2.4 : z + 2.4);
  const slot = new THREE.Vector3(x, 0, z);
  const exit = new THREE.Vector3(startX + 2, 0, 0);

  if (mode === 'in') {
    return [new THREE.Vector3(startX, 0, 0), aisle, approach, slot];
  }
  // out: reverse, ending just off-lot
  return [slot, approach, aisle, exit];
}
