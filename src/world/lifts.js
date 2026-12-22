// Lift hardware: portals, doors, indicators, cabs, cables and the glass shaft.
import * as T from '../../vendor/three.js';
import { FLOORS, H, CEIL, CAR_X, CAR_NAMES, CAB, DOOR_W, DOOR_H, floorY, PANEL } from '../config.js';
import { Kit } from '../gfx/kit.js';
import { canvasTexture } from '../gfx/textures.js';
import { U } from '../gfx/materials.js';

const FONT = 'Jost, Futura, sans-serif';

function archShape(w, h, r) {
  const s = new T.Shape();
  s.moveTo(-w / 2, 0); s.lineTo(-w / 2, h - r); s.absarc(-w / 2 + r, h - r, r, Math.PI, Math.PI / 2, true);
  s.lineTo(w / 2 - r, h); s.absarc(w / 2 - r, h - r, r, Math.PI / 2, 0, true); s.lineTo(w / 2, 0);
  return s;
}
const arch = (w, h, r, iw, ih, ir) => {
  const s = archShape(w, h, r);
  s.lineTo(iw / 2, 0); s.lineTo(iw / 2, ih - ir); s.absarc(iw / 2 - ir, ih - ir, ir, 0, Math.PI / 2, false);
  s.lineTo(-iw / 2 + ir, ih); s.absarc(-iw / 2 + ir, ih - ir, ir, Math.PI / 2, Math.PI, false); s.lineTo(-iw / 2, 0); s.closePath();
  return s;
};
const pill = (w, h) => { const s = new T.Shape(), r = h / 2; s.absarc(-w / 2 + r, 0, r, Math.PI / 2, Math.PI * 1.5, false); s.absarc(w / 2 - r, 0, r, -Math.PI / 2, Math.PI / 2, false); s.closePath(); return s; };

export const TOP = floorY(FLOORS) + 6.6; // height of the winding gear

