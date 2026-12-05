import * as THREE from 'three';
import { groundHeightAt, WATER_LEVEL } from './terrain';
import { ProceduralTextureSet } from './textures';

export interface ParticleSystemRig {
  group: THREE.Group;
  updateParticles: (
    dt: number,
    elapsed: number,
    emissionNorm: number,
    cloudAcidity: number,
    rainIntensity: number
  ) => void;
  dispose: () => void;
}

const _dummy = new THREE.Object3D();
const _vecA = new THREE.Vector3();
const _vecB = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _quat = new THREE.Quaternion();
const _colorA = new THREE.Color();

// High-clarity scientific color coding for chemical species & rain
const _smokeClean = new THREE.Color('#eef4fa');
const _smokePolluted = new THREE.Color('#334155');
const _rainClean = new THREE.Color('#38bdf8');
const _rainAcid = new THREE.Color('#facc15');
const _gasSO2 = new THREE.Color('#ff7b00');
const _gasNO2 = new THREE.Color('#ff2a2a');
const _acidDrop = new THREE.Color('#fde047');
const _acidIon = new THREE.Color('#a3e635');

interface SmokeParticle {
  tipIdx: number;
  age: number;
  life: number;
  offsetX: number;
  offsetZ: number;
  driftX: number;
  driftZ: number;
  riseSpeed: number;
  rotSpeed: number;
}

interface GasParticle {
  tipIdx: number;
  age: number;
  life: number;
  isNO2: boolean;
  phase: number;
  spread: number;
}

interface VaporParticle {
  startX: number;
  startZ: number;
  age: number;
  life: number;
  phase: number;
}

interface CloudAcidParticle {
  baseX: number;
  baseY: number;
  baseZ: number;
  phase: number;
  isH2SO4: boolean;
}

interface RainDrop {
  x: number;
  y: number;
  z: number;
  speed: number;
  floorY: number;
}

interface RunoffDrop {
  t: number;
  speed: number;
  offset: number;
}

