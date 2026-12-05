import * as THREE from 'three';
import { groundHeightAt } from './terrain';
import { ProceduralTextureSet } from './textures';

export interface IndustrialRig {
  group: THREE.Group;
  chimneyTips: THREE.Vector3[];
  coolingTowerTip: THREE.Vector3;
  updateEmission: (emissionNorm: number, elapsed: number) => void;
  dispose: () => void;
}

export function buildIndustrialComplex(textures: ProceduralTextureSet): IndustrialRig {
  const group = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];

  const baseX = 9.8;
  const baseZ = -0.4;
  const groundY = groundHeightAt(baseX, baseZ) + 0.16; // sits flush on concrete apron

  // Crisp PBR Materials with controlled envMapIntensity for rich contrast
  const brickMat = new THREE.MeshStandardMaterial({
    map: textures.factoryBrick,
    normalMap: textures.brickNormal,
    normalScale: new THREE.Vector2(1.15, 1.15),
    roughness: 0.82,
    metalness: 0.04,
    envMapIntensity: 0.45,
  });
  const concreteMat = new THREE.MeshStandardMaterial({
    map: textures.factoryConcrete,
    color: '#dce4ee',
    roughness: 0.78,
    metalness: 0.06,
    envMapIntensity: 0.55,
  });
  const darkSteelMat = new THREE.MeshStandardMaterial({
    color: '#1e293b',
    roughness: 0.36,
    metalness: 0.82,
    envMapIntensity: 1.25,
  });
  const siloMetalMat = new THREE.MeshStandardMaterial({
    map: textures.steelClean,
    color: '#e2e8f0',
    roughness: 0.25,
    metalness: 0.86,
    envMapIntensity: 1.4,
  });
  const warningRedMat = new THREE.MeshStandardMaterial({
    color: '#ef4444',
    roughness: 0.46,
    metalness: 0.08,
    envMapIntensity: 0.55,
  });
  const warningWhiteMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    roughness: 0.48,
    metalness: 0.05,
    envMapIntensity: 0.5,
  });
  const furnaceGlowMat = new THREE.MeshStandardMaterial({
    color: '#ff8a1e',
    emissive: new THREE.Color('#ff5500'),
    emissiveIntensity: 1.4,
    roughness: 0.3,
  });
  const skylightMat = new THREE.MeshPhysicalMaterial({
    color: '#38bdf8',
    roughness: 0.1,
    metalness: 0.12,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    envMapIntensity: 1.5,
  });

  disposables.push(
    brickMat,
    concreteMat,
    darkSteelMat,
    siloMetalMat,
    warningRedMat,
    warningWhiteMat,
    furnaceGlowMat,
    skylightMat
  );

  // 1. Main Factory Hall with Sawtooth Roof (ExtrudeGeometry)
  const hallShape = new THREE.Shape();
  hallShape.moveTo(-2.4, 0);
  hallShape.lineTo(2.4, 0);
  hallShape.lineTo(2.4, 1.85);
  hallShape.lineTo(1.6, 2.55);
  hallShape.lineTo(1.6, 1.85);
  hallShape.lineTo(0.4, 2.55);
  hallShape.lineTo(0.4, 1.85);
  hallShape.lineTo(-0.8, 2.55);
  hallShape.lineTo(-0.8, 1.85);
  hallShape.lineTo(-2.4, 2.55);
  hallShape.closePath();

  const hallGeo = new THREE.ExtrudeGeometry(hallShape, {
    depth: 3.6,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.04,
    bevelSegments: 2,
  });
  hallGeo.translate(0, 0, -1.8);
  disposables.push(hallGeo);

  const hallMesh = new THREE.Mesh(hallGeo, brickMat);
  hallMesh.position.set(baseX - 0.5, groundY, baseZ + 0.3);
  hallMesh.castShadow = true;
  hallMesh.receiveShadow = true;
  group.add(hallMesh);

  // Steel roof trim & skylights
  const roofTrimGeo = new THREE.BoxGeometry(5.0, 0.14, 3.8);
  disposables.push(roofTrimGeo);
  const roofTrim = new THREE.Mesh(roofTrimGeo, darkSteelMat);
  roofTrim.position.set(baseX - 0.5, groundY + 1.85, baseZ + 0.3);
  group.add(roofTrim);

  // Glowing furnace windows along front wall with dark steel frames
  const windowFrameGeo = new THREE.BoxGeometry(0.75, 0.52, 0.08);
  const windowGeo = new THREE.BoxGeometry(0.62, 0.4, 0.12);
  disposables.push(windowFrameGeo, windowGeo);
  for (let i = 0; i < 4; i++) {
    const wx = baseX - 2.05 + i * 1.05;
    const frame = new THREE.Mesh(windowFrameGeo, darkSteelMat);
    frame.position.set(wx, groundY + 0.95, baseZ + 2.13);
    group.add(frame);

    const win = new THREE.Mesh(windowGeo, furnaceGlowMat);
    win.position.set(wx, groundY + 0.95, baseZ + 2.15);
    group.add(win);
  }

  // Skylight panels on sawtooth slopes
  const skyGeo = new THREE.BoxGeometry(0.12, 0.55, 3.2);
  disposables.push(skyGeo);
  [-0.8, 0.4, 1.6].forEach((sx) => {
    const sky = new THREE.Mesh(skyGeo, skylightMat);
    sky.position.set(baseX - 0.5 + sx + 0.02, groundY + 2.2, baseZ + 0.3);
    group.add(sky);
  });

  // 2. Hyperbolic Cooling Tower (LatheGeometry)
  const towerProfile: THREE.Vector2[] = [];
  for (let i = 0; i <= 14; i++) {
    const t = i / 14;
    const y = t * 3.4;
    const r = 1.08 - 0.42 * Math.sin(t * Math.PI * 0.85) + 0.12 * t * t;
    towerProfile.push(new THREE.Vector2(r, y));
  }
  const towerGeo = new THREE.LatheGeometry(towerProfile, 28);
  disposables.push(towerGeo);

  const coolingTower = new THREE.Mesh(towerGeo, concreteMat);
  const ctX = baseX + 2.45;
  const ctZ = baseZ + 1.4;
  coolingTower.position.set(ctX, groundY, ctZ);
  coolingTower.castShadow = true;
  coolingTower.receiveShadow = true;
  group.add(coolingTower);

  // Dark interior throat of cooling tower
  const ctThroatGeo = new THREE.CylinderGeometry(0.7, 0.5, 0.4, 24);
  disposables.push(ctThroatGeo);
  const ctThroat = new THREE.Mesh(ctThroatGeo, darkSteelMat);
  ctThroat.position.set(ctX, groundY + 3.22, ctZ);
  group.add(ctThroat);

  const coolingTowerTip = new THREE.Vector3(ctX, groundY + 3.45, ctZ);

  // 3. Twin Chemical Silos + Connecting Overhead Pipes
  const siloGeo = new THREE.CylinderGeometry(0.62, 0.62, 2.3, 24);
  const siloDomeGeo = new THREE.SphereGeometry(0.62, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2);
  const siloBandGeo = new THREE.TorusGeometry(0.635, 0.032, 8, 24);
  siloBandGeo.rotateX(Math.PI / 2);
  disposables.push(siloGeo, siloDomeGeo, siloBandGeo);

  [-2.6, -1.2].forEach((offsetZ) => {
    const sx = baseX - 2.9;
    const sz = baseZ + offsetZ;
    const silo = new THREE.Mesh(siloGeo, siloMetalMat);
    silo.position.set(sx, groundY + 1.15, sz);
    silo.castShadow = true;
    silo.receiveShadow = true;
    group.add(silo);

    const dome = new THREE.Mesh(siloDomeGeo, siloMetalMat);
    dome.position.set(sx, groundY + 2.3, sz);
    group.add(dome);

    [0.75, 1.65].forEach((by) => {
      const band = new THREE.Mesh(siloBandGeo, darkSteelMat);
      band.position.set(sx, groundY + by, sz);
      group.add(band);
    });

    // Connecting pipe into factory hall
    const pipeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(sx, groundY + 2.1, sz),
      new THREE.Vector3(sx + 0.9, groundY + 2.4, sz),
      new THREE.Vector3(baseX - 1.5, groundY + 1.9, baseZ + offsetZ * 0.4),
    ]);
    const pipeGeo = new THREE.TubeGeometry(pipeCurve, 16, 0.1, 8, false);
    disposables.push(pipeGeo);
    const pipe = new THREE.Mesh(pipeGeo, darkSteelMat);
    pipe.castShadow = true;
    group.add(pipe);
  });

  // 4. Three Tall Industrial Smokestacks (Composite multi-part chimneys)
  const chimneyConfigs = [
    { x: baseX - 1.1, z: baseZ - 1.85, height: 5.2, baseR: 0.44, topR: 0.28 },
    { x: baseX + 0.35, z: baseZ - 2.1, height: 6.1, baseR: 0.48, topR: 0.3 },
    { x: baseX + 1.8, z: baseZ - 1.55, height: 4.8, baseR: 0.4, topR: 0.26 },
  ];

  const chimneyTips: THREE.Vector3[] = [];
  const chimneyRimGlows: THREE.Mesh[] = [];

  chimneyConfigs.forEach((cfg) => {
    const stackGroup = new THREE.Group();
    stackGroup.position.set(cfg.x, groundY, cfg.z);

    // Concrete octagonal base plinth
    const plinthGeo = new THREE.CylinderGeometry(cfg.baseR * 1.4, cfg.baseR * 1.6, 0.7, 8);
    disposables.push(plinthGeo);
    const plinth = new THREE.Mesh(plinthGeo, concreteMat);
    plinth.position.y = 0.35;
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    stackGroup.add(plinth);

    // Main tapered brick shaft
    const shaftGeo = new THREE.CylinderGeometry(cfg.topR, cfg.baseR, cfg.height, 22);
    disposables.push(shaftGeo);
    const shaft = new THREE.Mesh(shaftGeo, brickMat);
    shaft.position.y = 0.7 + cfg.height / 2;
    shaft.castShadow = true;
    shaft.receiveShadow = true;
    stackGroup.add(shaft);

    // Crisp aviation warning bands near top
    const bandH = 0.36;
    const bandY1 = 0.7 + cfg.height - 0.76;
    const bandY2 = 0.7 + cfg.height - 0.4;
    const rBand1 = THREE.MathUtils.lerp(cfg.baseR, cfg.topR, (cfg.height - 0.76) / cfg.height) + 0.016;
    const rBand2 = THREE.MathUtils.lerp(cfg.baseR, cfg.topR, (cfg.height - 0.4) / cfg.height) + 0.016;

    const band1Geo = new THREE.CylinderGeometry(rBand1 * 0.98, rBand1, bandH, 22);
    const band2Geo = new THREE.CylinderGeometry(rBand2 * 0.98, rBand2, bandH, 22);
    disposables.push(band1Geo, band2Geo);

    const band1 = new THREE.Mesh(band1Geo, warningRedMat);
    band1.position.y = bandY1;
    stackGroup.add(band1);

    const band2 = new THREE.Mesh(band2Geo, warningWhiteMat);
    band2.position.y = bandY2;
    stackGroup.add(band2);

    // Steel collar rim at mouth
    const collarGeo = new THREE.TorusGeometry(cfg.topR + 0.03, 0.055, 8, 22);
    collarGeo.rotateX(Math.PI / 2);
    disposables.push(collarGeo);
    const collar = new THREE.Mesh(collarGeo, darkSteelMat);
    collar.position.y = 0.7 + cfg.height;
    stackGroup.add(collar);

    // Glowing heat core inside mouth
    const throatGeo = new THREE.CircleGeometry(cfg.topR * 0.85, 16);
    throatGeo.rotateX(-Math.PI / 2);
    disposables.push(throatGeo);
    const throat = new THREE.Mesh(throatGeo, furnaceGlowMat);
    throat.position.y = 0.7 + cfg.height - 0.05;
    stackGroup.add(throat);
    chimneyRimGlows.push(throat);

    group.add(stackGroup);
    chimneyTips.push(new THREE.Vector3(cfg.x, groundY + 0.7 + cfg.height + 0.05, cfg.z));
  });

  const updateEmission = (emissionNorm: number, elapsed: number) => {
    const flicker = 0.9 + 0.1 * Math.sin(elapsed * 5.2);
    furnaceGlowMat.emissiveIntensity = (0.2 + emissionNorm * 2.1) * flicker;
  };

  return {
    group,
    chimneyTips,
    coolingTowerTip,
    updateEmission,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}