export function buildLifts(M, scene) {
  const lifts = {};

  // ---- indicator displays: one strip per lift, shared by every floor -------
  const ledTex = canvasTexture(1024, 160, () => {});
  const ledMat = M.image(ledTex, { glow: 2.6, rough: 0.25 });
  ledMat.color.set(0x050302);
  const ledState = ['', '', '', ''];
  const drawLed = (i, floor, dir, flash) => {
    const key = `${floor}|${dir}|${flash}`;
    if (ledState[i] === key) return;
    ledState[i] = key;
    ledTex.userData.redraw((g) => {
      const x = i * 256;
      g.save(); g.beginPath(); g.rect(x, 0, 256, 160); g.clip();
      g.fillStyle = '#0a0503'; g.fillRect(x, 0, 256, 160);
      g.fillStyle = g.shadowColor = flash ? '#ffe2a6' : '#ffb14a'; g.shadowBlur = 16;
      g.font = `600 118px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(String(floor), x + (dir ? 156 : 128), 88);
      if (dir) { const cx = x + 56, s = dir > 0 ? 1 : -1; g.beginPath(); g.moveTo(cx, 80 - 30 * s); g.lineTo(cx - 27, 80 + 20 * s); g.lineTo(cx + 27, 80 + 20 * s); g.closePath(); g.fill(); }
      g.restore();
    });
  };
  const ledQuad = (i, w, h) => {
    const g = new T.PlaneGeometry(w, h), uv = g.attributes.uv;
    for (let k = 0; k < uv.count; k++) uv.setX(k, (i + uv.getX(k)) / 4);
    return g;
  };

  // ---- landing: the brass portals from the app icon ------------------------
  const landing = new Kit();
  for (let i = 0; i < 4; i++) {
    const x = CAR_X[i];
    landing.extrude(M.brass, arch(1.98, 3.02, 0.52, DOOR_W + 0.3, DOOR_H + 0.12, 0.16), 0.05, x, 0, 0.0, { bevel: 0.018, uv: 1.2 });
    landing.extrude(M.brassDark, arch(1.86, 2.96, 0.48, DOOR_W + 0.24, DOOR_H + 0.1, 0.14), 0.035, x, 0, 0.055, { bevel: 0.006, uv: 1.2 });
    landing.extrude(M.brass, arch(1.76, 2.91, 0.45, DOOR_W, DOOR_H, 0.1), 0.05, x, 0, 0.07, { bevel: 0.014, uv: 1.2 });
    // Lining of the opening.
    landing.box(M.brassDark, 0.05, DOOR_H, 0.44, x - DOOR_W / 2 - 0.025, 0, -0.17).box(M.brassDark, 0.05, DOOR_H, 0.44, x + DOOR_W / 2 + 0.025, 0, -0.17).box(M.brassDark, DOOR_W + 0.1, 0.05, 0.44, x, DOOR_H, -0.17);
    landing.box(M.steel, DOOR_W, 0.012, 0.42, x, 0, -0.2);
    for (const s of [-1, 1]) landing.box(M.brass, 0.36, 0.3, 0.16, x + s * 0.83, 0, 0.075, { r: 0.012 }).box(M.brassDark, 0.38, 0.045, 0.18, x + s * 0.83, 0.3, 0.075, { r: 0.01 });
    // Oval display.
    landing.extrude(M.brassPolished, pill(0.72, 0.31), 0.02, x, 2.6, 0.125, { bevel: 0.012 });
    landing.extrude(M.black, pill(0.64, 0.24), 0.004, x, 2.6, 0.158);
    landing.add(ledMat, ledQuad(i, 0.42, 0.215), x, 2.6, 0.166, { keepUV: true, shadow: false });
    // Letter plate.
    landing.cyl(M.brassPolished, 0.065, 0.065, 0.012, x - 0.76, 1.62, 0.132, { rx: Math.PI / 2 });
  }
  const letters = canvasTexture(512, 128, (g) => { g.clearRect(0, 0, 512, 128); g.font = `600 92px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#2a1a0a'; CAR_NAMES.forEach((n, i) => g.fillText(n, 64 + i * 128, 70)); });
  const letterMat = M.image(letters, { rough: 0.5 }); letterMat.transparent = true; letterMat.userData.noShadow = true;
  for (let i = 0; i < 4; i++) landing.add(letterMat, ledQuad(i, 0.1, 0.1), CAR_X[i] - 0.76, 1.626, 0.146, { keepUV: true, shadow: false });
  // Call panel in the middle.
  landing.box(M.brass, 0.2, 0.44, 0.03, 0, 0.94, 0.015, { r: 0.02 }).box(M.brassDark, 0.15, 0.39, 0.012, 0, 0.965, 0.032, { r: 0.008 });
  for (const y of [1.25, 1.07]) landing.cyl(M.brassPolished, 0.05, 0.05, 0.014, 0, y - 0.007, 0.042, { rx: Math.PI / 2 }).cyl(M.black, 0.036, 0.036, 0.016, 0, y - 0.008, 0.044, { rx: Math.PI / 2 });
  const landingGroup = landing.build();
  lifts.landings = Array.from({ length: FLOORS + 1 }, (_, f) => {
    if (!f) return null;
    const g = landingGroup.clone();
    g.position.y = floorY(f);
    scene.add(g);
    return g;
  });

  // ---- landing doors, two panels per lift per floor -------------------------
  const dk = new Kit(), pw = DOOR_W / 2;
  dk.box(M.brass, pw - 0.004, DOOR_H + 0.05, 0.035, 0, 0.005, 0, { uv: 1.1 });
  for (let i = 0; i < 5; i++) dk.box(M.brassDark, 0.008, DOOR_H - 0.42, 0.006, -0.2 + i * 0.1, 0.21, 0.018);
  dk.box(M.brassDark, pw - 0.09, 0.01, 0.006, 0, 0.2, 0.018).box(M.brassDark, pw - 0.09, 0.01, 0.006, 0, DOOR_H - 0.21, 0.018);
  const doorParts = dk.build().children;
  const nDoor = FLOORS * 8;
  lifts.doors = doorParts.map((m) => {
    const im = new T.InstancedMesh(m.geometry, m.material, nDoor);
    im.castShadow = im.receiveShadow = true; im.frustumCulled = false;
    im.instanceMatrix.setUsage(T.DynamicDrawUsage);
    scene.add(im);
    return im;
  });
  const _m = new T.Matrix4();
  const doorOpen = new Float32Array(FLOORS * 4).fill(-1);
  const setDoor = (car, floor, open) => {
    const k = (floor - 1) * 4 + car;
    if (doorOpen[k] === open) return;
    doorOpen[k] = open;
    const ease = open * open * (3 - 2 * open), y = floorY(floor);
    for (let s = 0; s < 2; s++) {
      _m.makeTranslation(CAR_X[car] + (s ? 1 : -1) * (pw / 2 + ease * (pw - 0.03)), y, -0.16);
      for (const d of lifts.doors) { d.setMatrixAt(k * 2 + s, _m); d.instanceMatrix.needsUpdate = true; }
    }
  };
  for (let f = 1; f <= FLOORS; f++) for (let c = 0; c < 4; c++) setDoor(c, f, 0);

  // ---- cabs -------------------------------------------------------------------
  const cabLight = M.glow(0xffe2b8, 1.5).clone();
  cabLight.onBeforeCompile = M.glow(0xffe2b8, 1.5).onBeforeCompile; cabLight.customProgramCacheKey = M.glow(0xffe2b8, 1.5).customProgramCacheKey;
  const { w, d, h, z } = CAB, zb = z - d / 2, zf = z + d / 2;
  const ck = new Kit();
  ck.box(M.marbleDark, w, 0.05, d, 0, -0.05, z, { uv: 1.6 }).box(M.bronze, w + 0.12, 0.12, d + 0.1, 0, -0.17, z);
  ck.box(M.bronze, w + 0.1, 0.1, d + 0.1, 0, h + 0.03, z).box(M.plaster, w, 0.03, d, 0, h, z);
  ck.box(cabLight, w - 0.5, 0.012, d - 0.5, 0, h - 0.012, z, { r: 0.004 });
  ck.box(M.brass, w - 0.42, 0.03, 0.04, 0, h - 0.03, z + d / 2 - 0.23).box(M.brass, w - 0.42, 0.03, 0.04, 0, h - 0.03, z - d / 2 + 0.23).box(M.brass, 0.04, 0.03, d - 0.42, w / 2 - 0.23, h - 0.03, z).box(M.brass, 0.04, 0.03, d - 0.42, -w / 2 + 0.23, h - 0.03, z);
  for (const s of [-1, 1]) {
    ck.box(M.walnut, 0.04, h, d, s * (w / 2 + 0.02), 0, z, { uv: 1.2 });
    ck.box(M.brass, 0.012, 0.03, d, s * (w / 2 - 0.004), 0.94, z).box(M.brass, 0.014, 0.12, d, s * (w / 2 - 0.004), 0, z);
    ck.rod(M.brassPolished, 0.02, [s * (w / 2 - 0.08), 0.88, zb + 0.12], [s * (w / 2 - 0.08), 0.88, zf - 0.12]);
    for (const q of [0.2, 0.9, 1.6]) ck.rod(M.brass, 0.01, [s * (w / 2), 0.88, zb + q], [s * (w / 2 - 0.08), 0.88, zb + q]);
    ck.box(M.chrome, 0.006, 1.25, d - 0.5, s * (w / 2 - 0.004), 1.1, z);
    // Glass back: slim frame at the corners.
    ck.box(M.brass, 0.05, h, 0.05, s * (w / 2 - 0.005), 0, zb);
    ck.box(M.brassDark, (w - DOOR_W) / 2, h, 0.05, s * (DOOR_W / 2 + (w - DOOR_W) / 4), 0, zf, { uv: 1.2 });
  }
  ck.box(M.brass, w, 0.06, 0.05, 0, h - 0.06, zb).box(M.brass, w, 0.1, 0.05, 0, 0, zb).box(M.brassDark, w, h - DOOR_H, 0.05, 0, DOOR_H, zf);
  ck.rod(M.brassPolished, 0.02, [-w / 2 + 0.1, 0.88, zb + 0.09], [w / 2 - 0.1, 0.88, zb + 0.09]);
  ck.box(M.glass, w, h, 0.01, 0, 0, zb, { shadow: false });
  // Roof gear.
  ck.box(M.iron, 0.5, 0.14, 0.22, 0, h + 0.13, z).cyl(M.iron, 0.16, 0.16, 0.06, 0, h + 0.27, z, { rx: Math.PI / 2 }).box(M.iron, w + 0.16, 0.08, 0.1, 0, h + 0.13, z);
  // Inside display and button panel frames.
  ck.extrude(M.brassPolished, pill(0.5, 0.2), 0.012, 0, 2.4, zf - 0.045, { ry: Math.PI }).box(M.brassPolished, 0.24, 1.0, 0.012, -0.775, 0.85, zf - 0.034, { r: 0.004 });
  const cabGroup = ck.build();
  const cdk = new Kit();
  cdk.box(M.brass, pw, DOOR_H, 0.03, 0, 0, 0, { uv: 1.1 }).box(M.brassDark, 0.012, DOOR_H - 0.3, 0.036, 0, 0.15, 0);
  const cabDoor = cdk.build();

  const ropeGeo = new T.CylinderGeometry(0.011, 0.011, 1, 6).translate(0, 0.5, 0);
  lifts.cabs = CAR_X.map((x, i) => {
    const g = new T.Group(), body = cabGroup.clone();
    g.add(body);
    g.position.x = x;
    const doors = [cabDoor.clone(), cabDoor.clone()];
    for (const q of doors) { q.position.z = zf + 0.05; g.add(q); }
    const led = new T.Mesh(ledQuad(i, 0.32, 0.15), ledMat); led.rotation.y = Math.PI; led.position.set(0, 2.4, zf - 0.062); g.add(led);
    const cop = canvasTexture(256, 1024, () => {}), copMat = M.image(cop, { glow: 1.25, rough: 0.35 });
    const copMesh = new T.Mesh(new T.PlaneGeometry(0.22, 0.96), copMat); copMesh.rotation.y = Math.PI; copMesh.position.set(-0.775, 1.35, zf - 0.044); g.add(copMesh);
    scene.add(g);
    const ropes = new T.InstancedMesh(ropeGeo, M.iron, 10); ropes.frustumCulled = false; scene.add(ropes);
    const cw = new Kit().box(M.iron, 0.13, 2.3, 0.75, 0, 0, 0, { r: 0.01 }).box(M.brassDark, 0.14, 0.1, 0.77, 0, 1.1, 0).build(); scene.add(cw);
    return { g, doors, cop, copKey: '', ropes, cw, led, copMesh };
  });
  const drawCop = (i, car) => {
    const c = lifts.cabs[i], lit = [...car.stops], key = lit.join() + '|' + Math.round(car.pos);
    if (c.copKey === key) return;
    c.copKey = key;
    c.cop.userData.redraw((g, W, Ht) => {
      g.fillStyle = '#1a0f07'; g.fillRect(0, 0, W, Ht);
      g.textAlign = 'center'; g.textBaseline = 'middle';
      for (let f = 1; f <= FLOORS; f++) {
        const cx = f % 2 ? 72 : 184, cy = Ht - 64 - Math.floor((f - 1) / 2) * 96, on = car.stops.has(f);
        g.beginPath(); g.arc(cx, cy, 38, 0, 7); g.fillStyle = on ? '#ffb545' : '#4a3015'; g.shadowColor = '#ff9a2a'; g.shadowBlur = on ? 26 : 0; g.fill(); g.shadowBlur = 0;
        g.lineWidth = 4; g.strokeStyle = '#d9a650'; g.stroke();
        g.fillStyle = on ? '#2a1505' : '#e8c88e'; g.font = `600 38px ${FONT}`; g.fillText(f, cx, cy + 3);
      }
    });
  };

  // ---- shafts, seen from the street side -------------------------------------
  const sk = new Kit(), hTot = TOP + 1.2;
  for (const cx of [-3.675, 3.675]) {
    for (const s of [-2.45, 0, 2.45]) sk.box(M.bronze, 0.16, hTot, 0.18, cx + s, 0, -2.72).box(M.iron, 0.1, hTot, 0.1, cx + s, 0, -0.5);
    for (let f = 1; f <= FLOORS + 1; f++) sk.box(M.bronze, 5.06, 0.14, 0.14, cx, floorY(f) - 0.3, -2.72).box(M.concrete, 5.0, 0.36, 0.3, cx, floorY(f) - 0.4, -0.27);
    sk.box(M.glass, 4.9, hTot, 0.02, cx, 0, -2.78, { shadow: false });
  }
  for (const x of CAR_X) for (const s of [-1, 1]) sk.box(M.steel, 0.05, hTot, 0.07, x + s * 1.02, 0, CAB.z);
  const shaft = sk.build(); scene.add(shaft);
  lifts.shaft = shaft;

  // Plain wall round the landing doors, for shots where the rooms behind are not drawn.
  const bk = new Kit(), ow = DOOR_W + 0.06;
  for (const x of CAR_X) for (const e of [-1, 1]) bk.box(M.concrete, (2.45 - ow) / 2, hTot, 0.05, x + e * (ow / 2 + (2.45 - ow) / 4), 0, -0.215, { uv: 3 });
  for (const x of CAR_X) for (let f = 1; f <= FLOORS; f++) bk.box(M.concrete, ow, H - DOOR_H, 0.05, x, floorY(f) + DOOR_H, -0.215, { uv: 3 });
  lifts.back = bk.build(); lifts.back.visible = false; scene.add(lifts.back);

  // ---- winding gear on the roof ------------------------------------------------
  const wheel = new Kit();
  wheel.torus(M.brassDark, 0.48, 0.07, 0, 0, 0, { seg: 40 }).cyl(M.iron, 0.1, 0.1, 0.24, 0, -0.12, 0, { rx: Math.PI / 2 });
  for (let i = 0; i < 6; i++) wheel.rod(M.brassDark, 0.03, [0, 0, 0], [Math.cos(i * 1.0472) * 0.46, Math.sin(i * 1.0472) * 0.46, 0]);
  const wheelG = wheel.build();
  lifts.wheels = CAR_X.map((x) => { const q = wheelG.clone(); q.position.set(x + 0.52, TOP, CAB.z); scene.add(q); return q; });
  const motor = new Kit();
  for (const x of CAR_X) motor.box(M.iron, 0.7, 0.5, 0.5, x + 0.5, TOP - 0.62, CAB.z + 0.55, { r: 0.05 }).cyl(M.paint(0x2f5a4c, 0.4, 0.3), 0.26, 0.26, 0.6, x + 0.52, TOP - 0.3, CAB.z + 0.62, { rx: Math.PI / 2 }).box(M.iron, 1.7, 0.12, 0.16, x + 0.2, TOP - 0.76, CAB.z - 0.3).box(M.iron, 1.7, 0.12, 0.16, x + 0.2, TOP - 0.76, CAB.z + 0.3);
  scene.add(motor.build());

  // ---- lit call buttons on the floor being shown -------------------------------
  const arrow = (up) => { const s = new T.Shape(), k = up ? 1 : -1; s.moveTo(0, 0.02 * k); s.lineTo(-0.019, -0.013 * k); s.lineTo(0.019, -0.013 * k); s.closePath(); return new T.ShapeGeometry(s); };
  const litMat = (on) => new T.MeshBasicMaterial({ color: on ? new T.Color(3.4, 1.9, 0.6) : new T.Color(0.85, 0.62, 0.32), toneMapped: false });
  lifts.call = new T.Group();
  lifts.callMats = [litMat(false), litMat(false)];
  [1.25, 1.07].forEach((y, i) => {
    const a = new T.Mesh(arrow(i === 0), lifts.callMats[i]); a.position.set(0, y, 0.054); lifts.call.add(a);
    const ring = new T.Mesh(new T.RingGeometry(0.038, 0.047, 32), lifts.callMats[i]); ring.position.set(0, y, 0.052); lifts.call.add(ring);
  });
  scene.add(lifts.call);
  lifts.setCall = (floor, up, down) => {
    lifts.call.position.y = floorY(floor);
    [up, down].forEach((on, i) => lifts.callMats[i].color.setRGB(...(on ? [3.6, 2.0, 0.6] : [0.75, 0.55, 0.3])));
  };

  const spin = [0, 0, 0, 0], prevY = [0, 0, 0, 0];
  lifts.update = (sim, alpha, dt, t) => {
    sim.cars.forEach((car, i) => {
      const cab = lifts.cabs[i], y = car.ry ?? car.y;
      cab.g.position.y = y;
      // A tiny shudder as the lift moves.
      const sway = Math.min(1, Math.abs(car.v) / 5);
      cab.g.position.x = CAR_X[i] + Math.sin(t * 7.3 + i) * 0.0022 * sway;
      const e = car.door * car.door * (3 - 2 * car.door);
      cab.doors[0].position.x = -(pw / 2 + e * (pw - 0.03)); cab.doors[1].position.x = pw / 2 + e * (pw - 0.03);
      if (car.floor) { setDoor(i, car.floor, car.door); if (car.lastFloor && car.lastFloor !== car.floor) setDoor(i, car.lastFloor, 0); car.lastFloor = car.floor; }
      const arriving = car.state === 'opening' && Math.floor(t * 5) % 2 === 0;
      drawLed(i, Math.max(1, Math.min(FLOORS, Math.round(car.pos))), car.dir, arriving);
      drawCop(i, car);
      U.uCab.value[i].set(y, cab.power ?? 1, car.door, car.floor ? floorY(car.floor) : -99);
      const top = y + CAB.h + 0.3, wy = floorY(FLOORS) + 1.5 - y * ((floorY(FLOORS) + 1.5) / floorY(FLOORS)) + 0.3;
      cab.cw.position.set(CAR_X[i] + 1.12, wy, CAB.z);
      for (let k = 0; k < 5; k++) {
        _m.makeScale(1, TOP - top, 1).setPosition(CAR_X[i] + 0.04, top, CAB.z - 0.08 + k * 0.04); cab.ropes.setMatrixAt(k, _m);
        _m.makeScale(1, Math.max(0.1, TOP - wy - 2.3), 1).setPosition(CAR_X[i] + 1.02, wy + 2.3, CAB.z - 0.08 + k * 0.04); cab.ropes.setMatrixAt(5 + k, _m);
      }
      cab.ropes.instanceMatrix.needsUpdate = true;
      spin[i] += (y - prevY[i]) / 0.48; prevY[i] = y;
      lifts.wheels[i].rotation.z = spin[i];
    });
  };
  lifts.panelPos = new T.Vector3(PANEL.x, 1.15, 0.05);
  return lifts;
}