export function buildParticleSystems(
  chimneyTips: THREE.Vector3[],
  coolingTowerTip: THREE.Vector3,
  _textures: ProceduralTextureSet
): ParticleSystemRig {
  const group = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];

  // ---------------------------------------------------------------------------
  // 1. Factory Smoke Plumes (InstancedMesh sculpted puffs)
  // ---------------------------------------------------------------------------
  const SMOKE_COUNT = 75;
  const smokeGeo = new THREE.IcosahedronGeometry(0.42, 1);
  disposables.push(smokeGeo);
  const smokeMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.92,
    metalness: 0.0,
    envMapIntensity: 0.35,
    transparent: true,
    opacity: 0.68,
    depthWrite: false,
  });
  disposables.push(smokeMat);

  const smokeMesh = new THREE.InstancedMesh(smokeGeo, smokeMat, SMOKE_COUNT);
  smokeMesh.frustumCulled = false;
  group.add(smokeMesh);

  const smokeData: SmokeParticle[] = [];
  for (let i = 0; i < SMOKE_COUNT; i++) {
    const life = 3.2 + Math.random() * 1.6;
    smokeData.push({
      tipIdx: i % chimneyTips.length,
      age: Math.random() * life,
      life,
      offsetX: (Math.random() - 0.5) * 0.16,
      offsetZ: (Math.random() - 0.5) * 0.16,
      driftX: -1.1 - Math.random() * 0.7,
      driftZ: (Math.random() - 0.5) * 0.35,
      riseSpeed: 1.35 + Math.random() * 0.55,
      rotSpeed: (Math.random() - 0.5) * 1.4,
    });
  }

  // ---------------------------------------------------------------------------
  // 2. Toxic Gas Molecules SO2 (vivid orange) & NO2 (crimson red) rising into clouds
  // ---------------------------------------------------------------------------
  const GAS_COUNT = 72;
  const gasGeo = new THREE.SphereGeometry(0.155, 12, 12);
  disposables.push(gasGeo);
  const gasMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: new THREE.Color('#ff5500'),
    emissiveIntensity: 0.78,
    roughness: 0.25,
    metalness: 0.1,
  });
  disposables.push(gasMat);

  const gasMesh = new THREE.InstancedMesh(gasGeo, gasMat, GAS_COUNT);
  gasMesh.frustumCulled = false;
  group.add(gasMesh);

  const gasData: GasParticle[] = [];
  for (let i = 0; i < GAS_COUNT; i++) {
    const life = 4.2 + Math.random() * 1.4;
    const isNO2 = i % 2 === 1;
    gasData.push({
      tipIdx: i % chimneyTips.length,
      age: Math.random() * life,
      life,
      isNO2,
      phase: Math.random() * Math.PI * 2,
      spread: (Math.random() - 0.5) * 1.4,
    });
    gasMesh.setColorAt(i, isNO2 ? _gasNO2 : _gasSO2);
  }
  if (gasMesh.instanceColor) gasMesh.instanceColor.needsUpdate = true;

  // ---------------------------------------------------------------------------
  // 3. Wavy Upward Arrows for Stage 1 (SO2/NO2) & Stage 2 (H2O vapor)
  // ---------------------------------------------------------------------------
  const arrowGroup = new THREE.Group();
  group.add(arrowGroup);

  const gasArrowMat = new THREE.MeshStandardMaterial({
    color: '#ff8a1e',
    emissive: new THREE.Color('#ea580c'),
    emissiveIntensity: 0.72,
    roughness: 0.3,
    transparent: true,
    opacity: 0.94,
  });
  const vaporArrowMat = new THREE.MeshStandardMaterial({
    color: '#38bdf8',
    emissive: new THREE.Color('#0284c7'),
    emissiveIntensity: 0.65,
    roughness: 0.28,
    transparent: true,
    opacity: 0.9,
  });
  const cloudFlowArrowMat = new THREE.MeshStandardMaterial({
    color: '#fde047',
    emissive: new THREE.Color('#ca8a04'),
    emissiveIntensity: 0.7,
    roughness: 0.3,
    transparent: true,
    opacity: 0.9,
  });
  disposables.push(gasArrowMat, vaporArrowMat, cloudFlowArrowMat);

  interface AnimatedFlowArrow {
    curve: THREE.CatmullRomCurve3;
    head: THREE.Mesh;
    speed: number;
    offset: number;
    kind: 'gas' | 'vapor' | 'cloud';
  }

  const flowArrows: AnimatedFlowArrow[] = [];
  const headGeo = new THREE.ConeGeometry(0.2, 0.48, 12);
  disposables.push(headGeo);

  // Two wavy rising gas curves from factory stacks into the cloud
  const gasCurves = [
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(8.7, 6.9, -2.0),
      new THREE.Vector3(8.1, 8.2, -1.6),
      new THREE.Vector3(7.1, 9.4, -1.0),
      new THREE.Vector3(5.6, 10.6, -0.5),
    ]),
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(10.2, 7.6, -2.2),
      new THREE.Vector3(9.4, 8.9, -1.7),
      new THREE.Vector3(8.0, 10.0, -1.0),
      new THREE.Vector3(6.2, 11.0, -0.3),
    ]),
  ];

  gasCurves.forEach((curve, idx) => {
    const tubeGeo = new THREE.TubeGeometry(curve, 28, 0.062, 8, false);
    disposables.push(tubeGeo);
    const tube = new THREE.Mesh(tubeGeo, gasArrowMat);
    arrowGroup.add(tube);

    const head = new THREE.Mesh(headGeo, gasArrowMat);
    arrowGroup.add(head);
    flowArrows.push({ curve, head, speed: 0.35, offset: idx * 0.5, kind: 'gas' });
  });

  // Two wavy rising H2O vapor curves from lake toward clouds
  const vaporCurves = [
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.8, 0.7, 4.2),
      new THREE.Vector3(1.4, 3.2, 3.3),
      new THREE.Vector3(1.1, 6.2, 2.1),
      new THREE.Vector3(1.9, 9.6, 0.8),
    ]),
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(2.4, 0.7, 3.4),
      new THREE.Vector3(3.1, 3.4, 2.5),
      new THREE.Vector3(2.8, 6.6, 1.5),
      new THREE.Vector3(3.4, 9.8, 0.4),
    ]),
  ];

  vaporCurves.forEach((curve, idx) => {
    const tubeGeo = new THREE.TubeGeometry(curve, 28, 0.056, 8, false);
    disposables.push(tubeGeo);
    const tube = new THREE.Mesh(tubeGeo, vaporArrowMat);
    arrowGroup.add(tube);

    const head = new THREE.Mesh(headGeo, vaporArrowMat);
    arrowGroup.add(head);
    flowArrows.push({ curve, head, speed: 0.28, offset: idx * 0.5, kind: 'vapor' });
  });

  // Horizontal wind-transport arrow inside the cloud deck (right -> left)
  const cloudTransportCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(4.2, 11.2, 0.2),
    new THREE.Vector3(1.2, 11.5, 0.0),
    new THREE.Vector3(-2.4, 11.3, 0.1),
    new THREE.Vector3(-5.8, 11.1, 0.2),
  ]);
  const cloudTubeGeo = new THREE.TubeGeometry(cloudTransportCurve, 28, 0.062, 8, false);
  disposables.push(cloudTubeGeo);
  const cloudTube = new THREE.Mesh(cloudTubeGeo, cloudFlowArrowMat);
  arrowGroup.add(cloudTube);
  const cloudHead = new THREE.Mesh(headGeo, cloudFlowArrowMat);
  arrowGroup.add(cloudHead);
  flowArrows.push({ curve: cloudTransportCurve, head: cloudHead, speed: 0.3, offset: 0.15, kind: 'cloud' });

  // ---------------------------------------------------------------------------
  // 4. Water Vapor (H2O) Wisps rising from Lake & Cooling Tower
  // ---------------------------------------------------------------------------
  const VAPOR_COUNT = 54;
  const vaporGeo = new THREE.SphereGeometry(0.16, 12, 12);
  disposables.push(vaporGeo);
  const vaporMat = new THREE.MeshStandardMaterial({
    color: '#7dd3fc',
    emissive: new THREE.Color('#0ea5e9'),
    emissiveIntensity: 0.52,
    roughness: 0.3,
    transparent: true,
    opacity: 0.82,
    depthWrite: false,
  });
  disposables.push(vaporMat);

  const vaporMesh = new THREE.InstancedMesh(vaporGeo, vaporMat, VAPOR_COUNT);
  vaporMesh.frustumCulled = false;
  group.add(vaporMesh);

  const vaporData: VaporParticle[] = [];
  for (let i = 0; i < VAPOR_COUNT; i++) {
    const life = 4.5 + Math.random() * 1.5;
    const fromCoolingTower = i < 14;
    vaporData.push({
      startX: fromCoolingTower ? coolingTowerTip.x + (Math.random() - 0.5) * 0.5 : -1.2 + Math.random() * 4.2,
      startZ: fromCoolingTower ? coolingTowerTip.z + (Math.random() - 0.5) * 0.5 : 2.2 + Math.random() * 3.6,
      age: Math.random() * life,
      life,
      phase: Math.random() * Math.PI * 2,
    });
  }

  // ---------------------------------------------------------------------------
  // 5. Acid Reaction Droplets Inside Cloud (H2SO4 & HNO3 formation)
  // ---------------------------------------------------------------------------
  const ACID_NODE_COUNT = 48;
  const acidNodeGeo = new THREE.OctahedronGeometry(0.175, 0);
  disposables.push(acidNodeGeo);
  const acidNodeMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: new THREE.Color('#eab308'),
    emissiveIntensity: 1.05,
    roughness: 0.2,
    metalness: 0.15,
  });
  disposables.push(acidNodeMat);

  const acidNodeMesh = new THREE.InstancedMesh(acidNodeGeo, acidNodeMat, ACID_NODE_COUNT);
  acidNodeMesh.frustumCulled = false;
  group.add(acidNodeMesh);

  const acidNodes: CloudAcidParticle[] = [];
  for (let i = 0; i < ACID_NODE_COUNT; i++) {
    const isH2SO4 = i % 2 === 0;
    acidNodes.push({
      baseX: -9.5 + Math.random() * 12.0,
      baseY: 10.2 + Math.random() * 1.4,
      baseZ: -1.4 + Math.random() * 2.8,
      phase: Math.random() * Math.PI * 2,
      isH2SO4,
    });
    acidNodeMesh.setColorAt(i, isH2SO4 ? _acidDrop : _acidIon);
  }
  if (acidNodeMesh.instanceColor) acidNodeMesh.instanceColor.needsUpdate = true;

  // ---------------------------------------------------------------------------
  // 6. Rain Streaks (Crisp elongated drops falling onto Forest, Monument, Lake)
  // ---------------------------------------------------------------------------
  const RAIN_COUNT = 340;
  const rainGeo = new THREE.CylinderGeometry(0.022, 0.032, 0.62, 6);
  disposables.push(rainGeo);
  const rainMat = new THREE.MeshBasicMaterial({
    color: _rainClean.clone(),
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
  });
  disposables.push(rainMat);

  const rainMesh = new THREE.InstancedMesh(rainGeo, rainMat, RAIN_COUNT);
  rainMesh.frustumCulled = false;
  group.add(rainMesh);

  const rainDrops: RainDrop[] = [];
  for (let i = 0; i < RAIN_COUNT; i++) {
    const rx = -15.0 + Math.random() * 16.5;
    const rz = -6.0 + Math.random() * 12.0;
    const gh = Math.max(WATER_LEVEL, groundHeightAt(rx, rz));
    rainDrops.push({
      x: rx,
      y: gh + Math.random() * (10.5 - gh),
      z: rz,
      speed: 9.5 + Math.random() * 4.5,
      floorY: gh,
    });
  }

  // ---------------------------------------------------------------------------
  // 7. Runoff Water Flow Streaks along the hillside creek into the Lake
  // ---------------------------------------------------------------------------
  const RUNOFF_COUNT = 32;
  const runoffDropGeo = new THREE.SphereGeometry(0.095, 8, 8);
  disposables.push(runoffDropGeo);
  const runoffDropMat = new THREE.MeshBasicMaterial({
    color: '#38bdf8',
    transparent: true,
    opacity: 0.9,
  });
  disposables.push(runoffDropMat);
  const runoffDropsMesh = new THREE.InstancedMesh(runoffDropGeo, runoffDropMat, RUNOFF_COUNT);
  runoffDropsMesh.frustumCulled = false;
  group.add(runoffDropsMesh);

  const runoffCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-8.4, groundHeightAt(-8.4, 0.25) + 0.08, 0.25),
    new THREE.Vector3(-6.4, groundHeightAt(-6.4, 1.55) + 0.08, 1.55),
    new THREE.Vector3(-4.2, groundHeightAt(-4.2, 2.65) + 0.08, 2.65),
    new THREE.Vector3(-2.3, groundHeightAt(-2.3, 3.35) + 0.08, 3.35),
    new THREE.Vector3(-0.8, WATER_LEVEL + 0.06, 3.7),
  ]);

  const runoffDrops: RunoffDrop[] = [];
  for (let i = 0; i < RUNOFF_COUNT; i++) {
    runoffDrops.push({
      t: Math.random(),
      speed: 0.22 + Math.random() * 0.14,
      offset: (Math.random() - 0.5) * 0.18,
    });
  }

  // ---------------------------------------------------------------------------
  // Per-Frame Update (Zero GC!)
  // ---------------------------------------------------------------------------
  const updateParticles = (
    dt: number,
    elapsed: number,
    emissionNorm: number,
    cloudAcidity: number,
    rainIntensity: number
  ) => {
    // 1. Factory Smoke Plumes
    const activeSmokeRatio = 0.2 + emissionNorm * 0.8;
    smokeMat.color.copy(_smokeClean).lerp(_smokePolluted, emissionNorm);
    smokeMat.opacity = 0.3 + emissionNorm * 0.54;

    for (let i = 0; i < SMOKE_COUNT; i++) {
      const p = smokeData[i];
      p.age += dt;
      if (p.age >= p.life) p.age -= p.life;

      const progress = p.age / p.life;
      const tip = chimneyTips[p.tipIdx];
      const visible = i / SMOKE_COUNT < activeSmokeRatio;

      if (!visible) {
        _dummy.scale.setScalar(0);
        _dummy.updateMatrix();
        smokeMesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }

      const windBend = progress * progress * 3.4;
      const sx = tip.x + p.offsetX + p.driftX * progress - windBend;
      const sy = tip.y + p.riseSpeed * p.age;
      const sz = tip.z + p.offsetZ + p.driftZ * progress;

      const puffScale = (0.35 + progress * 1.45) * (1 - Math.pow(progress, 3) * 0.75) * (0.55 + emissionNorm * 0.75);
      _dummy.position.set(sx, sy, sz);
      _dummy.rotation.set(elapsed * p.rotSpeed, elapsed * p.rotSpeed * 0.7, 0);
      _dummy.scale.setScalar(Math.max(0.01, puffScale));
      _dummy.updateMatrix();
      smokeMesh.setMatrixAt(i, _dummy.matrix);
    }
    smokeMesh.instanceMatrix.needsUpdate = true;

    // 2. SO2 & NO2 Gas Particles rising from stacks into cloud deck
    for (let i = 0; i < GAS_COUNT; i++) {
      const g = gasData[i];
      g.age += dt * (0.7 + emissionNorm * 0.7);
      if (g.age >= g.life) g.age -= g.life;

      const active = i / GAS_COUNT < emissionNorm;
      if (!active) {
        _dummy.scale.setScalar(0);
        _dummy.updateMatrix();
        gasMesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }

      const t = g.age / g.life;
      const tip = chimneyTips[g.tipIdx];
      const targetX = 1.5 + g.spread * 2.2 - t * 4.5;
      const gx = THREE.MathUtils.lerp(tip.x, targetX, t) + Math.sin(elapsed * 2.4 + g.phase + t * 5.0) * 0.28;
      const gy = THREE.MathUtils.lerp(tip.y + 0.3, 10.9, Math.pow(t, 0.82));
      const gz = THREE.MathUtils.lerp(tip.z, 0.1 + g.spread * 0.6, t) + Math.cos(elapsed * 2.0 + g.phase) * 0.2;

      const pulseScale = (1 - Math.pow(t, 4)) * (0.88 + 0.24 * Math.sin(elapsed * 5 + g.phase));
      _dummy.position.set(gx, gy, gz);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.setScalar(Math.max(0.01, pulseScale));
      _dummy.updateMatrix();
      gasMesh.setMatrixAt(i, _dummy.matrix);
    }
    gasMesh.instanceMatrix.needsUpdate = true;

    // 3. Flow Arrows (Gas, Vapor, Cloud Transport)
    gasArrowMat.opacity = emissionNorm > 0.03 ? 0.32 + emissionNorm * 0.64 : 0.0;
    cloudFlowArrowMat.opacity = cloudAcidity > 0.05 ? 0.28 + cloudAcidity * 0.66 : 0.0;

    for (let i = 0; i < flowArrows.length; i++) {
      const fa = flowArrows[i];
      const show =
        fa.kind === 'vapor' ||
        (fa.kind === 'gas' && emissionNorm > 0.03) ||
        (fa.kind === 'cloud' && cloudAcidity > 0.05);

      if (!show) {
        fa.head.visible = false;
        continue;
      }
      fa.head.visible = true;
      const u = (elapsed * fa.speed + fa.offset) % 1;
      fa.curve.getPointAt(u, _vecA);
      fa.curve.getTangentAt(u, _vecB).normalize();
      fa.head.position.copy(_vecA);
      _quat.setFromUnitVectors(_up, _vecB);
      fa.head.quaternion.copy(_quat);
    }

    // 4. Water Vapor (H2O) rising from Lake & Cooling Tower
    for (let i = 0; i < VAPOR_COUNT; i++) {
      const v = vaporData[i];
      v.age += dt;
      if (v.age >= v.life) v.age -= v.life;

      const t = v.age / v.life;
      const isTower = i < 14;
      const baseOriginY = isTower ? coolingTowerTip.y : WATER_LEVEL + 0.2;
      const vx = v.startX - t * (isTower ? 4.5 : 0.8) + Math.sin(elapsed * 1.6 + v.phase + t * 4) * 0.35;
      const vy = THREE.MathUtils.lerp(baseOriginY, 10.6, t);
      const vz = v.startZ * (1 - t * 0.72) + Math.cos(elapsed * 1.3 + v.phase) * 0.25;

      const s = Math.sin(t * Math.PI) * 1.08;
      _dummy.position.set(vx, vy, vz);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.setScalar(Math.max(0.01, s));
      _dummy.updateMatrix();
      vaporMesh.setMatrixAt(i, _dummy.matrix);
    }
    vaporMesh.instanceMatrix.needsUpdate = true;

    // 5. Acid Droplets (H2SO4 / HNO3) forming inside the cloud
    for (let i = 0; i < ACID_NODE_COUNT; i++) {
      const n = acidNodes[i];
      const active = i / ACID_NODE_COUNT < cloudAcidity;
      if (!active) {
        _dummy.scale.setScalar(0);
        _dummy.updateMatrix();
        acidNodeMesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }

      const bob = Math.sin(elapsed * 2.3 + n.phase) * 0.22;
      const drift = Math.cos(elapsed * 1.1 + n.phase) * 0.35;
      _dummy.position.set(n.baseX + drift, n.baseY + bob, n.baseZ);
      _dummy.rotation.set(elapsed + n.phase, elapsed * 0.8, 0);
      _dummy.scale.setScalar(0.9 + 0.3 * Math.sin(elapsed * 4.0 + n.phase));
      _dummy.updateMatrix();
      acidNodeMesh.setMatrixAt(i, _dummy.matrix);
    }
    acidNodeMesh.instanceMatrix.needsUpdate = true;

    // 6. Rain Streaks (Crisp sky-blue at 0% -> vivid golden-amber acid rain at high pollution)
    const activeRainRatio = 0.28 + rainIntensity * 0.72;
    rainMat.color.copy(_rainClean).lerp(_rainAcid, cloudAcidity);
    rainMat.opacity = 0.54 + rainIntensity * 0.38;

    const speedMult = 0.85 + rainIntensity * 0.55;
    for (let i = 0; i < RAIN_COUNT; i++) {
      const r = rainDrops[i];
      if (i / RAIN_COUNT >= activeRainRatio) {
        _dummy.scale.setScalar(0);
        _dummy.updateMatrix();
        rainMesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }

      r.y -= r.speed * speedMult * dt;
      r.x -= 0.7 * dt;
      if (r.y < r.floorY) {
        r.x = -15.0 + ((i * 7.31 + elapsed * 3.1) % 16.5);
        r.y = 10.6 - (i % 5) * 0.25;
        r.floorY = Math.max(WATER_LEVEL, groundHeightAt(r.x, r.z));
      }

      _dummy.position.set(r.x, r.y, r.z);
      _dummy.rotation.set(0, 0, -0.07);
      _dummy.scale.set(1 + cloudAcidity * 0.38, 0.85 + rainIntensity * 0.48, 1 + cloudAcidity * 0.38);
      _dummy.updateMatrix();
      rainMesh.setMatrixAt(i, _dummy.matrix);
    }
    rainMesh.instanceMatrix.needsUpdate = true;

    // 7. Surface Runoff Stream Droplets
    _colorA.copy(_rainClean).lerp(_rainAcid, cloudAcidity * 0.92);
    runoffDropMat.color.copy(_colorA);
    runoffDropMat.opacity = 0.45 + rainIntensity * 0.5;

    for (let i = 0; i < RUNOFF_COUNT; i++) {
      const rd = runoffDrops[i];
      rd.t = (rd.t + rd.speed * (0.6 + rainIntensity * 0.9) * dt) % 1;
      runoffCurve.getPointAt(rd.t, _vecA);
      _dummy.position.set(_vecA.x, _vecA.y + 0.03, _vecA.z + rd.offset);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.setScalar(0.7 + rainIntensity * 0.6);
      _dummy.updateMatrix();
      runoffDropsMesh.setMatrixAt(i, _dummy.matrix);
    }
    runoffDropsMesh.instanceMatrix.needsUpdate = true;
  };

  return {
    group,
    updateParticles,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
