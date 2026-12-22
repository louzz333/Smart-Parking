// ============================================================================
//  Small helpers: math, easing, canvas labels, path animation.
// ============================================================================

import * as THREE from 'three';

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const rand = (a, b) => a + Math.random() * (b - a);
export const randInt = (a, b) => Math.floor(rand(a, b + 1));
export const choice = (arr) => arr[Math.floor(Math.random() * arr.length)];
export const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
export const easeOut = (t) => 1 - Math.pow(1 - t, 3);

// Heading (rotation.y) so that local +Z points from `from` toward `to` (XZ plane).
export function headingTo(from, to) {
  return Math.atan2(to.x - from.x, to.z - from.z);
}

// Create a sprite with crisp text drawn on a canvas (used for sensor labels etc.)
export function makeTextSprite(text, opts = {}) {
  const {
    font = '600 44px ui-sans-serif, system-ui, Segoe UI, Roboto, sans-serif',
    color = '#ffffff',
    bg = 'rgba(8,16,28,0.72)',
    pad = 26,
    scale = 1,
    align = 'center',
    border = 'rgba(0,210,255,0.55)',
  } = opts;

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  ctx.font = font;
  const lines = String(text).split('\n');
  let w = 0;
  for (const l of lines) w = Math.max(w, ctx.measureText(l).width);
  const lh = 52;
  canvas.width = Math.ceil(w + pad * 2);
  canvas.height = Math.ceil(lines.length * lh + pad * 2);

  ctx.font = font;
  ctx.textBaseline = 'middle';
  ctx.textAlign = align;
  // background pill
  roundRect(ctx, 0, 0, canvas.width, canvas.height, 24);
  ctx.fillStyle = bg; ctx.fill();
  ctx.lineWidth = 4; ctx.strokeStyle = border; ctx.stroke();
  ctx.fillStyle = color;
  const ty = canvas.height / 2;
  if (align === 'center') {
    lines.forEach((l, i) => ctx.fillText(l, canvas.width / 2, ty + (i - (lines.length - 1) / 2) * lh));
  } else {
    lines.forEach((l, i) => ctx.fillText(l, pad, ty + (i - (lines.length - 1) / 2) * lh));
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 4;
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, depthTest: true, depthWrite: false, transparent: true });
  const spr = new THREE.Sprite(mat);
  spr.scale.set((canvas.width / canvas.height) * scale, scale, 1);
  spr.userData.update = (newText, o = {}) => {
    const merged = { ...opts, ...o };
    const c2 = document.createElement('canvas');
    const x2 = c2.getContext('2d');
    x2.font = merged.font;
    const ls = String(newText).split('\n');
    let ww = 0; for (const l of ls) ww = Math.max(ww, x2.measureText(l).width);
    c2.width = Math.ceil(ww + merged.pad * 2);
    c2.height = Math.ceil(ls.length * lh + merged.pad * 2);
    x2.font = merged.font; x2.textBaseline = 'middle'; x2.textAlign = merged.align;
    roundRect(x2, 0, 0, c2.width, c2.height, 24);
    x2.fillStyle = merged.bg; x2.fill();
    x2.lineWidth = 4; x2.strokeStyle = merged.border; x2.stroke();
    x2.fillStyle = merged.color;
    const yy = c2.height / 2;
    if (merged.align === 'center') ls.forEach((l, i) => x2.fillText(l, c2.width / 2, yy + (i - (ls.length - 1) / 2) * lh));
    else ls.forEach((l, i) => x2.fillText(l, merged.pad, yy + (i - (ls.length - 1) / 2) * lh));
    spr.material.map.dispose();
    const t2 = new THREE.CanvasTexture(c2); t2.anisotropy = 4; t2.colorSpace = THREE.SRGBColorSpace;
    spr.material.map = t2; spr.material.needsUpdate = true;
    spr.scale.set((c2.width / c2.height) * merged.scale, merged.scale, 1);
  };
  return spr;
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// Animate a mesh along a list of THREE.Vector3 waypoints at constant speed.
// onUpdate(pos, headingRad) called each frame; onDone() at the end.
export function animatePath(mesh, waypoints, speed, onUpdate, onDone) {
  const pts = waypoints.map((p) => (p.isVector3 ? p.clone() : new THREE.Vector3(p.x, p.y, p.z)));
  let seg = 0;
  let cancelled = false;
  let segStart = performance.now();
  const lengths = [];
  for (let i = 0; i < pts.length - 1; i++) { lengths.push(pts[i].distanceTo(pts[i + 1])); }
  const durationPerUnit = 1 / speed;

  function tick() {
    if (cancelled) return;
    if (seg >= pts.length - 1) {
      onUpdate?.(pts[pts.length - 1], headingTo(pts[pts.length - 2], pts[pts.length - 1]));
      onDone?.();
      return;
    }
    const segLen = lengths[seg];
    const segDur = segLen * durationPerUnit;
    const now = performance.now();
    let t = (now - segStart) / segDur;
    if (t >= 1) t = 1;
    const e = easeInOut(t);
    const pos = pts[seg].clone().lerp(pts[seg + 1], e);
    const heading = headingTo(pts[seg], pts[seg + 1]);
    onUpdate?.(pos, heading);
    if (t >= 1) { seg++; segStart = performance.now(); }
    requestAnimationFrame(tick);
  }
  tick();
  return { cancel() { cancelled = true; } };
}

export function formatTime(ms) {
  const s = Math.floor(ms / 1000);
  const m = Math.floor(s / 60);
  const h = Math.floor(m / 60);
  const ss = s % 60, mm = m % 60;
  if (h > 0) return `${h}h${String(mm).padStart(2, '0')}`;
  return `${mm}m${String(ss).padStart(2, '0')}s`;
}