export interface ForestRig {
  group: THREE.Group;
  updateForest: (damageLevel: number, elapsed: number) => void;
  dispose: () => void;
}

// Rich, vibrant botanical greens transitioning cleanly to vivid autumn-yellow and scorched brown
const _pineLush1 = new THREE.Color('#136b32');
const _pineLush2 = new THREE.Color('#1d873e');
const _oakLush1 = new THREE.Color('#27993c');
const _oakLush2 = new THREE.Color('#3eb347');
const _shrubLush = new THREE.Color('#2d943c');
const _leafYellow = new THREE.Color('#e0a818');
const _leafDead = new THREE.Color('#6b3b18');
const _trunkClean = new THREE.Color('#5e3d23');
const _trunkDry = new THREE.Color('#695c50');
const _workColor = new THREE.Color();

function createSculptedPineTierGeometry(radius: number, height: number, yOffset: number, lobes: number): THREE.BufferGeometry {
  const geo = new THREE.ConeGeometry(radius, height, 18, 3, false);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const r = Math.hypot(x, z);
    if (r > 0.02) {
      const angle = Math.atan2(z, x);
      const lobe = 1 + 0.16 * Math.sin(angle * lobes) + 0.08 * Math.cos(angle * (lobes + 2));
      const droop = -0.09 * (r / radius);
      pos.setXYZ(i, x * lobe, y + droop, z * lobe);
    }
  }
  geo.translate(0, yOffset, 0);
  geo.computeVertexNormals();
  return geo;
}

