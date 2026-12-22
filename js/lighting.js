// ============================================================================
//  Soft, layered lighting + day/night cycle.
// ============================================================================

import * as THREE from 'three';
import { CONFIG } from './config.js';
import { lerp, clamp } from './utils.js';

export function createLighting(scene) {
  const C = CONFIG.colors;

  // Soft sky/ground ambient
  const hemi = new THREE.HemisphereLight(0xbfe3ff, 0x4a4636, 0.9);
  hemi.position.set(0, 30, 0);
  scene.add(hemi);

  // Gentle fill so shadowed sides are not crushed
  const ambient = new THREE.AmbientLight(0xffffff, 0.18);
  scene.add(ambient);

  // Key "sun" with soft shadows
  const sun = new THREE.DirectionalLight(0xfff4e0, 1.6);
  sun.position.set(22, 30, 14);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.radius = 6;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.02;
  const sc = sun.shadow.camera;
  sc.near = 1; sc.far = 120;
  sc.left = -40; sc.right = 40; sc.top = 40; sc.bottom = -40;
  sc.updateProjectionMatrix();
  scene.add(sun);
  scene.add(sun.target);

  // Cool fill from the opposite side
  const fill = new THREE.DirectionalLight(0x9bb8ff, 0.35);
  fill.position.set(-18, 16, -12);
  scene.add(fill);

  // Lamp posts: point light + visible pole/bulb (bulb glow follows the light)
  const lamps = [];
  const lampPositions = [
    [-13, 0, -10], [13, 0, -10], [-13, 0, 10], [13, 0, 10], [0, 0, 0],
  ];
  const bulbMat = new THREE.MeshStandardMaterial({ color: 0x553311, emissive: 0xffd9a0, emissiveIntensity: 0 });
  for (const [x, , z] of lampPositions) {
    const pl = new THREE.PointLight(0xffd9a0, 0, 24, 2);
    pl.position.set(x, 6.5, z);
    scene.add(pl);
    lamps.push(pl);

    if (!(x === 0 && z === 0)) {
      const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.12, 0.16, 6.5, 10),
        new THREE.MeshStandardMaterial({ color: 0x2c3038, roughness: 0.7, metalness: 0.3 })
      );
      pole.position.set(x, 3.25, z);
      pole.castShadow = true;
      scene.add(pole);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.32, 16, 12), bulbMat.clone());
      head.position.set(x, 6.5, z);
      scene.add(head);
      pl.userData.bulb = head;
    }
  }

  let mode = 'day';
  const target = {
    hemi: 0.9, sun: 1.6, ambient: 0.18, fill: 0.35, lamp: 0,
    sky: new THREE.Color(C.skyDay), fog: new THREE.Color(C.fogDay), sunColor: new THREE.Color(0xfff4e0),
  };

  function setMode(next) {
    mode = next;
    if (next === 'day') {
      target.hemi = 0.95; target.sun = 1.7; target.ambient = 0.18; target.fill = 0.35; target.lamp = 0;
      target.sky.set(C.skyDay); target.fog.set(C.fogDay); target.sunColor.set(0xfff4e0);
    } else {
      target.hemi = 0.28; target.sun = 0.3; target.ambient = 0.08; target.fill = 0.12; target.lamp = 1.4;
      target.sky.set(C.skyNight); target.fog.set(C.fogNight); target.sunColor.set(0x9fb6ff);
    }
  }
  setMode('day');

  // smooth interpolation factor for gentle transitions
  let f = 0;
  function update(dt) {
    f = clamp(f + dt * 1.2, 0, 1);
    hemi.intensity = lerp(hemi.intensity, target.hemi, 0.05);
    sun.intensity = lerp(sun.intensity, target.sun, 0.05);
    ambient.intensity = lerp(ambient.intensity, target.ambient, 0.05);
    fill.intensity = lerp(fill.intensity, target.fill, 0.05);
    sun.color.lerp(target.sunColor, 0.05);
    for (const pl of lamps) {
      pl.intensity = lerp(pl.intensity, target.lamp, 0.05);
      if (pl.userData.bulb) pl.userData.bulb.material.emissiveIntensity = pl.intensity * 1.5;
    }
    scene.background.lerp(target.sky, 0.05);
    scene.fog.color.lerp(target.fog, 0.05);

    // gentle sun drift for a "living" scene
    if (mode === 'day') {
      const a = performance.now() * 0.00003;
      sun.position.x = Math.cos(a) * 26;
      sun.position.z = Math.sin(a) * 18 + 6;
      sun.position.y = 28 + Math.sin(a * 1.3) * 4;
      sun.target.position.set(0, 0, 0);
    }
  }

  return { hemi, sun, ambient, fill, lamps, setMode, update, get mode() { return mode; } };
}
