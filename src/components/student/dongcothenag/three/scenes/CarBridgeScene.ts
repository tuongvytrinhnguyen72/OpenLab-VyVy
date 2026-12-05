import * as THREE from 'three';
import type { SceneParams } from '../../physics/energy';
import {
  createAnimatedWater,
  createSkyDome,
  disposeHierarchy,
  PhysicsAnnotations,
  type LabelAnchors,
  type SceneController,
} from '../helpers';
import { createAsphaltTexture, createContactShadowTexture } from '../textures';
import { createHondaCrvModel } from '../models/HondaCrvModel';
import { createToyotaViosModel } from '../models/ToyotaViosModel';

interface CableSpec {
  pylonX: number;
  side: number; // -1 or +1
  spireYFromDeck: number;
  spireZ: number;
  deckX: number;
  deckZ: number;
}

interface LowerLegBinding {
  mesh: THREE.Mesh;
  pylonX: number;
  side: number;
}

const _pStart = new THREE.Vector3();
const _pEnd = new THREE.Vector3();
const _dirVec = new THREE.Vector3();
const _midVec = new THREE.Vector3();
const _upVec = new THREE.Vector3(0, 1, 0);
const _quat = new THREE.Quaternion();
const _scaleVec = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();
const _velOrigin = new THREE.Vector3();
const _velDir = new THREE.Vector3(1, 0, 0);
const _hBottom = new THREE.Vector3();
const _hTop = new THREE.Vector3();

/**
 * Helper to place a structural concrete beam between two 3D points
 */