function createSculptedCrownGeometry(radius: number): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(radius, 2);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const n = 1 + 0.12 * Math.sin(x * 5.2 + y * 4.1) * Math.cos(z * 4.8);
    pos.setXYZ(i, x * n, y * (0.86 + 0.08 * Math.sin(x * 3)), z * n);
  }
  geo.computeVertexNormals();
  return geo;
}

export function buildForest(textures: ProceduralTextureSet): ForestRig {
  const group = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];

  // 38 Trees across the left hillside (24 detailed mountain pines + 14 broadleaf oaks)
  const pineCoords: [number, number, number][] = [
    [-14.8, -4.6, 1.18],
    [-13.1, -5.9, 1.28],
    [-11.2, -6.2, 1.15],
    [-15.3, -1.9, 1.22],
    [-13.5, -2.5, 1.35],
    [-11.7, -3.2, 1.3],
    [-8.4, -3.7, 0.98],
    [-14.6, 0.8, 1.12],
    [-10.7, -1.1, 1.2],
    [-7.3, -2.0, 0.94],
    [-11.4, 1.9, 1.14],
    [-11.8, -8.2, 1.24],
    [-7.4, -6.4, 0.96],
    [-16.2, -0.2, 1.18],
    [-10.4, -5.0, 1.18],
    [-14.2, -3.5, 1.22],
    [-6.6, -4.2, 0.9],
    [-12.9, -7.2, 1.2],
    [-15.9, -3.6, 1.26],
    [-9.5, -6.8, 1.08],
    [-13.9, 1.8, 1.05],
    [-8.9, -0.3, 0.95],
    [-16.5, -5.5, 1.25],
    [-12.2, 0.6, 1.16],
  ];

  const oakCoords: [number, number, number][] = [
    [-9.2, -5.6, 1.08],
    [-10.0, -3.4, 1.15],
    [-12.6, -0.4, 1.26],
    [-9.0, -1.6, 1.08],
    [-13.6, 2.8, 1.04],
    [-9.8, 1.5, 1.02],
    [-9.6, -7.9, 1.14],
    [-15.8, -6.8, 1.24],
    [-15.4, 3.6, 1.02],
    [-8.1, -4.8, 0.96],
    [-12.5, -4.1, 1.22],
    [-7.7, 1.2, 0.94],
    [-10.6, 3.1, 0.98],
    [-14.4, -1.0, 1.16],
  ];

  const pineCount = pineCoords.length;
  const oakCount = oakCoords.length;

  const barkMat = new THREE.MeshStandardMaterial({
    map: textures.treeBark,
    normalMap: textures.barkNormal,
    normalScale: new THREE.Vector2(1.1, 1.1),
    color: 0xffffff,
    roughness: 0.88,
    metalness: 0.02,
    envMapIntensity: 0.4,
  });
  const foliageMat = new THREE.MeshStandardMaterial({
    map: textures.foliageDetail,
    normalMap: textures.foliageNormal,
    normalScale: new THREE.Vector2(1.15, 1.15),
    color: 0xffffff,
    roughness: 0.72,
    metalness: 0.02,
    envMapIntensity: 0.45,
  });
  disposables.push(barkMat, foliageMat);

  // --- A. Mountain Pines (Tapered root-flared trunk + 3 radial bough branches + 4 sculpted tiers) ---
  const pineTrunkGeo = new THREE.CylinderGeometry(0.065, 0.21, 1.9, 10);
  pineTrunkGeo.translate(0, 0.95, 0);
  const pineBranchGeo = new THREE.CylinderGeometry(0.018, 0.045, 0.78, 6);
  pineBranchGeo.rotateZ(Math.PI / 2.8);
  pineBranchGeo.translate(0.32, 1.42, 0);
  disposables.push(pineTrunkGeo, pineBranchGeo);

  const pineTrunks = new THREE.InstancedMesh(pineTrunkGeo, barkMat, pineCount);
  const pineBranchesA = new THREE.InstancedMesh(pineBranchGeo, barkMat, pineCount);
  const pineBranchesB = new THREE.InstancedMesh(pineBranchGeo, barkMat, pineCount);
  const pineBranchesC = new THREE.InstancedMesh(pineBranchGeo, barkMat, pineCount);
  pineTrunks.castShadow = true;
  pineTrunks.receiveShadow = true;
  pineBranchesA.castShadow = true;
  pineBranchesB.castShadow = true;
  pineBranchesC.castShadow = true;

  const pTier1Geo = createSculptedPineTierGeometry(0.92, 1.15, 1.28, 7);
  const pTier2Geo = createSculptedPineTierGeometry(0.76, 1.04, 1.84, 6);
  const pTier3Geo = createSculptedPineTierGeometry(0.56, 0.92, 2.38, 6);
  const pTier4Geo = createSculptedPineTierGeometry(0.35, 0.75, 2.86, 5);
  disposables.push(pTier1Geo, pTier2Geo, pTier3Geo, pTier4Geo);

  const pTier1 = new THREE.InstancedMesh(pTier1Geo, foliageMat, pineCount);
  const pTier2 = new THREE.InstancedMesh(pTier2Geo, foliageMat, pineCount);
  const pTier3 = new THREE.InstancedMesh(pTier3Geo, foliageMat, pineCount);
  const pTier4 = new THREE.InstancedMesh(pTier4Geo, foliageMat, pineCount);
  [pTier1, pTier2, pTier3, pTier4].forEach((m) => {
    m.castShadow = true;
    m.receiveShadow = true;
  });

  // --- B. Broadleaf Oaks (Sturdy trunk + 3 forked upper limbs + 5-cluster organic crown) ---
  const oakTrunkGeo = new THREE.CylinderGeometry(0.11, 0.24, 1.48, 10);
  oakTrunkGeo.translate(0, 0.74, 0);
  const oakLimbGeo = new THREE.CylinderGeometry(0.032, 0.085, 0.98, 7);
  oakLimbGeo.rotateZ(Math.PI / 4.2);
  oakLimbGeo.translate(0.28, 1.56, 0);
  disposables.push(oakTrunkGeo, oakLimbGeo);

  const oakTrunks = new THREE.InstancedMesh(oakTrunkGeo, barkMat, oakCount);
  const oakLimb1 = new THREE.InstancedMesh(oakLimbGeo, barkMat, oakCount);
  const oakLimb2 = new THREE.InstancedMesh(oakLimbGeo, barkMat, oakCount);
  const oakLimb3 = new THREE.InstancedMesh(oakLimbGeo, barkMat, oakCount);
  [oakTrunks, oakLimb1, oakLimb2, oakLimb3].forEach((m) => {
    m.castShadow = true;
    m.receiveShadow = true;
  });

  const oakCrownGeo = createSculptedCrownGeometry(0.56);
  disposables.push(oakCrownGeo);
  const OAK_CROWN_CLUSTERS = 5;
  const oakCrowns = new THREE.InstancedMesh(oakCrownGeo, foliageMat, oakCount * OAK_CROWN_CLUSTERS);
  oakCrowns.castShadow = true;
  oakCrowns.receiveShadow = true;

  const crownOffsets: [number, number, number, number][] = [
    [0, 2.25, 0, 1.15],
    [0.44, 1.98, 0.2, 0.88],
    [-0.42, 2.02, -0.18, 0.9],
    [0.12, 2.06, -0.44, 0.85],
    [-0.14, 1.94, 0.42, 0.86],
  ];

  // --- C. Forest Floor Shrubs & Bushes (26 shrubs) ---
  const shrubCoords: [number, number, number][] = [
    [-13.8, -4.9, 0.52],
    [-12.1, -5.2, 0.48],
    [-10.2, -5.9, 0.5],
    [-14.2, -1.6, 0.56],
    [-12.2, -2.1, 0.46],
    [-9.6, -2.5, 0.5],
    [-8.1, -2.8, 0.44],
    [-13.0, 0.6, 0.52],
    [-11.0, 0.4, 0.48],
    [-9.2, 0.3, 0.45],
    [-12.8, 2.2, 0.48],
    [-10.4, 2.3, 0.44],
    [-8.4, 1.6, 0.42],
    [-7.1, -0.6, 0.44],
    [-14.9, -3.1, 0.55],
    [-11.2, -7.2, 0.52],
    [-8.6, -6.9, 0.46],
    [-15.5, 1.8, 0.5],
    [-7.3, -3.4, 0.42],
    [-10.8, -4.1, 0.5],
    [-13.4, -3.8, 0.48],
    [-9.9, -0.6, 0.44],
    [-11.8, 1.1, 0.46],
    [-14.6, -5.8, 0.52],
    [-6.9, -5.2, 0.4],
    [-8.8, -4.1, 0.44],
  ];
  const shrubGeo = createSculptedCrownGeometry(0.45);
  disposables.push(shrubGeo);
  const shrubs = new THREE.InstancedMesh(shrubGeo, foliageMat, shrubCoords.length);
  shrubs.castShadow = true;
  shrubs.receiveShadow = true;

  const dummy = new THREE.Object3D();
  const pineBaseY: number[] = [];
  const pineYaws: number[] = [];
  const oakBaseY: number[] = [];
  const oakYaws: number[] = [];
  const shrubBaseY: number[] = [];

  for (let i = 0; i < pineCount; i++) {
    const [tx, tz, ts] = pineCoords[i];
    const ty = groundHeightAt(tx, tz) - 0.05;
    pineBaseY.push(ty);
    const yaw = (i * 1.93) % (Math.PI * 2);
    pineYaws.push(yaw);

    dummy.position.set(tx, ty, tz);
    dummy.rotation.set(0, yaw, 0);
    dummy.scale.setScalar(ts);
    dummy.updateMatrix();
    pineTrunks.setMatrixAt(i, dummy.matrix);
    pineTrunks.setColorAt(i, _trunkClean);

    pineBranchesA.setMatrixAt(i, dummy.matrix);
    pineBranchesA.setColorAt(i, _trunkClean);

    dummy.rotation.set(0, yaw + (Math.PI * 2) / 3, 0);
    dummy.updateMatrix();
    pineBranchesB.setMatrixAt(i, dummy.matrix);
    pineBranchesB.setColorAt(i, _trunkClean);

    dummy.rotation.set(0, yaw + (Math.PI * 4) / 3, 0);
    dummy.updateMatrix();
    pineBranchesC.setMatrixAt(i, dummy.matrix);
    pineBranchesC.setColorAt(i, _trunkClean);
  }

  for (let i = 0; i < oakCount; i++) {
    const [tx, tz, ts] = oakCoords[i];
    const ty = groundHeightAt(tx, tz) - 0.05;
    oakBaseY.push(ty);
    const yaw = (i * 2.37 + 0.7) % (Math.PI * 2);
    oakYaws.push(yaw);

    dummy.position.set(tx, ty, tz);
    dummy.rotation.set(0, yaw, 0);
    dummy.scale.setScalar(ts);
    dummy.updateMatrix();
    oakTrunks.setMatrixAt(i, dummy.matrix);
    oakTrunks.setColorAt(i, _trunkClean);

    oakLimb1.setMatrixAt(i, dummy.matrix);
    oakLimb1.setColorAt(i, _trunkClean);

    dummy.rotation.set(0, yaw + (Math.PI * 2) / 3, 0);
    dummy.updateMatrix();
    oakLimb2.setMatrixAt(i, dummy.matrix);
    oakLimb2.setColorAt(i, _trunkClean);

    dummy.rotation.set(0, yaw + (Math.PI * 4) / 3, 0);
    dummy.updateMatrix();
    oakLimb3.setMatrixAt(i, dummy.matrix);
    oakLimb3.setColorAt(i, _trunkClean);
  }

  for (let i = 0; i < shrubCoords.length; i++) {
    const [sx, sz] = shrubCoords[i];
    shrubBaseY.push(groundHeightAt(sx, sz) - 0.04);
  }

  [pineTrunks, pineBranchesA, pineBranchesB, pineBranchesC, oakTrunks, oakLimb1, oakLimb2, oakLimb3].forEach((m) => {
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    m.computeBoundingSphere();
  });

  group.add(
    pineTrunks,
    pineBranchesA,
    pineBranchesB,
    pineBranchesC,
    pTier1,
    pTier2,
    pTier3,
    pTier4,
    oakTrunks,
    oakLimb1,
    oakLimb2,
    oakLimb3,
    oakCrowns,
    shrubs
  );

  let lastDamage = -1;

  const updateForest = (damageLevel: number, elapsed: number) => {
    const sway = Math.sin(elapsed * 1.45) * 0.022;
    const needsColorUpdate = Math.abs(damageLevel - lastDamage) > 0.008;
    if (needsColorUpdate) {
      lastDamage = damageLevel;
    }

    // 1. Update Mountain Pines
    for (let i = 0; i < pineCount; i++) {
      const [tx, tz, ts] = pineCoords[i];
      const ty = pineBaseY[i];
      const yaw = pineYaws[i];
      const localDmg = THREE.MathUtils.clamp(damageLevel * (0.86 + 0.28 * ((i % 4) / 3)), 0, 1);
      const canopyRetention = 1 - THREE.MathUtils.smoothstep(localDmg, 0.35, 0.98) * 0.92;
      const droop = localDmg * 0.05;

      dummy.position.set(tx, ty, tz);
      dummy.rotation.set(droop, yaw + sway * (1 + (i % 3) * 0.15), sway * 0.5);

      const s1 = ts * THREE.MathUtils.clamp(canopyRetention * 1.05, 0.02, 1.1);
      dummy.scale.set(s1, ts * THREE.MathUtils.lerp(1, 0.45, localDmg), s1);
      dummy.updateMatrix();
      pTier1.setMatrixAt(i, dummy.matrix);

      const s2 = ts * THREE.MathUtils.clamp(canopyRetention * 0.96, 0.02, 1.1);
      dummy.scale.set(s2, ts * THREE.MathUtils.lerp(1, 0.4, localDmg), s2);
      dummy.updateMatrix();
      pTier2.setMatrixAt(i, dummy.matrix);

      const s3 = ts * THREE.MathUtils.clamp(canopyRetention * 0.9, 0.02, 1.1);
      dummy.scale.set(s3, ts * THREE.MathUtils.lerp(1, 0.35, localDmg), s3);
      dummy.updateMatrix();
      pTier3.setMatrixAt(i, dummy.matrix);

      const s4 = ts * THREE.MathUtils.clamp(canopyRetention * 0.85, 0.02, 1.1);
      dummy.scale.set(s4, ts * THREE.MathUtils.lerp(1, 0.32, localDmg), s4);
      dummy.updateMatrix();
      pTier4.setMatrixAt(i, dummy.matrix);

      if (needsColorUpdate) {
        const baseGreen = i % 2 === 0 ? _pineLush1 : _pineLush2;
        if (localDmg < 0.48) {
          _workColor.copy(baseGreen).lerp(_leafYellow, localDmg / 0.48);
        } else {
          _workColor.copy(_leafYellow).lerp(_leafDead, (localDmg - 0.48) / 0.52);
        }
        pTier1.setColorAt(i, _workColor);
        pTier2.setColorAt(i, _workColor);
        pTier3.setColorAt(i, _workColor);
        pTier4.setColorAt(i, _workColor);

        _workColor.copy(_trunkClean).lerp(_trunkDry, localDmg);
        pineTrunks.setColorAt(i, _workColor);
        pineBranchesA.setColorAt(i, _workColor);
        pineBranchesB.setColorAt(i, _workColor);
        pineBranchesC.setColorAt(i, _workColor);
      }
    }

    // 2. Update Broadleaf Oaks
    for (let i = 0; i < oakCount; i++) {
      const [tx, tz, ts] = oakCoords[i];
      const ty = oakBaseY[i];
      const yaw = oakYaws[i];
      const cosY = Math.cos(yaw);
      const sinY = Math.sin(yaw);
      const localDmg = THREE.MathUtils.clamp(damageLevel * (0.88 + 0.25 * ((i % 3) / 2)), 0, 1);
      const retention = 1 - THREE.MathUtils.smoothstep(localDmg, 0.3, 0.96) * 0.94;

      for (let c = 0; c < OAK_CROWN_CLUSTERS; c++) {
        const idx = i * OAK_CROWN_CLUSTERS + c;
        const [ox, oy, oz, os] = crownOffsets[c];
        const rx = ox * cosY - oz * sinY;
        const rz = ox * sinY + oz * cosY;

        dummy.position.set(tx + rx * ts, ty + oy * ts, tz + rz * ts);
        dummy.rotation.set(sway * 0.6, yaw + c * 1.1, sway * 0.5);
        const cs = ts * os * THREE.MathUtils.clamp(retention, 0.015, 1.1);
        dummy.scale.set(cs, cs * 0.88, cs);
        dummy.updateMatrix();
        oakCrowns.setMatrixAt(idx, dummy.matrix);

        if (needsColorUpdate) {
          const baseGreen = (i + c) % 2 === 0 ? _oakLush1 : _oakLush2;
          if (localDmg < 0.45) {
            _workColor.copy(baseGreen).lerp(_leafYellow, localDmg / 0.45);
          } else {
            _workColor.copy(_leafYellow).lerp(_leafDead, (localDmg - 0.45) / 0.55);
          }
          oakCrowns.setColorAt(idx, _workColor);
        }
      }

      if (needsColorUpdate) {
        _workColor.copy(_trunkClean).lerp(_trunkDry, localDmg);
        oakTrunks.setColorAt(i, _workColor);
        oakLimb1.setColorAt(i, _workColor);
        oakLimb2.setColorAt(i, _workColor);
        oakLimb3.setColorAt(i, _workColor);
      }
    }

    // 3. Update Hillside Shrubs
    for (let i = 0; i < shrubCoords.length; i++) {
      const [sx, sz, ss] = shrubCoords[i];
      const sy = shrubBaseY[i];
      const localDmg = THREE.MathUtils.clamp(damageLevel * (0.9 + 0.2 * ((i % 3) / 2)), 0, 1);
      const retain = 1 - THREE.MathUtils.smoothstep(localDmg, 0.4, 0.98) * 0.72;

      dummy.position.set(sx, sy + 0.16 * ss * retain, sz);
      dummy.rotation.set(0, (i * 1.4) % (Math.PI * 2), sway * 0.4);
      dummy.scale.set(ss * 1.15 * retain, ss * 0.72 * retain, ss * 1.15 * retain);
      dummy.updateMatrix();
      shrubs.setMatrixAt(i, dummy.matrix);

      if (needsColorUpdate) {
        if (localDmg < 0.45) {
          _workColor.copy(_shrubLush).lerp(_leafYellow, localDmg / 0.45);
        } else {
          _workColor.copy(_leafYellow).lerp(_leafDead, (localDmg - 0.45) / 0.55);
        }
        shrubs.setColorAt(i, _workColor);
      }
    }

    [pTier1, pTier2, pTier3, pTier4, oakCrowns, shrubs].forEach((m) => {
      m.instanceMatrix.needsUpdate = true;
      m.computeBoundingSphere();
    });

    if (needsColorUpdate) {
      [
        pTier1,
        pTier2,
        pTier3,
        pTier4,
        pineTrunks,
        pineBranchesA,
        pineBranchesB,
        pineBranchesC,
        oakCrowns,
        oakTrunks,
        oakLimb1,
        oakLimb2,
        oakLimb3,
        shrubs,
      ].forEach((m) => {
        if (m.instanceColor) m.instanceColor.needsUpdate = true;
      });
    }
  };

  updateForest(0, 0);

  return {
    group,
    updateForest,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}

