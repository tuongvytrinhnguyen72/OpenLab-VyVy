import * as THREE from 'three';
import { ProceduralTextureSet } from './textures';

export const WATER_LEVEL = 0.05;

/**
 * Deterministic ground height function used across terrain mesh and every prop placement
 * so trees, rocks, monuments, bridge piers, and factories sit flush on the ground.
 */
export function groundHeightAt(x: number, z: number): number {
  // 1. Left forested hillside
  const hillDx = (x + 11.4) / 6.2;
  const hillDz = (z + 2.2) / 6.5;
  const hillDist2 = hillDx * hillDx + hillDz * hillDz;
  const mainHill = 3.85 * Math.exp(-hillDist2 * 0.85);

  // Secondary ridge behind the hill
  const ridgeDx = (x + 14.5) / 8.0;
  const ridgeDz = (z + 9.0) / 5.5;
  const backRidge = 3.2 * Math.exp(-(ridgeDx * ridgeDx + ridgeDz * ridgeDz) * 0.7);

  // 2. Monument terrace plateau (around x = -5.6, z = 2.6)
  const monDx = (x + 5.6) / 2.6;
  const monDz = (z - 2.6) / 2.3;
  const monPlateau = 0.88 * Math.exp(-(monDx * monDx + monDz * monDz) * 1.1);

  // 3. Industrial plateau (right side: x = 6.5..15, z = -5..4)
  const indX = THREE.MathUtils.smoothstep(x, 3.8, 7.2) * (1 - THREE.MathUtils.smoothstep(x, 15.5, 22.0));
  const indZ = 1 - THREE.MathUtils.smoothstep(Math.abs(z + 0.5), 5.2, 9.5);
  const industrialPlateau = 0.95 * indX * indZ;

  // 4. Lake basin depression (center around x = -0.2, z = 4.2)
  const lakeDx = (x + 0.2) / 4.4;
  const lakeDz = (z - 4.2) / 3.8;
  const lakeDist2 = lakeDx * lakeDx + lakeDz * lakeDz;
  const lakeBasin = -1.35 * Math.exp(-lakeDist2 * 1.35);

  // 5. Runoff creek channel from hillside (-8.5, 0.2) -> bridge (-3.8, 2.8) -> lake (-1.8, 3.6)
  const creekT = THREE.MathUtils.clamp((x + 8.5) / 7.2, 0, 1);
  const creekCenterZ = 0.2 + creekT * 3.4 + Math.sin(creekT * Math.PI) * 0.35;
  const creekWidth = 0.65 + creekT * 0.45;
  const creekDist = Math.abs(z - creekCenterZ) / creekWidth;
  const creekCarve =
    x > -9.2 && x < -0.8 ? -0.45 * Math.exp(-creekDist * creekDist * 1.8) : 0;

  // 6. Subtle natural rolling undulation across outer perimeter
  const distFromCenter = Math.hypot(x, z);
  const outerFactor = THREE.MathUtils.smoothstep(distFromCenter, 14, 34);
  const rollingHills =
    outerFactor *
    (1.4 * Math.sin(x * 0.085) * Math.cos(z * 0.085) +
      0.85 * Math.cos((x + z) * 0.055) +
      (z < -10 ? 2.6 * THREE.MathUtils.smoothstep(-z, 10, 32) : 0));

  // Gentle micro-variation inside the main diorama
  const micro =
    (1 - outerFactor) *
    0.12 *
    (Math.sin(x * 0.45 + 0.6) * Math.cos(z * 0.42) + 0.5 * Math.sin(x * 0.9 - z * 0.7));

  let h =
    0.38 +
    mainHill +
    backRidge +
    monPlateau +
    industrialPlateau +
    lakeBasin +
    creekCarve +
    rollingHills +
    micro;

  // Flatten exact footprint of monument pad for crisp contact
  const padDist = Math.hypot(x + 5.6, z - 2.6);
  if (padDist < 1.55) {
    const blend = 1 - THREE.MathUtils.smoothstep(padDist, 0.9, 1.55);
    h = THREE.MathUtils.lerp(h, 0.98, blend);
  }

  return h;
}

export interface TerrainRig {
  group: THREE.Group;
  updateEnvironment: (
    elapsed: number,
    damageLevel: number,
    lakeAcidification: number,
    rainIntensity: number,
    rainAcidity: number
  ) => void;
  dispose: () => void;
}