function createBeamBetween(
  p1: THREE.Vector3,
  p2: THREE.Vector3,
  sizeX: number,
  sizeZ: number,
  mat: THREE.Material
): THREE.Mesh {
  const dir = new THREE.Vector3().subVectors(p2, p1);
  const len = dir.length();
  const mid = new THREE.Vector3().addVectors(p1, p2).multiplyScalar(0.5);
  const geo = new THREE.BoxGeometry(sizeX, len, sizeZ);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.copy(mid);
  mesh.quaternion.setFromUnitVectors(_upVec, dir.normalize());
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Scene 1: Honda CR-V e:HEV RS driving across the iconic Can Tho-style
 * Inverted-Y Diamond Pylon Cable-Stayed Bridge over a golden-hour river
 */
export function createCarBridgeScene(maxAnisotropy: number): SceneController {
  const group = new THREE.Group();

  // Warm late-afternoon / golden-hour sky dome (inspired by Can Tho bridge sunset photos)
  const sky = createSkyDome(0x2563a8, 0xf2c9a0, 0x5c8ab5);
  group.add(sky);

  // Wide shimmering river surface reflecting golden sunlight
  const water = createAnimatedWater({
    size: 380,
    segments: 96,
    color: 0x2a7a9e,
    deepColor: 0x164b6b,
    waveHeight: 0.14,
    waveScale: 0.15,
  });
  group.add(water.mesh);

  // =========================================================================
  // LUSH GREEN MEKONG RIVERBANKS & DISTANT HORIZON
  // =========================================================================
  const bankMat = new THREE.MeshStandardMaterial({
    color: 0x3b6e47,
    roughness: 0.92,
    metalness: 0.0,
  });
  const mudBankMat = new THREE.MeshStandardMaterial({
    color: 0x6b604e,
    roughness: 0.95,
  });

  // Left & Right Riverbanks where the approach viaducts meet land (|x| > 58)
  [-1, 1].forEach((endSide) => {
    const bank = new THREE.Mesh(new THREE.BoxGeometry(95, 2.2, 240), bankMat);
    bank.position.set(endSide * 106, 0.35, 0);
    bank.receiveShadow = true;
    group.add(bank);

    const shoreline = new THREE.Mesh(new THREE.BoxGeometry(8, 1.4, 240), mudBankMat);
    shoreline.position.set(endSide * 58.5, 0.1, 0);
    group.add(shoreline);
  });

  // Distant rolling green river islands & horizon treeline
  const islandConfigs = [
    { x: -30, z: -98, rx: 56, ry: 7.5, rz: 28 },
    { x: 35, z: -104, rx: 64, ry: 8.5, rz: 30 },
    { x: 0, z: 108, rx: 78, ry: 6.5, rz: 26 },
  ];
  islandConfigs.forEach((isl) => {
    const geo = new THREE.SphereGeometry(1, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2);
    const mesh = new THREE.Mesh(geo, bankMat);
    mesh.position.set(isl.x, -0.3, isl.z);
    mesh.scale.set(isl.rx, isl.ry, isl.rz);
    group.add(mesh);
  });

  // Instanced lush riverside tropical trees lining both banks
  const treeCount = 72;
  const trunkGeo = new THREE.CylinderGeometry(0.18, 0.28, 2.4, 6);
  trunkGeo.translate(0, 1.2, 0);
  const foliageGeo = new THREE.DodecahedronGeometry(1.55, 0);
  foliageGeo.translate(0, 3.1, 0);

  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c4632, roughness: 0.92 });
  const foliageMat = new THREE.MeshStandardMaterial({ color: 0x2e6b3e, roughness: 0.85 });

  const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
  const foliageInst = new THREE.InstancedMesh(foliageGeo, foliageMat, treeCount);
  const dummy = new THREE.Object3D();
  const treeColor = new THREE.Color();

  for (let i = 0; i < treeCount; i++) {
    const bankSide = i % 2 === 0 ? -1 : 1;
    const tx = bankSide * (63 + ((i * 11) % 34));
    let tz = -78 + ((i * 29) % 156);
    if (Math.abs(tz) < 9.5) tz += tz >= 0 ? 11 : -11; // Keep bridge roadway corridor clear
    const scale = 0.85 + ((i * 7) % 5) * 0.14;

    dummy.position.set(tx, 1.2, tz);
    dummy.rotation.set(0, i * 1.4, 0);
    dummy.scale.setScalar(scale);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(i, dummy.matrix);
    foliageInst.setMatrixAt(i, dummy.matrix);

    treeColor.setHSL(0.35 + ((i % 5) - 2) * 0.015, 0.42, 0.28 + (i % 3) * 0.04);
    foliageInst.setColorAt(i, treeColor);
  }
  trunkInst.computeBoundingSphere();
  foliageInst.computeBoundingSphere();
  if (foliageInst.instanceColor) foliageInst.instanceColor.needsUpdate = true;
  group.add(trunkInst, foliageInst);

  // =========================================================================
  // ARCHITECTURAL MATERIALS FOR CAN THO CABLE-STAYED BRIDGE
  // =========================================================================
  const pylonConcreteMat = new THREE.MeshStandardMaterial({
    color: 0xe6dfd3, // Warm architectural light concrete catching golden sunlight
    roughness: 0.68,
    metalness: 0.05,
  });
  const pierBaseConcreteMat = new THREE.MeshStandardMaterial({
    color: 0x8f969e,
    roughness: 0.84,
    metalness: 0.06,
  });
  const deckConcreteMat = new THREE.MeshStandardMaterial({
    color: 0xcbd2d9,
    roughness: 0.72,
    metalness: 0.08,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0xd8e0e8,
    roughness: 0.3,
    metalness: 0.8,
  });
  const cableMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    roughness: 0.24,
    metalness: 0.78,
  });
  const lampGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfff7ed,
    emissive: 0xfde08d,
    emissiveIntensity: 1.65,
    roughness: 0.15,
  });

  // =========================================================================
  // BRIDGE DECK ASSEMBLY (4-Lane Highway + Center V-Arm Street Lamps)
  // =========================================================================
  const deckGroup = new THREE.Group();
  group.add(deckGroup);

  const deckLength = 216;
  const deckWidth = 9.2;
  const asphaltTex = createAsphaltTexture(maxAnisotropy);
  asphaltTex.repeat.set(18, 1); // Crisp lane dashes spanning the 216m bridge (STATIC!)

  const roadMat = new THREE.MeshStandardMaterial({
    map: asphaltTex,
    roughness: 0.84,
    metalness: 0.04,
  });

  // Top asphalt road surface
  const roadMesh = new THREE.Mesh(new THREE.BoxGeometry(deckLength, 0.24, deckWidth), roadMat);
  roadMesh.position.y = -0.12;
  roadMesh.receiveShadow = true;
  deckGroup.add(roadMesh);

  // Aerodynamic trapezoidal prestressed concrete box girder beneath deck (matches Photo 2!)
  const girderShape = new THREE.Shape();
  girderShape.moveTo(-deckWidth / 2 - 0.55, -0.2);
  girderShape.lineTo(deckWidth / 2 + 0.55, -0.2);
  girderShape.lineTo(deckWidth / 2 - 0.45, -0.58);
  girderShape.lineTo(deckWidth / 2 - 1.35, -1.22);
  girderShape.lineTo(-deckWidth / 2 + 1.35, -1.22);
  girderShape.lineTo(-deckWidth / 2 + 0.45, -0.58);
  girderShape.closePath();

  const girderGeo = new THREE.ExtrudeGeometry(girderShape, {
    depth: deckLength,
    bevelEnabled: false,
  });
  girderGeo.rotateY(Math.PI / 2);
  girderGeo.translate(-deckLength / 2, 0, 0);
  const girderMesh = new THREE.Mesh(girderGeo, deckConcreteMat);
  girderMesh.castShadow = true;
  girderMesh.receiveShadow = true;
  deckGroup.add(girderMesh);

  // Central concrete median barrier (just like Photo 1!)
  const centerMedian = new THREE.Mesh(
    new THREE.BoxGeometry(deckLength, 0.42, 0.36),
    deckConcreteMat
  );
  centerMedian.position.set(0, 0.21, 0);
  centerMedian.castShadow = true;
  centerMedian.receiveShadow = true;
  deckGroup.add(centerMedian);

  // Outer concrete parapets + metallic safety railings
  [-1, 1].forEach((side) => {
    const zEdge = side * (deckWidth / 2 + 0.16);
    const parapet = new THREE.Mesh(new THREE.BoxGeometry(deckLength, 0.42, 0.32), deckConcreteMat);
    parapet.position.set(0, 0.2, zEdge);
    parapet.castShadow = true;
    deckGroup.add(parapet);

    const topRail = new THREE.Mesh(new THREE.BoxGeometry(deckLength, 0.075, 0.075), steelMat);
    topRail.position.set(0, 0.82, zEdge);
    deckGroup.add(topRail);

    const midRail = new THREE.Mesh(new THREE.BoxGeometry(deckLength, 0.05, 0.055), steelMat);
    midRail.position.set(0, 0.56, zEdge);
    deckGroup.add(midRail);
  });

  // Instanced guardrail stanchions
  const postCount = 80;
  const postGeo = new THREE.BoxGeometry(0.07, 0.65, 0.07);
  const postInst = new THREE.InstancedMesh(postGeo, steelMat, postCount * 2);
  let pIdx = 0;
  for (let i = 0; i < postCount; i++) {
    const x = -deckLength / 2 + 2 + i * (deckLength / postCount);
    for (const side of [-1, 1]) {
      dummy.position.set(x, 0.5, side * (deckWidth / 2 + 0.16));
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      postInst.setMatrixAt(pIdx++, dummy.matrix);
    }
  }
  postInst.computeBoundingSphere();
  deckGroup.add(postInst);

  // Signature Center V-Shaped Twin-Arm Highway Lamp Posts (exact Photo 1 & 2 look!)
  for (let x = -84; x <= 84; x += 12) {
    const lampGrp = new THREE.Group();
    lampGrp.position.set(x, 0.42, 0);

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.095, 4.4, 8), steelMat);
    pole.position.y = 2.2;
    lampGrp.add(pole);

    // Twin angled V-arms extending over both directions of traffic
    [-1, 1].forEach((side) => {
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.048, 1.65, 6), steelMat);
      arm.position.set(0, 4.55, side * 0.68);
      arm.rotation.x = side * 1.15;
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 0.48), lampGlowMat);
      head.position.set(0, 4.86, side * 1.42);
      lampGrp.add(arm, head);
    });
    deckGroup.add(lampGrp);
  }

  // =========================================================================
  // TWO ICONIC CAN THO INVERTED-Y DIAMOND PYLONS (x = -28 & x = +28)
  // =========================================================================
  const pylonXPositions = [-28, 28];
  const upperPylonGroups: THREE.Group[] = [];
  const lowerLegBindings: LowerLegBinding[] = [];
  const approachPierMeshes: THREE.Mesh[] = [];
  const cableSpecs: CableSpec[] = [];

  const unitLegGeo = new THREE.BoxGeometry(1.85, 1, 1.35);

  pylonXPositions.forEach((px) => {
    // 1. Wide Octagonal Armored River Pier Pile-Cap Pedestal (fixed at waterline y = 0)
    const pierCap = new THREE.Mesh(
      new THREE.CylinderGeometry(4.2, 4.75, 1.6, 8),
      pierBaseConcreteMat
    );
    pierCap.scale.set(0.86, 1, 1.48);
    pierCap.position.set(px, 0.35, 0);
    pierCap.receiveShadow = true;
    group.add(pierCap);

    // Raised concrete pedestal plinths where the two lower V-legs emerge
    [-1, 1].forEach((side) => {
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.75, 1.9), pylonConcreteMat);
      plinth.position.set(px, 1.25, side * 2.65);
      plinth.receiveShadow = true;
      group.add(plinth);

      // 2. Dynamic Lower V-Spread Diamond Legs (stretch cleanly from pier plinth to deck knuckle!)
      const lowerLeg = new THREE.Mesh(unitLegGeo, pylonConcreteMat);
      lowerLeg.castShadow = true;
      lowerLeg.receiveShadow = true;
      group.add(lowerLeg);
      lowerLegBindings.push({ mesh: lowerLeg, pylonX: px, side });
    });

    // 3. Upper Inverted-Y Monumental Tower (moves smoothly with deck height h!)
    const upperGrp = new THREE.Group();
    upperGrp.position.set(px, 0, 0);
    group.add(upperGrp);
    upperPylonGroups.push(upperGrp);

    // Thick Haunched Concrete Crossbeam directly under deck connecting the two diamond knuckles (Photo 2!)
    const crossBeamShape = new THREE.Shape();
    crossBeamShape.moveTo(-6.35, -0.35);
    crossBeamShape.lineTo(6.35, -0.35);
    crossBeamShape.lineTo(5.95, -2.15);
    crossBeamShape.quadraticCurveTo(0, -1.05, -5.95, -2.15); // Graceful arched underside!
    crossBeamShape.closePath();

    const crossBeamGeo = new THREE.ExtrudeGeometry(crossBeamShape, {
      depth: 1.75,
      bevelEnabled: false,
    });
    crossBeamGeo.rotateY(Math.PI / 2);
    crossBeamGeo.translate(-0.875, 0, 0);
    const crossBeam = new THREE.Mesh(crossBeamGeo, pylonConcreteMat);
    crossBeam.castShadow = true;
    crossBeam.receiveShadow = true;
    upperGrp.add(crossBeam);

    // Diamond outer knuckle shoulders at deck level (where lower V-legs meet upper A-legs!)
    [-1, 1].forEach((side) => {
      const knuckle = new THREE.Mesh(new THREE.BoxGeometry(2.05, 2.2, 1.75), pylonConcreteMat);
      knuckle.position.set(0, -0.35, side * 6.05);
      knuckle.castShadow = true;
      knuckle.receiveShadow = true;
      upperGrp.add(knuckle);

      // Sweeping Upper A-Frame Leg converging cleanly from knuckle (z = ±6.05) to Y-junction (y = 15.8, z = ±1.05)
      const upperLeg = createBeamBetween(
        new THREE.Vector3(0, 0.25, side * 6.05),
        new THREE.Vector3(0, 16.0, side * 1.05),
        1.78,
        1.32,
        pylonConcreteMat
      );
      upperGrp.add(upperLeg);
    });

    // Concrete saddle junction sealing the A-frame convergence cleanly
    const junctionBlock = new THREE.Mesh(new THREE.BoxGeometry(1.96, 2.2, 3.1), pylonConcreteMat);
    junctionBlock.position.set(0, 15.6, 0);
    junctionBlock.castShadow = true;
    upperGrp.add(junctionBlock);

    // Monumental Tapered Central Vertical Spire rising from y = 16.0 up to y = 28.8!
    const spireHeight = 13.0;
    const spireGeo = new THREE.CylinderGeometry(1.15, 1.78, spireHeight, 4);
    spireGeo.rotateY(Math.PI / 4);
    spireGeo.scale(0.85, 1, 1.12);
    const spireMesh = new THREE.Mesh(spireGeo, pylonConcreteMat);
    spireMesh.position.set(0, 15.8 + spireHeight / 2, 0);
    spireMesh.castShadow = true;
    spireMesh.receiveShadow = true;
    upperGrp.add(spireMesh);

    // Architectural pointed crown cap at the pinnacle of the inverted-Y tower (Photo 1 & 3!)
    const crownGeo = new THREE.ConeGeometry(1.15, 1.8, 4);
    crownGeo.rotateY(Math.PI / 4);
    crownGeo.scale(0.85, 1, 1.12);
    const crownMesh = new THREE.Mesh(crownGeo, pylonConcreteMat);
    crownMesh.position.set(0, 15.8 + spireHeight + 0.9, 0);
    upperGrp.add(crownMesh);

    // Subtle aviation red warning beacon on spire peak
    const beacon = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 10, 10),
      new THREE.MeshStandardMaterial({ color: 0xff2a3c, emissive: 0xef4444, emissiveIntensity: 2.0 })
    );
    beacon.position.set(0, 15.8 + spireHeight + 1.85, 0);
    upperGrp.add(beacon);

    // Register 14 dense fan-pattern stay-cable pairs per side per span (56 per pylon, 112 total!)
    const cablesPerFan = 14;
    for (let i = 0; i < cablesPerFan; i++) {
      const t = i / (cablesPerFan - 1); // 0 = innermost shortest cable, 1 = outermost longest cable
      const spireY = THREE.MathUtils.lerp(17.2, 28.0, t);
      const spireZOff = THREE.MathUtils.lerp(1.18, 0.82, t);
      const spanDist = THREE.MathUtils.lerp(4.8, 25.4, t);

      for (const side of [-1, 1]) {
        for (const dir of [-1, 1]) {
          cableSpecs.push({
            pylonX: px,
            side,
            spireYFromDeck: spireY,
            spireZ: side * spireZOff,
            deckX: px + dir * spanDist,
            deckZ: side * (deckWidth / 2 + 0.34),
          });
        }
      }
    }
  });

  // Approach Viaduct Concrete Support Piers beyond the cable-stayed side spans (Photo 3!)
  const approachXs = [-66, -80, -94, 66, 80, 94];
  const approachPierGeo = new THREE.BoxGeometry(1.3, 1, 5.4);
  approachPierGeo.translate(0, 0.5, 0); // Stretches smoothly from ground/water up to deck
  approachXs.forEach((ax) => {
    const pier = new THREE.Mesh(approachPierGeo, pierBaseConcreteMat);
    pier.position.set(ax, 0.4, 0);
    pier.castShadow = true;
    pier.receiveShadow = true;
    group.add(pier);
    approachPierMeshes.push(pier);
  });

  // Single ultra-efficient InstancedMesh for ALL 112 Tensioned Steel Stay Cables!
  const unitCableGeo = new THREE.CylinderGeometry(0.036, 0.036, 1, 6);
  const cableInstMesh = new THREE.InstancedMesh(unitCableGeo, cableMat, cableSpecs.length);
  cableInstMesh.frustumCulled = false;
  group.add(cableInstMesh);

  // =========================================================================
  // HONDA CR-V e:HEV RS SUV (Actually Drives Along the Stationary Bridge!)
  // =========================================================================
  const crvRig = createHondaCrvModel(maxAnisotropy);
  const carGroup = crvRig.group;
  const carBody = crvRig.bodyGroup;
  const wheels = crvRig.wheels;
  const wheelRadius = crvRig.wheelRadius;

  // Start in right-hand carriageway (+Z = 2.15), heading +X across the bridge
  let carX = -10;
  let lastPosRev = 0;
  const carLaneZ = 2.15;
  const minCarX = -50;
  const maxCarX = 50;
  carGroup.position.set(carX, 0, carLaneZ);
  deckGroup.add(carGroup);

  // Soft Grounded Contact Shadow directly beneath the moving SUV
  const contactShadowTex = createContactShadowTexture();
  const contactShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(5.5, 2.55),
    new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.72,
    })
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.set(0, 0.025, 0);
  carGroup.add(contactShadow);

  // =========================================================================
  // METALLIC SILVER TOYOTA VIOS SEDAN (Driving Opposite Direction in -Z Lane!)
  // =========================================================================
  const viosRig = createToyotaViosModel(maxAnisotropy);
  const viosGroup = viosRig.group;
  const viosBody = viosRig.bodyGroup;
  const viosWheels = viosRig.wheels;
  const viosWheelRadius = viosRig.wheelRadius;

  // Place on opposite carriageway (-Z = -2.15), rotated 180 deg to head -X
  let viosX = 14.5;
  const viosLaneZ = -2.15;
  viosGroup.position.set(viosX, 0, viosLaneZ);
  viosGroup.rotation.y = Math.PI;
  deckGroup.add(viosGroup);

  const viosShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(5.1, 2.35),
    new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.68,
    })
  );
  viosShadow.rotation.x = -Math.PI / 2;
  viosShadow.position.set(0, 0.025, 0);
  viosGroup.add(viosShadow);

  // 3D Physics Annotations (h line moves smoothly with the car down to water + v arrow at nose)
  const annotations = new PhysicsAnnotations();
  group.add(annotations.group);

  // Vận tốc mượt (đơn vị thế giới/giây) của hai xe: mỗi khung hình damp về vận tốc
  // mục tiêu thay vì gán thẳng params.v — xe tăng/giảm tốc dần, không giật khi kéo
  // thanh trượt vận tốc, bấm Phát/Tạm dừng hay khi fps tụt. Khởi đầu 0 để xe
  // tăng tốc dần từ lúc mở cảnh. Bánh xe vẫn quay khớp đúng quãng đường đã đi
  // (góc quay = quãng đường / bán kính bánh) nên không bị trượt.
  const SPEED_DAMP_LAMBDA = 2.2;
  let currentCrvSpeed = 0;
  let currentViosSpeed = 0;
  // Cao độ cầu ở lần dựng hình học gần nhất (xem updateBridgeGeometry).
  let lastBuiltDeckY = Number.NaN;

  // Dynamic smooth bridge elevation state
  let currentDeckY = 5.4;
  const heightLabelPos = new THREE.Vector3();
  const velocityLabelPos = new THREE.Vector3();

  const updateBridgeGeometry = (deckY: number) => {
    deckGroup.position.y = deckY;

    // Bỏ qua việc dựng lại 112 dây văng + chân tháp khi cao độ cầu gần như không
    // đổi (dưới 0,4 mm): hình học là hàm thuần của deckY nên ma trận không khác
    // gì, mà việc tính lại mỗi khung hình tốn CPU, kéo tụt fps và làm xe giật
    // theo từng khung hình. Lần đầu lastBuiltDeckY là NaN nên vẫn dựng đủ.
    if (Math.abs(deckY - lastBuiltDeckY) < 0.0004) return;
    lastBuiltDeckY = deckY;

    // 1. Move upper inverted-Y pylons cleanly with the deck
    for (const upper of upperPylonGroups) {
      upper.position.y = deckY;
    }

    // 2. Dynamically orient & stretch lower V-spread diamond concrete legs from pier plinth to deck knuckle
    for (const leg of lowerLegBindings) {
      _pStart.set(leg.pylonX, 1.0, leg.side * 2.65);
      _pEnd.set(leg.pylonX, deckY - 0.5, leg.side * 6.05);
      _dirVec.subVectors(_pEnd, _pStart);
      const len = Math.max(0.6, _dirVec.length());
      _midVec.addVectors(_pStart, _pEnd).multiplyScalar(0.5);

      leg.mesh.position.copy(_midVec);
      leg.mesh.scale.set(1, len, 1);
      leg.mesh.quaternion.setFromUnitVectors(_upVec, _dirVec.normalize());
    }

    // 3. Stretch approach viaduct piers cleanly to underside of deck
    const approachH = Math.max(0.5, deckY - 1.15);
    for (const p of approachPierMeshes) {
      p.scale.y = approachH;
    }

    // 4. Recompute all 112 instanced stay-cable matrices cleanly from spire anchors to deck edges
    for (let i = 0; i < cableSpecs.length; i++) {
      const c = cableSpecs[i];
      _pStart.set(c.pylonX, deckY + c.spireYFromDeck, c.spireZ);
      _pEnd.set(c.deckX, deckY + 0.1, c.deckZ);

      _dirVec.subVectors(_pEnd, _pStart);
      const len = _dirVec.length();
      _midVec.addVectors(_pStart, _pEnd).multiplyScalar(0.5);
      _quat.setFromUnitVectors(_upVec, _dirVec.normalize());
      _scaleVec.set(1, len, 1);

      _mat4.compose(_midVec, _quat, _scaleVec);
      cableInstMesh.setMatrixAt(i, _mat4);
    }
    cableInstMesh.instanceMatrix.needsUpdate = true;
  };

  // Initial geometry alignment
  updateBridgeGeometry(currentDeckY);

  return {
    group,
    // Grand scenic 3/4 view showing both iconic Can Tho inverted-Y pylons, dense cable fans,
    // shimmering river, AND the bright red Honda CR-V RS driving smoothly across the bridge!
    defaultCameraPos: new THREE.Vector3(16.5, 13.5, 25.5),
    defaultTarget: new THREE.Vector3(0, 7.2, 0.8),
    background: new THREE.Color(0xe3c3a3),
    fog: new THREE.Fog(0xead0b5, 82, 245),
    sunPosition: new THREE.Vector3(38, 34, 24), // Warm golden-hour raking sunlight sculpting pylons & metallic CR-V
    sunColor: 0xffe4be,
    sunIntensity: 2.55,
    hemiSky: 0x93c5fd,
    hemiGround: 0x2d4a5e,
    hemiIntensity: 1.05,
    envIntensity: 1.15,
    shadowBounds: 46,
    update: (
      dt: number,
      elapsed: number,
      params: SceneParams,
      isPlaying: boolean,
      showAnnotations: boolean
    ): LabelAnchors => {
      // Chặn dt để xe không nhảy cóc khi tab chạy nền lâu rồi quay lại, hay khi
      // một khung hình bị lag: mỗi bước tích phân tối đa 0,05 s, phần thời gian
      // thừa bị bỏ (xe chạy chậm hơn thực tế một chút trong nhịp lag đó thay vì
      // nhảy vọt). PhysicsViewport cũng đã clamp dt ở 0,05 s; đây là lớp chặn
      // phòng thủ ngay trong scene.
      const stepDt = THREE.MathUtils.clamp(dt, 0, 0.05);

      // Smoothly map h (5m..60m) to visual bridge height (2.6..10.4 world units)
      const targetDeckY = THREE.MathUtils.mapLinear(params.h, 5, 60, 2.6, 10.4);
      currentDeckY = THREE.MathUtils.damp(currentDeckY, targetDeckY, 6.2, stepDt);
      updateBridgeGeometry(currentDeckY);

      // Apply manual red-car position scrub immediately (works both while playing & paused)
      if (params.positionRev !== lastPosRev) {
        carX = THREE.MathUtils.clamp(params.position, minCarX, maxCarX);
        carGroup.position.x = carX;
        lastPosRev = params.positionRev;
      }

      // Vận tốc mục tiêu từ thanh trượt; khi Tạm dừng mục tiêu = 0 để xe giảm tốc
      // dần rồi dừng hẳn thay vì đứng khựng trong một khung hình. Damp theo
      // stepDt nên độ mượt không phụ thuộc fps (tốc độ hội tụ ~ e^(-2,2·t)).
      const targetCrvSpeed = isPlaying ? params.v * 0.58 : 0;
      currentCrvSpeed = THREE.MathUtils.damp(
        currentCrvSpeed,
        targetCrvSpeed,
        SPEED_DAMP_LAMBDA,
        stepDt
      );
      const targetViosSpeed = isPlaying ? (params.vOpposite ?? 16) * 0.58 : 0;
      currentViosSpeed = THREE.MathUtils.damp(
        currentViosSpeed,
        targetViosSpeed,
        SPEED_DAMP_LAMBDA,
        stepDt
      );

      if (isPlaying) {
        water.update(elapsed);
      }

      // REAL CAR MOTION: The Honda CR-V actually drives forward along the stationary bridge!
      // Visual travel speed scales cleanly with v (1 world unit ≈ 1.4m for comfortable observation)
      // Xe lăn bánh theo vận tốc MƯỢT (không phải vận tốc mục tiêu thô): quãng đường
      // mỗi khung hình dx = v_mượt · stepDt, nên khi tăng/giảm tốc xe không giật,
      // và khi Tạm dừng xe còn đà trớn rồi dừng hẳn.
      if (Math.abs(currentCrvSpeed) > 0.005) {
        const dx = currentCrvSpeed * stepDt;
        carX += dx;
        if (carX > maxCarX) {
          carX = minCarX;
        }
        carGroup.position.x = carX;

        // Spin all 4 black RS alloy wheels in exact physical lockstep with distance traveled (dx / r)
        const wheelSpin = dx / wheelRadius;
        for (const w of wheels) {
          w.rotation.z -= wheelSpin;
        }
      }

      // Subtle realistic suspension micro-bounce while driving (biên độ theo vận
      // tốc mượt nên rung cũng tắt dần cùng xe thay vì tắt đột ngột ở v = 0,5).
      const smoothCrvV = currentCrvSpeed / 0.58;
      const vibe =
        smoothCrvV > 0.5
          ? Math.sin(elapsed * 20) * 0.012 * Math.min(1, smoothCrvV / 25)
          : 0;
      carBody.position.y = vibe;

      // ONCOMING SILVER TOYOTA VIOS: Cruises in opposite lane (-X) at user-adjustable speed
      if (Math.abs(currentViosSpeed) > 0.005) {
        const viosDist = currentViosSpeed * stepDt;
        viosX -= viosDist;
        if (viosX < minCarX) {
          viosX = maxCarX;
        }
        viosGroup.position.x = viosX;

        const viosWheelSpin = viosDist / viosWheelRadius;
        for (const vw of viosWheels) {
          vw.rotation.z -= viosWheelSpin;
        }
      }
      const smoothViosV = currentViosSpeed / 0.58;
      viosBody.position.y =
        smoothViosV > 0.5
          ? Math.sin(elapsed * 22 + 1.3) * 0.01 * Math.min(1, smoothViosV / 25)
          : 0;

      // 3D Physics Annotations dynamically track the moving Honda CR-V!
      // Height line drops vertically from beside the moving car straight down to river surface (y = 0)
      _hBottom.set(carX, 0, deckWidth / 2 + 0.55);
      _hTop.set(carX, currentDeckY, deckWidth / 2 + 0.55);
      annotations.updateHeight(_hBottom, _hTop, showAnnotations, true, heightLabelPos);

      // Velocity vector arrow extends forward from the moving SUV's front nose
      _velOrigin.set(carX + 2.58, currentDeckY + 0.88, carLaneZ);
      const arrowLen = THREE.MathUtils.mapLinear(params.v, 0, 45, 0, 6.2);
      annotations.updateVelocity(_velOrigin, _velDir, arrowLen, showAnnotations, velocityLabelPos);

      return {
        heightWorldPos: heightLabelPos,
        velocityWorldPos: velocityLabelPos,
        showVelocity: showAnnotations && params.v > 0.2,
        currentPosition: carX,
      };
    },
    dispose: () => {
      annotations.dispose();
      disposeHierarchy(group);
    },
  };
}