export interface StructuresRig {
  group: THREE.Group;
  updateDamage: (damageLevel: number) => void;
  dispose: () => void;
}

const _stoneCleanTint = new THREE.Color('#fbf6ea');
const _stoneDamagedTint = new THREE.Color('#7a6f5e');
const _steelCleanTint = new THREE.Color('#e2ebf6');
const _steelRustedTint = new THREE.Color('#b44318');

export function buildMonumentAndBridge(textures: ProceduralTextureSet): StructuresRig {
  const group = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];

  // 1. Classical Limestone Monument / Pavilion (x = -5.6, z = 2.6)
  const monGroup = new THREE.Group();
  const mx = -5.6;
  const mz = 2.6;
  const my = groundHeightAt(mx, mz);
  monGroup.position.set(mx, my, mz);

  const stoneMat = new THREE.MeshStandardMaterial({
    map: textures.limestoneClean,
    normalMap: textures.stoneNormal,
    normalScale: new THREE.Vector2(0.85, 0.85),
    color: _stoneCleanTint.clone(),
    roughness: 0.68,
    metalness: 0.03,
    envMapIntensity: 0.5,
  });
  disposables.push(stoneMat);

  // Stepped stone plinth (2 steps)
  const step1Geo = new THREE.BoxGeometry(2.3, 0.22, 2.3);
  const step2Geo = new THREE.BoxGeometry(1.85, 0.2, 1.85);
  disposables.push(step1Geo, step2Geo);
  const step1 = new THREE.Mesh(step1Geo, stoneMat);
  step1.position.y = 0.11;
  step1.castShadow = true;
  step1.receiveShadow = true;
  const step2 = new THREE.Mesh(step2Geo, stoneMat);
  step2.position.y = 0.32;
  step2.castShadow = true;
  step2.receiveShadow = true;
  monGroup.add(step1, step2);

  // 4 Classical Columns
  const colGeo = new THREE.CylinderGeometry(0.11, 0.14, 1.45, 14);
  const capGeo = new THREE.BoxGeometry(0.32, 0.12, 0.32);
  disposables.push(colGeo, capGeo);
  const colOffsets: [number, number][] = [
    [-0.65, -0.65],
    [0.65, -0.65],
    [-0.65, 0.65],
    [0.65, 0.65],
  ];
  colOffsets.forEach(([cx, cz]) => {
    const col = new THREE.Mesh(colGeo, stoneMat);
    col.position.set(cx, 0.42 + 0.725, cz);
    col.castShadow = true;
    col.receiveShadow = true;
    monGroup.add(col);

    const cap = new THREE.Mesh(capGeo, stoneMat);
    cap.position.set(cx, 0.42 + 1.45 + 0.06, cz);
    cap.castShadow = true;
    monGroup.add(cap);
  });

  // Architrave & Triangular Pediment Roof (ExtrudeGeometry)
  const entGeo = new THREE.BoxGeometry(1.9, 0.18, 1.9);
  disposables.push(entGeo);
  const ent = new THREE.Mesh(entGeo, stoneMat);
  ent.position.y = 2.04;
  ent.castShadow = true;
  monGroup.add(ent);

  const pedShape = new THREE.Shape();
  pedShape.moveTo(-1.02, 0);
  pedShape.lineTo(1.02, 0);
  pedShape.lineTo(0, 0.56);
  pedShape.closePath();
  const pedGeo = new THREE.ExtrudeGeometry(pedShape, {
    depth: 1.92,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.03,
    bevelSegments: 2,
  });
  pedGeo.translate(0, 0, -0.96);
  disposables.push(pedGeo);
  const pediment = new THREE.Mesh(pedGeo, stoneMat);
  pediment.position.y = 2.13;
  pediment.castShadow = true;
  monGroup.add(pediment);

  // Central Limestone Statue / Urn Monument (LatheGeometry)
  const statuePoints = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.28, 0),
    new THREE.Vector2(0.24, 0.16),
    new THREE.Vector2(0.14, 0.34),
    new THREE.Vector2(0.26, 0.68),
    new THREE.Vector2(0.22, 0.92),
    new THREE.Vector2(0.11, 1.12),
    new THREE.Vector2(0.17, 1.28),
    new THREE.Vector2(0, 1.38),
  ];
  const statueGeo = new THREE.LatheGeometry(statuePoints, 20);
  disposables.push(statueGeo);
  const statue = new THREE.Mesh(statueGeo, stoneMat);
  statue.position.y = 0.42;
  statue.castShadow = true;
  monGroup.add(statue);

  group.add(monGroup);

  // 2. Steel Truss Arch Bridge + Wrought-Iron Railing (spanning the runoff creek at x = -3.75, z = 2.65)
  const bridgeGroup = new THREE.Group();
  const bx = -3.75;
  const bz = 2.65;
  const by = groundHeightAt(bx, bz) + 0.18;
  bridgeGroup.position.set(bx, by, bz);
  bridgeGroup.rotation.y = 0.38;

  const steelMat = new THREE.MeshStandardMaterial({
    map: textures.steelClean,
    color: _steelCleanTint.clone(),
    roughness: 0.22,
    metalness: 0.9,
    envMapIntensity: 1.5,
  });
  const deckMat = new THREE.MeshStandardMaterial({
    color: '#475569',
    roughness: 0.68,
    metalness: 0.3,
    envMapIntensity: 0.7,
  });
  disposables.push(steelMat, deckMat);

  // Stone abutments on both banks
  const abutGeo = new THREE.BoxGeometry(0.45, 0.65, 1.45);
  disposables.push(abutGeo);
  [-1.25, 1.25].forEach((ax) => {
    const abut = new THREE.Mesh(abutGeo, stoneMat);
    abut.position.set(ax, -0.08, 0);
    abut.castShadow = true;
    abut.receiveShadow = true;
    bridgeGroup.add(abut);
  });

  // Steel bridge deck
  const deckGeo = new THREE.BoxGeometry(2.6, 0.1, 1.25);
  disposables.push(deckGeo);
  const deck = new THREE.Mesh(deckGeo, deckMat);
  deck.position.set(0, 0.2, 0);
  deck.castShadow = true;
  deck.receiveShadow = true;
  bridgeGroup.add(deck);

  // Twin curved steel arches + vertical truss struts
  const postGeo = new THREE.CylinderGeometry(0.032, 0.032, 0.55, 8);
  disposables.push(postGeo);

  [-0.56, 0.56].forEach((rz) => {
    const archCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-1.25, 0.22, rz),
      new THREE.Vector3(-0.62, 0.78, rz),
      new THREE.Vector3(0, 0.96, rz),
      new THREE.Vector3(0.62, 0.78, rz),
      new THREE.Vector3(1.25, 0.22, rz),
    ]);
    const archGeo = new THREE.TubeGeometry(archCurve, 22, 0.055, 8, false);
    disposables.push(archGeo);
    const archMesh = new THREE.Mesh(archGeo, steelMat);
    archMesh.castShadow = true;
    bridgeGroup.add(archMesh);

    // Truss struts connecting arch to deck
    [-0.75, -0.35, 0, 0.35, 0.75].forEach((sx) => {
      const tNorm = 1 - Math.pow(sx / 1.25, 2);
      const strutH = Math.max(0.18, 0.74 * tNorm);
      const strutGeo = new THREE.CylinderGeometry(0.025, 0.025, strutH, 6);
      disposables.push(strutGeo);
      const strut = new THREE.Mesh(strutGeo, steelMat);
      strut.position.set(sx, 0.22 + strutH / 2, rz);
      bridgeGroup.add(strut);
    });
  });

  // Wrought-iron railing fence along the monument shore
  const fenceGroup = new THREE.Group();
  const railBarGeo = new THREE.CylinderGeometry(0.022, 0.022, 2.2, 8);
  railBarGeo.rotateX(Math.PI / 2);
  const railPostGeo = new THREE.CylinderGeometry(0.032, 0.038, 0.58, 8);
  disposables.push(railBarGeo, railPostGeo);

  const fx = -4.45;
  const fy = groundHeightAt(fx, 2.5);
  fenceGroup.position.set(fx, fy, 2.5);

  [-1.0, -0.33, 0.33, 1.0].forEach((pz) => {
    const post = new THREE.Mesh(railPostGeo, steelMat);
    post.position.set(0, 0.29, pz);
    post.castShadow = true;
    fenceGroup.add(post);
  });
  [0.24, 0.52].forEach((py) => {
    const bar = new THREE.Mesh(railBarGeo, steelMat);
    bar.position.set(0, py, 0);
    bar.castShadow = true;
    fenceGroup.add(bar);
  });

  group.add(bridgeGroup);
  group.add(fenceGroup);

  let switchedToDamagedStone = false;
  let switchedToRustedSteel = false;

  const updateDamage = (damageLevel: number) => {
    // Limestone erosion & deep pitting
    stoneMat.color.copy(_stoneCleanTint).lerp(_stoneDamagedTint, damageLevel * 0.92);
    stoneMat.roughness = THREE.MathUtils.lerp(0.68, 0.96, damageLevel);
    const nScale = THREE.MathUtils.lerp(0.85, 1.85, damageLevel);
    stoneMat.normalScale.set(nScale, nScale);

    // Subtle physical wear on delicate statue & pediment
    const erosionScale = 1 - damageLevel * 0.075;
    statue.scale.set(erosionScale, 1 - damageLevel * 0.045, erosionScale);

    const wantDamagedStone = damageLevel > 0.32;
    if (wantDamagedStone !== switchedToDamagedStone) {
      switchedToDamagedStone = wantDamagedStone;
      stoneMat.map = wantDamagedStone ? textures.limestoneDamaged : textures.limestoneClean;
      stoneMat.normalMap = wantDamagedStone ? textures.stoneDamagedNormal : textures.stoneNormal;
      stoneMat.needsUpdate = true;
    }

    // Steel rust corrosion
    steelMat.color.copy(_steelCleanTint).lerp(_steelRustedTint, damageLevel * 0.96);
    steelMat.metalness = THREE.MathUtils.lerp(0.9, 0.18, damageLevel);
    steelMat.roughness = THREE.MathUtils.lerp(0.22, 0.92, damageLevel);
    steelMat.envMapIntensity = THREE.MathUtils.lerp(1.5, 0.45, damageLevel);

    const wantRustedSteel = damageLevel > 0.25;
    if (wantRustedSteel !== switchedToRustedSteel) {
      switchedToRustedSteel = wantRustedSteel;
      steelMat.map = wantRustedSteel ? textures.steelRusted : textures.steelClean;
      steelMat.needsUpdate = true;
    }
  };

  return {
    group,
    updateDamage,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}