// Rich, high-clarity scientific diorama color palette
const _cleanGrass = new THREE.Color('#3f9c3b');
const _hillLush = new THREE.Color('#237a32');
const _hillDamaged = new THREE.Color('#a6782a');
const _valleyClean = new THREE.Color('#52ab44');
const _valleyDamaged = new THREE.Color('#9c823d');
const _sandBank = new THREE.Color('#d4be92');
const _industrialSoil = new THREE.Color('#747f8c');
const _rockClean = new THREE.Color('#707c8a');
const _rockAcid = new THREE.Color('#5c5244');
const _tempColor = new THREE.Color();

const _waterClean = new THREE.Color('#0284c7');
const _waterAcid = new THREE.Color('#657a1c');
const _runoffClean = new THREE.Color('#0ea5e9');
const _runoffAcid = new THREE.Color('#c2a710');

export function buildTerrainAndWater(textures: ProceduralTextureSet): TerrainRig {
  const group = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];

  // 1. Continuous High-Detail Terrain Mesh (136 x 136m fading cleanly into horizon)
  const size = 136;
  const segments = 160;
  const terrainGeo = new THREE.PlaneGeometry(size, size, segments, segments);
  terrainGeo.rotateX(-Math.PI / 2);

  const posAttr = terrainGeo.attributes.position as THREE.BufferAttribute;
  const count = posAttr.count;
  const colors = new Float32Array(count * 3);
  const baseMeta = new Float32Array(count * 2); // [isHillside, isIndustrial]

  for (let i = 0; i < count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    const y = groundHeightAt(x, z);
    posAttr.setY(i, y);

    const isIndustrial =
      THREE.MathUtils.smoothstep(x, 3.6, 6.8) *
      (1 - THREE.MathUtils.smoothstep(Math.abs(z + 0.5), 5.0, 9.2));
    const isHillside = x < -2.2 ? THREE.MathUtils.smoothstep(y, 0.8, 3.2) : 0;

    baseMeta[i * 2] = isHillside;
    baseMeta[i * 2 + 1] = isIndustrial;
  }

  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();
  disposables.push(terrainGeo);

  const terrainMat = new THREE.MeshStandardMaterial({
    map: textures.terrainGrass,
    normalMap: textures.terrainNormal,
    normalScale: new THREE.Vector2(0.75, 0.75),
    vertexColors: true,
    roughness: 0.88,
    metalness: 0.02,
    envMapIntensity: 0.45,
  });
  disposables.push(terrainMat);

  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  group.add(terrainMesh);

  // 2. Sculpted Lake Water Mesh (vivid crystal blue -> toxic olive-acid with crisp specular sheen)
  const waterGeo = new THREE.PlaneGeometry(10.5, 9.0, 40, 40);
  waterGeo.rotateX(-Math.PI / 2);
  const waterPos = waterGeo.attributes.position as THREE.BufferAttribute;
  const waterBaseY = new Float32Array(waterPos.count);
  for (let i = 0; i < waterPos.count; i++) {
    waterBaseY[i] = WATER_LEVEL;
  }
  disposables.push(waterGeo);

  const waterMat = new THREE.MeshPhysicalMaterial({
    color: _waterClean.clone(),
    roughness: 0.1,
    metalness: 0.14,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    envMapIntensity: 1.45,
    transparent: true,
    opacity: 0.9,
  });
  disposables.push(waterMat);

  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.set(-0.2, 0, 4.2);
  waterMesh.receiveShadow = true;
  group.add(waterMesh);

  // 3. Surface Runoff Stream Ribbon (flows from hillside -> under bridge -> lake)
  const runoffPoints = [
    new THREE.Vector3(-8.4, groundHeightAt(-8.4, 0.25) + 0.04, 0.25),
    new THREE.Vector3(-6.4, groundHeightAt(-6.4, 1.55) + 0.04, 1.55),
    new THREE.Vector3(-4.2, groundHeightAt(-4.2, 2.65) + 0.04, 2.65),
    new THREE.Vector3(-2.3, groundHeightAt(-2.3, 3.35) + 0.04, 3.35),
    new THREE.Vector3(-0.8, WATER_LEVEL + 0.02, 3.7),
  ];
  const runoffCurve = new THREE.CatmullRomCurve3(runoffPoints);
  const runoffGeo = new THREE.TubeGeometry(runoffCurve, 38, 0.26, 8, false);
  runoffGeo.scale(1, 0.25, 1);
  const rPos = runoffGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < rPos.count; i++) {
    const rx = rPos.getX(i);
    const rz = rPos.getZ(i);
    const gh = groundHeightAt(rx, rz);
    rPos.setY(i, Math.max(WATER_LEVEL + 0.015, gh + 0.035));
  }
  runoffGeo.computeVertexNormals();
  disposables.push(runoffGeo);

  const runoffMat = new THREE.MeshPhysicalMaterial({
    color: _runoffClean.clone(),
    roughness: 0.14,
    metalness: 0.1,
    clearcoat: 0.85,
    envMapIntensity: 1.2,
    transparent: true,
    opacity: 0.65,
  });
  disposables.push(runoffMat);

  const runoffMesh = new THREE.Mesh(runoffGeo, runoffMat);
  group.add(runoffMesh);

  // 4. Perimeter & Shoreline Rocks (with crisp stone normal map)
  const rockGeo = new THREE.DodecahedronGeometry(0.55, 1);
  const rockPos = rockGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < rockPos.count; i++) {
    const vx = rockPos.getX(i);
    const vy = rockPos.getY(i);
    const vz = rockPos.getZ(i);
    const n = 1 + 0.18 * Math.sin(vx * 5 + vz * 4);
    rockPos.setXYZ(i, vx * n, vy * 0.72, vz * n);
  }
  rockGeo.computeVertexNormals();
  disposables.push(rockGeo);

  const rockMat = new THREE.MeshStandardMaterial({
    map: textures.factoryConcrete,
    normalMap: textures.stoneNormal,
    normalScale: new THREE.Vector2(0.9, 0.9),
    color: 0xffffff,
    roughness: 0.84,
    metalness: 0.06,
    envMapIntensity: 0.5,
  });
  disposables.push(rockMat);

  const rockCoords: [number, number, number][] = [
    [-3.1, 5.9, 0.9],
    [-2.1, 6.8, 0.65],
    [2.6, 5.4, 0.85],
    [3.2, 3.1, 0.7],
    [-4.3, 1.4, 0.55],
    [-8.9, -0.4, 0.8],
    [-13.5, 2.2, 1.3],
    [-15.0, -4.5, 1.5],
    [-9.5, -7.8, 1.2],
    [5.1, 4.9, 0.75],
    [15.8, 3.2, 1.4],
    [16.5, -4.8, 1.3],
    [1.8, 7.2, 0.6],
    [-6.9, 4.8, 0.7],
  ];

  const rocks = new THREE.InstancedMesh(rockGeo, rockMat, rockCoords.length);
  rocks.castShadow = true;
  rocks.receiveShadow = true;
  const dummy = new THREE.Object3D();
  rockCoords.forEach(([rx, rz, rs], idx) => {
    const ry = groundHeightAt(rx, rz);
    dummy.position.set(rx, ry + 0.14 * rs, rz);
    dummy.rotation.set((idx * 0.7) % Math.PI, (idx * 1.3) % (Math.PI * 2), 0);
    dummy.scale.set(rs * 1.15, rs * 0.85, rs);
    dummy.updateMatrix();
    rocks.setMatrixAt(idx, dummy.matrix);
    rocks.setColorAt(idx, _rockClean);
  });
  rocks.instanceMatrix.needsUpdate = true;
  if (rocks.instanceColor) rocks.instanceColor.needsUpdate = true;
  rocks.computeBoundingSphere();
  group.add(rocks);

  // 5. Industrial Concrete Foundation Apron + Crisp Curb Trim
  const apronGeo = new THREE.BoxGeometry(8.6, 0.26, 7.4);
  const apronTrimGeo = new THREE.BoxGeometry(8.84, 0.12, 7.64);
  disposables.push(apronGeo, apronTrimGeo);
  const apronMat = new THREE.MeshStandardMaterial({
    map: textures.factoryConcrete,
    color: '#cbd5e1',
    roughness: 0.82,
    metalness: 0.06,
    envMapIntensity: 0.55,
  });
  const apronTrimMat = new THREE.MeshStandardMaterial({
    color: '#475569',
    roughness: 0.7,
    metalness: 0.25,
    envMapIntensity: 0.7,
  });
  disposables.push(apronMat, apronTrimMat);

  const apronY = groundHeightAt(9.8, -0.4);
  const apron = new THREE.Mesh(apronGeo, apronMat);
  apron.position.set(9.8, apronY + 0.04, -0.4);
  apron.receiveShadow = true;
  apron.castShadow = true;
  group.add(apron);

  const apronTrim = new THREE.Mesh(apronTrimGeo, apronTrimMat);
  apronTrim.position.set(9.8, apronY - 0.02, -0.4);
  apronTrim.receiveShadow = true;
  group.add(apronTrim);

  // Initialize vertex colors once
  let lastDamage = -1;
  const updateTerrainColors = (damage: number) => {
    if (Math.abs(damage - lastDamage) < 0.008) return;
    lastDamage = damage;

    const colorAttr = terrainGeo.attributes.color as THREE.BufferAttribute;
    for (let i = 0; i < count; i++) {
      const y = posAttr.getY(i);
      const isHillside = baseMeta[i * 2];
      const isIndustrial = baseMeta[i * 2 + 1];

      // Base healthy lush green
      _tempColor.copy(_valleyClean).lerp(_hillLush, isHillside);

      // Apply vivid acid rain damage to hillside & valley foliage/soil
      const damagedTarget = isHillside > 0.25 ? _hillDamaged : _valleyDamaged;
      const localDmg = damage * (0.5 + 0.5 * isHillside);
      _tempColor.lerp(damagedTarget, THREE.MathUtils.clamp(localDmg, 0, 1));

      // Crisp warm shoreline sand/gravel around lake level
      if (y < WATER_LEVEL + 0.24) {
        const shoreBlend = 1 - THREE.MathUtils.smoothstep(y, WATER_LEVEL - 0.35, WATER_LEVEL + 0.24);
        _tempColor.lerp(_sandBank, shoreBlend * 0.88);
      }

      // Industrial zone compacted slate earth/gravel
      if (isIndustrial > 0.02) {
        _tempColor.lerp(_industrialSoil, isIndustrial * 0.88);
      }

      // Outer grass normalization
      if (isHillside < 0.1 && isIndustrial < 0.1 && y >= WATER_LEVEL + 0.24) {
        _tempColor.lerp(_cleanGrass, 0.28 * (1 - damage * 0.6));
      }

      colorAttr.setXYZ(i, _tempColor.r, _tempColor.g, _tempColor.b);
    }
    colorAttr.needsUpdate = true;

    // Tint rocks with acid weathering
    const rockTint = _rockClean.clone().lerp(_rockAcid, damage * 0.8);
    for (let i = 0; i < rockCoords.length; i++) {
      rocks.setColorAt(i, rockTint);
    }
    if (rocks.instanceColor) rocks.instanceColor.needsUpdate = true;
  };

  updateTerrainColors(0);

  const updateEnvironment = (
    elapsed: number,
    damageLevel: number,
    lakeAcidification: number,
    rainIntensity: number,
    rainAcidity: number
  ) => {
    updateTerrainColors(damageLevel);

    // Animate lake surface ripples
    const waveAmp = 0.022 + rainIntensity * 0.028;
    for (let i = 0; i < waterPos.count; i++) {
      const wx = waterPos.getX(i);
      const wz = waterPos.getZ(i);
      const ripple =
        Math.sin(wx * 1.8 + elapsed * 2.2) * Math.cos(wz * 1.6 - elapsed * 1.7) * waveAmp +
        Math.sin((wx + wz) * 3.1 - elapsed * 3.5) * waveAmp * 0.45;
      waterPos.setY(i, waterBaseY[i] + ripple);
    }
    waterPos.needsUpdate = true;
    waterGeo.computeVertexNormals();

    // Update lake water color & clarity as pH drops
    waterMat.color.copy(_waterClean).lerp(_waterAcid, lakeAcidification);
    waterMat.opacity = THREE.MathUtils.lerp(0.88, 0.96, lakeAcidification);
    waterMat.roughness = THREE.MathUtils.lerp(0.09, 0.3, lakeAcidification);

    // Update runoff stream visibility and acid tint
    const streamActive = THREE.MathUtils.clamp(0.28 + rainIntensity * 0.72, 0.28, 0.94);
    runoffMat.opacity = streamActive;
    runoffMat.color.copy(_runoffClean).lerp(_runoffAcid, Math.max(rainAcidity, lakeAcidification * 0.85));
  };

  return {
    group,
    updateEnvironment,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
