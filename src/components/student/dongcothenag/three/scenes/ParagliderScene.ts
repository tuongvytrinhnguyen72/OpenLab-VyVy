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
import { createDetailedParagliderModel } from '../models/ParagliderModel';

const _velOrigin = new THREE.Vector3();
const _velDir = new THREE.Vector3(1, 0, 0);
const _hBottom = new THREE.Vector3();
const _hTop = new THREE.Vector3();

/**
 * Scene 2: High-detail Paraglider soaring smoothly over a sunlit tropical coastal bay
 * backed by misty layered emerald mountains & golden-green terraced hillsides!
 */
export function createParagliderScene(maxAnisotropy: number): SceneController {
  const group = new THREE.Group();

  // Bright clear sky dome matching the vibrant mountain/bay atmosphere
  const sky = createSkyDome(0x1688d8, 0xd4f0ff, 0x38bdf8);
  group.add(sky);

  // Crystal turquoise tropical bay water (reference datum h = 0 m)
  const water = createAnimatedWater({
    size: 360,
    segments: 88,
    color: 0x06b6d4,
    deepColor: 0x0369a1,
    waveHeight: 0.15,
    waveScale: 0.15,
  });
  group.add(water.mesh);

  // =========================================================================
  // SCENIC BAY + LAYERED EMERALD MOUNTAINS & GOLDEN-GREEN TERRACED HILLSIDES
  // =========================================================================
  const terrainGeo = new THREE.PlaneGeometry(280, 170, 112, 68);
  terrainGeo.rotateX(-Math.PI / 2);
  const tPos = terrainGeo.attributes.position as THREE.BufferAttribute;
  const tColors = new Float32Array(tPos.count * 3);

  const cSand = new THREE.Color(0xf0c982);
  const cTerraceGold = new THREE.Color(0xcfd43b); // Sunlit golden-green rice terraces (Photo 3 nod!)
  const cTerraceGreen = new THREE.Color(0x3f8f46);
  const cForest = new THREE.Color(0x215c3d);
  const cBlueRidge = new THREE.Color(0x4b7485); // Atmospheric hazy distant mountain peaks (Photo 1 & 2!)
  const tmpCol = new THREE.Color();

  for (let i = 0; i < tPos.count; i++) {
    const x = tPos.getX(i);
    const z = tPos.getZ(i); // Placed at z = -66

    const bayCurve = Math.cos(x * 0.019) * 22 - 4;
    const distInland = bayCurve - z;

    let y = -1.8;
    if (distInland > 0) {
      const beachRise = Math.min(distInland * 0.14, 1.5);
      const ridgeFactor = Math.max(0, distInland - 10);
      const peaks =
        Math.sin(x * 0.042 + 0.5) * 0.52 +
        Math.cos(x * 0.088 - z * 0.036) * 0.34 +
        Math.sin(x * 0.16 + z * 0.08) * 0.14;
      const mountainH = Math.pow(ridgeFactor * 0.135, 1.38) * (7.2 + peaks * 5.0);
      y = -0.35 + beachRise + mountainH;

      // Subtle terraced contour stepping on lower-mid sunny hillside slopes (y = 2.5..11)
      if (y > 2.2 && y < 11.5 && Math.abs(x) < 55) {
        y = Math.floor(y * 1.15) / 1.15 + (y * 1.15 - Math.floor(y * 1.15)) * 0.35;
      }
    } else {
      y = Math.max(-2.2, -0.35 + distInland * 0.12);
    }

    tPos.setY(i, y);

    if (y < 1.55) {
      tmpCol.copy(cSand);
    } else if (y < 10.5 && Math.abs(x) < 52) {
      // Sunlit terraced contour bands alternating lush green & golden harvest sheen
      const stepWave = Math.sin(y * 5.2 + Math.sin(x * 0.08) * 2.0) * 0.5 + 0.5;
      tmpCol.copy(cTerraceGreen).lerp(cTerraceGold, stepWave * 0.58);
    } else if (y < 18) {
      tmpCol.copy(cTerraceGreen).lerp(cForest, Math.min(1, (y - 5) / 13));
    } else {
      tmpCol.copy(cForest).lerp(cBlueRidge, Math.min(1, (y - 18) / 16));
    }

    tColors[i * 3] = tmpCol.r;
    tColors[i * 3 + 1] = tmpCol.g;
    tColors[i * 3 + 2] = tmpCol.b;
  }

  terrainGeo.setAttribute('color', new THREE.BufferAttribute(tColors, 3));
  terrainGeo.computeVertexNormals();

  const terrain = new THREE.Mesh(
    terrainGeo,
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.9,
      metalness: 0.02,
    })
  );
  terrain.position.set(0, 0, -66);
  terrain.receiveShadow = true;
  group.add(terrain);

  // Instanced lush coastal & hillside trees
  const treeCount = 76;
  const trunkGeo = new THREE.CylinderGeometry(0.14, 0.22, 2.2, 6);
  trunkGeo.translate(0, 1.1, 0);
  const treeFoliageGeo = new THREE.DodecahedronGeometry(1.25, 0);
  treeFoliageGeo.translate(0, 2.6, 0);

  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x734f32, roughness: 0.9 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x2d7f46, roughness: 0.82 });

  const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
  const leafInst = new THREE.InstancedMesh(treeFoliageGeo, leafMat, treeCount);
  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();

  for (let i = 0; i < treeCount; i++) {
    const tx = -95 + (i / treeCount) * 190 + Math.sin(i * 13.7) * 3.4;
    const bayShoreLocalZ = Math.cos(tx * 0.019) * 22 - 4;
    const inlandOffset = 9 + ((i * 7) % 18);
    const localZ = bayShoreLocalZ - inlandOffset;
    const ty = 1.15 + inlandOffset * 0.14;
    const scale = 0.85 + ((i * 11) % 5) * 0.11;

    dummy.position.set(tx, ty, localZ - 66);
    dummy.rotation.set(0, i * 1.1, ((i % 3) - 1) * 0.05);
    dummy.scale.setScalar(scale);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(i, dummy.matrix);
    leafInst.setMatrixAt(i, dummy.matrix);

    tint.setHSL(0.35 + ((i % 5) - 2) * 0.015, 0.48, 0.30 + (i % 3) * 0.04);
    leafInst.setColorAt(i, tint);
  }
  trunkInst.computeBoundingSphere();
  leafInst.computeBoundingSphere();
  if (leafInst.instanceColor) leafInst.instanceColor.needsUpdate = true;
  group.add(trunkInst, leafInst);

  // Small Sailboats bobbing gracefully on the turquoise bay below
  const boats: { grp: THREE.Group; phase: number }[] = [];
  const hullMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35, metalness: 0.1 });
  const sailWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.65,
    side: THREE.DoubleSide,
  });
  const sailCoralMat = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    roughness: 0.65,
    side: THREE.DoubleSide,
  });
  const mastMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.6, roughness: 0.35 });

  const mainSailShape = new THREE.Shape();
  mainSailShape.moveTo(0, 0);
  mainSailShape.lineTo(0, 3.1);
  mainSailShape.quadraticCurveTo(0.85, 1.5, 1.65, 0.15);
  mainSailShape.closePath();
  const mainSailGeo = new THREE.ShapeGeometry(mainSailShape);

  const jibShape = new THREE.Shape();
  jibShape.moveTo(0, 0.25);
  jibShape.lineTo(0, 2.75);
  jibShape.lineTo(-1.15, 0.25);
  jibShape.closePath();
  const jibGeo = new THREE.ShapeGeometry(jibShape);

  [
    { x: -18, z: -12, rot: 0.45, scale: 1.05, coral: false },
    { x: 20, z: -6, rot: -0.6, scale: 0.92, coral: true },
    { x: -5, z: 18, rot: 0.25, scale: 0.85, coral: false },
  ].forEach((bp, idx) => {
    const bGrp = new THREE.Group();
    bGrp.position.set(bp.x, 0.05, bp.z);
    bGrp.rotation.y = bp.rot;
    bGrp.scale.setScalar(bp.scale);

    const hull = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.45, 1.15), hullMat);
    hull.position.y = 0.18;
    const bow = new THREE.Mesh(new THREE.ConeGeometry(0.65, 1.1, 4), hullMat);
    bow.rotation.z = Math.PI / 2;
    bow.rotation.x = Math.PI / 4;
    bow.position.set(-2.1, 0.22, 0);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 3.5, 8), mastMat);
    mast.position.set(-0.2, 1.9, 0);
    const mainSail = new THREE.Mesh(mainSailGeo, bp.coral ? sailCoralMat : sailWhiteMat);
    mainSail.position.set(-0.14, 0.55, 0);
    const jib = new THREE.Mesh(jibGeo, sailWhiteMat);
    jib.position.set(-0.28, 0.45, 0);

    bGrp.add(hull, bow, mast, mainSail, jib);
    group.add(bGrp);
    boats.push({ grp: bGrp, phase: idx * 2.1 });
  });

  // Volumetric Fluffy White Cumulus Clouds drifting behind the ridge (Photo 1 atmosphere!)
  const cloudMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.94,
    metalness: 0.0,
    emissive: 0xe0f2fe,
    emissiveIntensity: 0.16,
  });
  const clouds: { grp: THREE.Group; speed: number }[] = [];
  const puffGeo = new THREE.SphereGeometry(1, 14, 12);
  [
    { x: -42, y: 20, z: -50, s: 1.65 },
    { x: 10, y: 23, z: -58, s: 1.95 },
    { x: 52, y: 18, z: -42, s: 1.45 },
    { x: -60, y: 17, z: -22, s: 1.25 },
    { x: 34, y: 21, z: -20, s: 1.15 },
  ].forEach((cd, idx) => {
    const cGrp = new THREE.Group();
    cGrp.position.set(cd.x, cd.y, cd.z);
    cGrp.scale.setScalar(cd.s);
    [
      [0, 0, 0, 2.6, 1.55, 1.85],
      [-2.2, -0.3, 0.2, 1.9, 1.2, 1.55],
      [2.3, -0.25, -0.1, 2.0, 1.25, 1.55],
      [0.6, 1.0, -0.2, 1.75, 1.25, 1.45],
      [-1.0, 0.75, 0.3, 1.5, 1.05, 1.35],
    ].forEach(([px, py, pz, sx, sy, sz]) => {
      const m = new THREE.Mesh(puffGeo, cloudMat);
      m.position.set(px, py, pz);
      m.scale.set(sx, sy, sz);
      cGrp.add(m);
    });
    group.add(cGrp);
    clouds.push({ grp: cGrp, speed: 0.42 + (idx % 3) * 0.16 });
  });

  // =========================================================================
  // HIGH-DETAIL 32-CELL PARAGLIDER + PILOT (Soaring Smoothly in Real Motion!)
  // =========================================================================
  const gliderRig = createDetailedParagliderModel(maxAnisotropy);
  const gliderRoot = gliderRig.group;
  const gliderBody = gliderRig.wingAndPilot;
  group.add(gliderRoot);

  // Crisp streamlined airflow streaks flowing past the canopy & pilot proportional to v
  const windCount = 24;
  const windGeo = new THREE.CylinderGeometry(0.02, 0.02, 2.9, 6);
  windGeo.rotateZ(Math.PI / 2);
  const windMat = new THREE.MeshBasicMaterial({
    color: 0xf0f9ff,
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
  });
  const windStreaks: { mesh: THREE.Mesh; yOff: number; zOff: number; speedMul: number }[] = [];
  for (let i = 0; i < windCount; i++) {
    const wMesh = new THREE.Mesh(windGeo, windMat);
    const yOff = 0.2 + ((i * 17) % 11) * 0.62;
    const zOff = ((i % 7) - 3) * 1.6 + Math.sin(i * 3.1) * 0.4;
    wMesh.position.set(-14 + (i / windCount) * 28, yOff, zOff);
    gliderRoot.add(wMesh);
    windStreaks.push({
      mesh: wMesh,
      yOff,
      zOff,
      speedMul: 0.85 + (i % 4) * 0.15,
    });
  }

  // 3D Physics Annotations (h line drops straight down to turquoise sea + tangential v arrow)
  const annotations = new PhysicsAnnotations();
  group.add(annotations.group);

  // Smooth elliptical coastal soaring flight circuit over the bay!
  let flightPhase = THREE.MathUtils.degToRad(72); // Start facing nicely across the front-center hero frame!
  let lastPosRev = 0;
  const ellipseRx = 14.5;
  const ellipseRz = 8.2;
  let currentGliderY = 5.4;
  const heightLabelPos = new THREE.Vector3();
  const velocityLabelPos = new THREE.Vector3();

  return {
    group,
    // Crisp 3/4 scenic angle showcasing the tall arched crimson-white-blue paraglider soaring over the bay & mountains!
    defaultCameraPos: new THREE.Vector3(11.5, 11.8, 22.8),
    defaultTarget: new THREE.Vector3(0, 7.6, -2.0),
    background: new THREE.Color(0x9be0ff),
    fog: new THREE.Fog(0xc3ebff, 76, 235),
    sunPosition: new THREE.Vector3(42, 56, 38),
    sunColor: 0xfff8ec,
    sunIntensity: 2.35,
    hemiSky: 0x7dd3fc,
    hemiGround: 0x155e75,
    hemiIntensity: 1.05,
    envIntensity: 1.0,
    shadowBounds: 38,
    update: (
      dt: number,
      elapsed: number,
      params: SceneParams,
      isPlaying: boolean,
      showAnnotations: boolean
    ): LabelAnchors => {
      // Smoothly map h (20m..300m) to visual flight altitude (2.2..11.4 world units)
      const targetY = THREE.MathUtils.mapLinear(params.h, 20, 300, 2.2, 11.4);
      currentGliderY = THREE.MathUtils.damp(currentGliderY, targetY, 5.5, dt);

      // Apply manual paraglider position scrub immediately (works both while playing & paused)
      if (params.positionRev !== lastPosRev) {
        flightPhase = THREE.MathUtils.degToRad(params.position);
        lastPosRev = params.positionRev;
      }

      if (isPlaying) {
        water.update(elapsed);

        // Advance paraglider smoothly along the wide elliptical coastal thermal path proportional to v!
        const angularSpeed = (params.v / 12) * 0.24;
        flightPhase = (flightPhase + angularSpeed * dt) % (Math.PI * 2);

        // Drift clouds & bob sailboats
        for (const c of clouds) {
          c.grp.position.x -= c.speed * dt;
          if (c.grp.position.x < -82) c.grp.position.x = 82;
        }
        for (const b of boats) {
          b.grp.rotation.z = Math.sin(elapsed * 1.6 + b.phase) * 0.065;
          b.grp.rotation.x = Math.cos(elapsed * 1.2 + b.phase) * 0.045;
          b.grp.position.y = 0.04 + Math.sin(elapsed * 1.5 + b.phase) * 0.07;
        }

        // Streamlined airflow streaks passing wing proportional to v
        const flowSpeed = params.v * 0.9;
        windMat.opacity = THREE.MathUtils.clamp((params.v - 1.5) / 18, 0, 0.5);
        for (const w of windStreaks) {
          w.mesh.visible = params.v > 1.5;
          if (w.mesh.visible) {
            w.mesh.position.x -= flowSpeed * w.speedMul * dt;
            if (w.mesh.position.x < -14) w.mesh.position.x += 28;
            w.mesh.position.y = w.yOff + Math.sin(elapsed * 2 + w.mesh.position.x * 0.25) * 0.08;
            w.mesh.scale.x = 0.55 + (params.v / 28) * 1.25;
          }
        }
      }

      // Compute exact 3D soaring position & forward tangent heading on the coastal ellipse
      const gx = Math.cos(flightPhase) * ellipseRx;
      const gz = Math.sin(flightPhase) * ellipseRz;
      const tx = -Math.sin(flightPhase) * ellipseRx;
      const tz = Math.cos(flightPhase) * ellipseRz;
      _velDir.set(tx, 0, tz).normalize();

      const bob = isPlaying ? Math.sin(elapsed * 1.45) * 0.22 : 0;
      const gy = currentGliderY + bob;

      gliderRoot.position.set(gx, gy, gz);
      // Orient local +X along the exact instantaneous flight tangent vector!
      gliderRoot.rotation.y = Math.atan2(-_velDir.z, _velDir.x);

      // Authentic inward banking roll into the turn + gentle breeze sway
      const speedFactor = THREE.MathUtils.clamp(params.v / 18, 0, 1.3);
      const bankRoll = 0.16 * speedFactor + (isPlaying ? Math.sin(elapsed * 1.05) * 0.055 : 0);
      const glidePitch = -0.05 * speedFactor + (isPlaying ? Math.cos(elapsed * 1.25) * 0.035 : 0);
      gliderBody.rotation.x = bankRoll; // Positive X roll banks inward toward ellipse center (+Z local)!
      gliderBody.rotation.z = glidePitch;

      // Height dimension line h drops straight down from pilot harness to turquoise bay surface (y = 0)
      _hBottom.set(gx, 0, gz);
      _hTop.set(gx, gy + gliderRig.pilotAnchorY, gz);
      annotations.updateHeight(_hBottom, _hTop, showAnnotations, true, heightLabelPos);

      // Velocity arrow v extends cleanly forward along instantaneous flight path tangent!
      _velOrigin.set(gx, gy + 2.6, gz).addScaledVector(_velDir, 1.45);
      const arrowLen = THREE.MathUtils.mapLinear(params.v, 0, 28, 0, 5.8);
      annotations.updateVelocity(_velOrigin, _velDir, arrowLen, showAnnotations, velocityLabelPos);

      return {
        heightWorldPos: heightLabelPos,
        velocityWorldPos: velocityLabelPos,
        showVelocity: showAnnotations && params.v > 0.2,
        currentPosition: ((THREE.MathUtils.radToDeg(flightPhase) % 360) + 360) % 360,
      };
    },
    dispose: () => {
      annotations.dispose();
      disposeHierarchy(group);
    },
  };
}