export interface SkyAndCloudsRig {
  group: THREE.Group;
  updateSky: (cloudAcidity: number, emissionNorm: number, elapsed: number) => void;
  dispose: () => void;
}

const _cloudClean = new THREE.Color('#ffffff');
const _cloudMid = new THREE.Color('#94a3b8');
const _cloudStorm = new THREE.Color('#334155');
const _cloudRightClean = new THREE.Color('#f8fafc');
const _cloudRightPolluted = new THREE.Color('#8e9baa');

function createShadedCloudPuffGeometry(): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(1, 2);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    // Crisp bright sunlit crown, softly shaded blue-gray underside for 3D cloud definition
    const t = THREE.MathUtils.clamp((y + 1) * 0.5, 0, 1);
    const r = THREE.MathUtils.lerp(0.76, 1.0, t);
    const g = THREE.MathUtils.lerp(0.81, 1.0, t);
    const b = THREE.MathUtils.lerp(0.88, 1.0, t);
    colors[i * 3] = r;
    colors[i * 3 + 1] = g;
    colors[i * 3 + 2] = b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geo;
}

export function buildSkyAndClouds(textures: ProceduralTextureSet): SkyAndCloudsRig {
  const group = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];

  // 1. Vibrant Radiant Sun + Soft Corona Sprite
  const sunGeo = new THREE.SphereGeometry(1.45, 24, 24);
  disposables.push(sunGeo);
  const sunMat = new THREE.MeshBasicMaterial({ color: '#fde047', fog: false });
  disposables.push(sunMat);
  const sunMesh = new THREE.Mesh(sunGeo, sunMat);
  sunMesh.position.set(13.5, 16.5, -12.5);
  group.add(sunMesh);

  const haloMat = new THREE.SpriteMaterial({
    map: textures.softParticle,
    color: '#fef08a',
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
    fog: false,
    blending: THREE.AdditiveBlending,
  });
  disposables.push(haloMat);
  const haloSprite = new THREE.Sprite(haloMat);
  haloSprite.position.copy(sunMesh.position);
  haloSprite.scale.set(9.8, 9.8, 1);
  group.add(haloSprite);

  // 2. Left/Center Acid-Rain Storm Cloud Cluster (over forest, monument, lake)
  const puffGeo = createShadedCloudPuffGeometry();
  disposables.push(puffGeo);

  const stormCloudMat = new THREE.MeshStandardMaterial({
    color: _cloudClean.clone(),
    vertexColors: true,
    roughness: 0.88,
    metalness: 0.0,
    envMapIntensity: 0.4,
    flatShading: false,
  });
  const rightCloudMat = new THREE.MeshStandardMaterial({
    color: _cloudRightClean.clone(),
    vertexColors: true,
    roughness: 0.86,
    metalness: 0.0,
    envMapIntensity: 0.4,
  });
  disposables.push(stormCloudMat, rightCloudMat);

  const stormCloudGroup = new THREE.Group();
  const stormPuffs: { mesh: THREE.Mesh; basePos: THREE.Vector3; phase: number }[] = [];
  const stormLayout: [number, number, number, number, number, number][] = [
    [-10.2, 11.1, -1.2, 2.2, 1.25, 1.8],
    [-8.1, 11.6, -0.4, 2.6, 1.45, 2.1],
    [-5.8, 11.4, 0.3, 2.8, 1.5, 2.2],
    [-3.4, 11.7, -0.6, 2.5, 1.4, 2.0],
    [-1.2, 11.2, 0.4, 2.2, 1.2, 1.8],
    [-6.9, 12.2, -1.5, 2.0, 1.3, 1.7],
    [-4.5, 12.3, 1.1, 2.1, 1.25, 1.7],
    [-9.1, 10.7, 1.0, 1.9, 1.1, 1.6],
    [-2.3, 10.9, 1.4, 1.7, 1.0, 1.5],
  ];

  stormLayout.forEach(([x, y, z, sx, sy, sz], idx) => {
    const puff = new THREE.Mesh(puffGeo, stormCloudMat);
    puff.position.set(x, y, z);
    puff.scale.set(sx, sy, sz);
    puff.castShadow = false;
    stormCloudGroup.add(puff);
    stormPuffs.push({ mesh: puff, basePos: new THREE.Vector3(x, y, z), phase: idx * 0.85 });
  });
  group.add(stormCloudGroup);

  // 3. Right Condensation / Vapor Cloud (where rising SO2/NO2 + H2O first mix)
  const rightCloudGroup = new THREE.Group();
  const rightPuffs: { mesh: THREE.Mesh; basePos: THREE.Vector3; phase: number }[] = [];
  const rightLayout: [number, number, number, number, number, number][] = [
    [2.6, 11.0, -0.3, 2.1, 1.15, 1.7],
    [4.8, 11.3, 0.3, 2.3, 1.25, 1.8],
    [6.9, 10.9, -0.5, 1.8, 1.05, 1.5],
    [3.8, 11.8, -1.1, 1.6, 1.05, 1.4],
  ];
  rightLayout.forEach(([x, y, z, sx, sy, sz], idx) => {
    const puff = new THREE.Mesh(puffGeo, rightCloudMat);
    puff.position.set(x, y, z);
    puff.scale.set(sx, sy, sz);
    rightCloudGroup.add(puff);
    rightPuffs.push({ mesh: puff, basePos: new THREE.Vector3(x, y, z), phase: idx * 1.1 });
  });
  group.add(rightCloudGroup);

  const updateSky = (cloudAcidity: number, emissionNorm: number, elapsed: number) => {
    // Storm cloud color: bright crisp white -> slate gray -> dramatic dark acid storm slate
    if (cloudAcidity < 0.45) {
      stormCloudMat.color.copy(_cloudClean).lerp(_cloudMid, cloudAcidity / 0.45);
    } else {
      stormCloudMat.color.copy(_cloudMid).lerp(_cloudStorm, (cloudAcidity - 0.45) / 0.55);
    }

    rightCloudMat.color.copy(_cloudRightClean).lerp(_cloudRightPolluted, emissionNorm * 0.8);

    // Dim sun corona slightly under heavy smog/storm
    haloMat.opacity = THREE.MathUtils.lerp(0.82, 0.38, cloudAcidity);

    // Gentle cloud billowing
    for (let i = 0; i < stormPuffs.length; i++) {
      const p = stormPuffs[i];
      p.mesh.position.x = p.basePos.x + Math.sin(elapsed * 0.35 + p.phase) * 0.18;
      p.mesh.position.y = p.basePos.y + Math.cos(elapsed * 0.45 + p.phase) * 0.08;
    }
    for (let i = 0; i < rightPuffs.length; i++) {
      const p = rightPuffs[i];
      p.mesh.position.x = p.basePos.x + Math.sin(elapsed * 0.38 + p.phase) * 0.16;
      p.mesh.position.y = p.basePos.y + Math.cos(elapsed * 0.48 + p.phase) * 0.07;
    }
  };

  return {
    group,
    updateSky,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
