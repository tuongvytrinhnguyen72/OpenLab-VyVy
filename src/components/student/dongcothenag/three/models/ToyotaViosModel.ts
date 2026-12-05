import * as THREE from 'three';

export interface ToyotaViosRig {
  group: THREE.Group;
  bodyGroup: THREE.Group;
  wheels: THREE.Group[];
  wheelRadius: number;
}

function createCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

function toColorTex(canvas: HTMLCanvasElement, maxAniso: number): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(maxAniso, 16);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Procedural Toyota Vios Upper Chrome Wing Grille + Central Oval Toyota Emblem
 */
function createViosUpperGrilleTexture(maxAniso: number): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(1024, 224);

  // Dark piano-black upper grille recess
  ctx.fillStyle = '#0c1017';
  ctx.fillRect(0, 0, 1024, 224);

  // Signature twin swept metallic silver/chrome wing bars flaring outward from emblem
  const chromeGrad = ctx.createLinearGradient(0, 30, 0, 180);
  chromeGrad.addColorStop(0, '#ffffff');
  chromeGrad.addColorStop(0.35, '#cbd5e1');
  chromeGrad.addColorStop(0.65, '#f8fafc');
  chromeGrad.addColorStop(1, '#64748b');

  // Top chrome wing bar
  ctx.fillStyle = chromeGrad;
  ctx.beginPath();
  ctx.moveTo(0, 34);
  ctx.quadraticCurveTo(512, 92, 1024, 34);
  ctx.lineTo(1024, 72);
  ctx.quadraticCurveTo(512, 128, 0, 72);
  ctx.closePath();
  ctx.fill();

  // Lower slim chrome accent wing
  ctx.beginPath();
  ctx.moveTo(40, 118);
  ctx.quadraticCurveTo(512, 162, 984, 118);
  ctx.lineTo(984, 138);
  ctx.quadraticCurveTo(512, 182, 40, 138);
  ctx.closePath();
  ctx.fill();

  // Central Oval Toyota Emblem (black backing + 3 interlocking chrome ellipses)
  const cx = 512;
  const cy = 114;
  ctx.save();
  ctx.fillStyle = '#0a0d14';
  ctx.beginPath();
  ctx.ellipse(cx, cy, 86, 62, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = chromeGrad;
  // Outer oval ring
  ctx.lineWidth = 12;
  ctx.beginPath();
  ctx.ellipse(cx, cy, 80, 56, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Inner vertical oval
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.ellipse(cx, cy + 4, 21, 46, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Inner horizontal upper oval
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.ellipse(cx, cy - 18, 56, 17, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  return toColorTex(canvas, maxAniso);
}

/**
 * Iconic Large Black Trapezoidal Lower Mouth Grille with Horizontal Slats
 */
function createViosLowerMouthTexture(maxAniso: number): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512, 256);

  ctx.fillStyle = '#0b0e14';
  ctx.fillRect(0, 0, 512, 256);

  // Horizontal matte-satin black grille louvers
  for (let y = 26; y < 240; y += 34) {
    const grad = ctx.createLinearGradient(0, y, 0, y + 16);
    grad.addColorStop(0, '#303744');
    grad.addColorStop(0.5, '#171c24');
    grad.addColorStop(1, '#090b10');
    ctx.fillStyle = grad;
    ctx.fillRect(10, y, 492, 15);
  }

  return toColorTex(canvas, maxAniso);
}

/**
 * Swept-Back Multi-Reflector Chrome Headlight with Amber Inner Turn-Signal Bulb (Photo 1 & 3!)
 */
function createViosHeadlightTexture(maxAniso: number, flipAmber: boolean): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512, 192);

  // Bright chrome multi-reflector interior housing
  const bg = ctx.createLinearGradient(0, 0, 0, 192);
  bg.addColorStop(0, '#e2e8f0');
  bg.addColorStop(0.45, '#94a3b8');
  bg.addColorStop(0.75, '#cbd5e1');
  bg.addColorStop(1, '#334155');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 192);

  // Dark horizontal chrome divider accent
  ctx.fillStyle = 'rgba(15, 23, 42, 0.35)';
  ctx.fillRect(0, 0, 512, 22);
  ctx.fillRect(0, 170, 512, 22);

  // Main halogen/projector crystal reflector chamber
  const mainX = flipAmber ? 310 : 202;
  const mainGrad = ctx.createRadialGradient(mainX, 96, 8, mainX, 96, 74);
  mainGrad.addColorStop(0, '#ffffff');
  mainGrad.addColorStop(0.5, '#f1f5f9');
  mainGrad.addColorStop(1, '#475569');
  ctx.fillStyle = mainGrad;
  ctx.beginPath();
  ctx.arc(mainX, 96, 68, 0, Math.PI * 2);
  ctx.fill();

  // Signature Amber Orange inner turn-signal reflector bulb (visible in Photo 1 & 3!)
  const amberX = flipAmber ? 92 : 420;
  const amberGrad = ctx.createRadialGradient(amberX, 118, 4, amberX, 118, 44);
  amberGrad.addColorStop(0, '#fb923c');
  amberGrad.addColorStop(0.55, '#ea580c');
  amberGrad.addColorStop(1, '#7c2d12');
  ctx.fillStyle = amberGrad;
  ctx.beginPath();
  ctx.arc(amberX, 118, 42, 0, Math.PI * 2);
  ctx.fill();

  return toColorTex(canvas, maxAniso);
}

/**
 * Crisp Black "VIOS" Show Plate (matching Photo 1)
 */
function createViosPlateTexture(maxAniso: number): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512, 200);
  ctx.fillStyle = '#090b10';
  ctx.fillRect(0, 0, 512, 200);
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, 496, 184);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'italic 700 104px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('VIOS', 256, 106);

  return toColorTex(canvas, maxAniso);
}

/**
 * Sculpted Lofted 3-Box Compact Sedan Lower Body Shell (Toyota Vios proportions)
 * with sloping compact nose, crisp side character line, raised trunk deck, and clean wheel wells
 */
function createSculptedSedanBodyGeometry(): THREE.BufferGeometry {
  const xStations: number[] = [
    -2.18, -2.12, -2.02, -1.88, -1.72,
    -1.64, -1.52, -1.36, -1.24, -1.10, -0.96, -0.84,
    -0.44, 0.0, 0.44, 0.84,
    0.94, 1.08, 1.22, 1.36, 1.50, 1.64, 1.76,
    1.92, 2.06, 2.16, 2.21, 2.24,
  ];

  const wheelFrontX = 1.34;
  const wheelRearX = -1.26;
  const wheelCenterY = 0.345;
  const archCutR = 0.40;

  const sampleProfile = (x: number) => {
    // Sleek plan-view nose & tail taper
    let widthScale = 1.0;
    if (x > 1.58) {
      const t = (x - 1.58) / (2.24 - 1.58);
      widthScale = 1.0 - 0.17 * Math.pow(t, 1.75);
    } else if (x < -1.62) {
      const t = (-1.62 - x) / (-1.62 - -2.18);
      widthScale = 1.0 - 0.14 * Math.pow(t, 1.65);
    }

    // Beltline & 3-box deck height (sloping hood forward, elevated compact sedan trunk at rear!)
    let beltY = 0.94;
    let centerTopY = 0.98;
    if (x > 0.85) {
      // Smooth downward-sloping Toyota Vios hood
      const t = (x - 0.85) / (2.24 - 0.85);
      beltY = 0.95 - 0.16 * Math.pow(t, 1.35);
      centerTopY = beltY + 0.045 * (1 - 0.55 * t);
    } else if (x < -1.28) {
      // Distinct protruding 3-box sedan trunk lid
      const t = (-1.28 - x) / (-1.28 - -2.18);
      beltY = 0.96 + 0.03 * Math.sin(t * Math.PI * 0.7) - 0.07 * Math.pow(Math.max(0, (t - 0.65) / 0.35), 2);
      centerTopY = beltY + 0.03;
    }

    let botY = 0.19;
    if (x > 1.78) botY = 0.19 + ((x - 1.78) / 0.46) * 0.04;
    else if (x < -1.72) botY = 0.19 + ((-1.72 - x) / 0.46) * 0.09;

    const maxW = 0.855 * widthScale;
    const shoulderW = 0.84 * widthScale;
    const beltW = 0.79 * widthScale;

    const raw: [number, number][] = [
      [0.0, botY],
      [maxW * 0.72, botY],
      [maxW * 0.96, botY + 0.05],
      [maxW * 0.99, botY + 0.16],
      [maxW, 0.48],
      [maxW * 1.01, 0.64], // Lower door sculpted swell
      [shoulderW, 0.78],
      [shoulderW * 0.99, 0.86], // Crisp Vios rising side character line
      [beltW, beltY],
      [beltW * 0.78, centerTopY - 0.01],
      [beltW * 0.42, centerTopY],
      [0.0, centerTopY + 0.005],
    ];

    const distFrontX = Math.abs(x - wheelFrontX);
    const distRearX = Math.abs(x - wheelRearX);

    return raw.map(([z, y]) => {
      let adjZ = z;
      if (z > 0.48) {
        const dF = Math.hypot(distFrontX, y - wheelCenterY);
        const dR = Math.hypot(distRearX, y - wheelCenterY);
        const dMin = Math.min(dF, dR);
        if (dMin < archCutR && y < wheelCenterY + archCutR) {
          const recessT = THREE.MathUtils.smoothstep(archCutR - dMin, 0, 0.075);
          adjZ = THREE.MathUtils.lerp(z, 0.54, recessT);
        }
      }
      return [adjZ, y] as [number, number];
    });
  };

  const fullLoopCount = 22; // 12 right points + 10 mirrored left points
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const getFullLoop = (x: number): [number, number][] => {
    const right = sampleProfile(x);
    const loop: [number, number][] = [];
    for (let i = 0; i < right.length; i++) loop.push(right[i]);
    for (let i = right.length - 2; i >= 1; i--) loop.push([-right[i][0], right[i][1]]);
    return loop;
  };

  for (let xi = 0; xi < xStations.length; xi++) {
    const x = xStations[xi];
    const loop = getFullLoop(x);
    const u = (x + 2.18) / (2.24 + 2.18);
    for (let j = 0; j < loop.length; j++) {
      positions.push(x, loop[j][1], loop[j][0]);
      uvs.push(u, j / loop.length);
    }
  }

  for (let xi = 0; xi < xStations.length - 1; xi++) {
    const rowA = xi * fullLoopCount;
    const rowB = (xi + 1) * fullLoopCount;
    for (let j = 0; j < fullLoopCount; j++) {
      const jNext = (j + 1) % fullLoopCount;
      const a = rowA + j;
      const b = rowA + jNext;
      const c = rowB + j;
      const d = rowB + jNext;
      indices.push(a, c, b, b, c, d);
    }
  }

  // Properly oriented outward Front & Rear End Caps
  const addEndCap = (stationIdx: number, flip: boolean) => {
    const row = stationIdx * fullLoopCount;
    const x = xStations[stationIdx];
    const centerIdx = positions.length / 3;
    positions.push(x, 0.56, 0);
    uvs.push(flip ? 1 : 0, 0.5);
    for (let j = 0; j < fullLoopCount; j++) {
      const jNext = (j + 1) % fullLoopCount;
      if (flip) indices.push(centerIdx, row + jNext, row + j);
      else indices.push(centerIdx, row + j, row + jNext);
    }
  };
  addEndCap(0, false); // Rear (-X outward)
  addEndCap(xStations.length - 1, true); // Front (+X outward)

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Build the high-detail 3D Metallic Silver Toyota Vios Sedan matching the 3 reference photos
 */
export function createToyotaViosModel(maxAniso: number): ToyotaViosRig {
  const group = new THREE.Group();
  const bodyGroup = new THREE.Group();
  group.add(bodyGroup);

  const wheelRadius = 0.345;
  const wheelFrontX = 1.34;
  const wheelRearX = -1.26;

  // =========================================================================
  // CALIBRATED METALLIC SILVER TOYOTA VIOS PBR MATERIALS
  // =========================================================================
  const silverPaintMat = new THREE.MeshPhysicalMaterial({
    color: 0xd0d6de, // Crisp Metallic Silver / Champagne Silver matching Photos 1-3
    metalness: 0.62,
    roughness: 0.22,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    envMapIntensity: 1.5,
  });

  const matteBlackMat = new THREE.MeshStandardMaterial({
    color: 0x141820,
    metalness: 0.1,
    roughness: 0.55,
  });

  const glossBlackMat = new THREE.MeshPhysicalMaterial({
    color: 0x0b0e14,
    metalness: 0.2,
    roughness: 0.14,
    clearcoat: 0.9,
    clearcoatRoughness: 0.08,
  });

  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    metalness: 0.95,
    roughness: 0.12,
    envMapIntensity: 1.6,
  });

  const tintedGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0f1924,
    metalness: 0.14,
    roughness: 0.05,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    transparent: true,
    opacity: 0.64,
    side: THREE.DoubleSide,
    envMapIntensity: 1.6,
  });

  const interiorDarkMat = new THREE.MeshStandardMaterial({
    color: 0x1e222a,
    roughness: 0.85,
  });

  const interiorSeatMat = new THREE.MeshStandardMaterial({
    color: 0x3b3732, // Subtle warm dark beige-charcoal Toyota cabin tone visible in Photo 1
    roughness: 0.78,
  });

  // =========================================================================
  // 1. SCULPTED 3-BOX SEDAN LOWER BODY + INNER WHEEL WELL DRUMS
  // =========================================================================
  const lowerBodyGeo = createSculptedSedanBodyGeometry();
  const lowerBodyMesh = new THREE.Mesh(lowerBodyGeo, silverPaintMat);
  lowerBodyMesh.castShadow = true;
  lowerBodyMesh.receiveShadow = true;
  bodyGroup.add(lowerBodyMesh);

  for (const ax of [wheelFrontX, wheelRearX]) {
    for (const side of [-1, 1]) {
      const wellDrum = new THREE.Mesh(
        new THREE.CylinderGeometry(0.38, 0.38, 0.28, 18),
        matteBlackMat
      );
      wellDrum.rotation.x = Math.PI / 2;
      wellDrum.position.set(ax, wheelRadius + 0.02, side * 0.65);
      bodyGroup.add(wellDrum);
    }
  }

  // =========================================================================
  // 2. ARCHED SEDAN GREENHOUSE, ROOF, PILLARS, BLACK WINDOW TRIM & WHIP ANTENNA
  // =========================================================================
  // Smoothly arched compact sedan roof skin (silver metallic)
  const roofCurve = new THREE.Shape();
  roofCurve.moveTo(-1.12, 1.41);
  roofCurve.quadraticCurveTo(-0.22, 1.53, 0.44, 1.44);
  roofCurve.lineTo(0.49, 1.40);
  roofCurve.quadraticCurveTo(-0.22, 1.48, -1.08, 1.37);
  roofCurve.closePath();

  const roofGeo = new THREE.ExtrudeGeometry(roofCurve, {
    depth: 1.18,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.028,
    bevelSegments: 3,
  });
  roofGeo.translate(0, 0, -0.59);
  const roofMesh = new THREE.Mesh(roofGeo, silverPaintMat);
  roofMesh.castShadow = true;
  bodyGroup.add(roofMesh);

  // Twin black roof drip-channel moldings (characteristic Toyota Vios roof lines)
  [-1, 1].forEach((side) => {
    const channel = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.015, 0.03), matteBlackMat);
    channel.position.set(-0.32, 1.485, side * 0.52);
    bodyGroup.add(channel);
  });

  // Signature Slanted Rear Roof Whip Antenna (clearly visible in Photo 1!)
  const antennaBase = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.032, 0.03, 8), matteBlackMat);
  antennaBase.position.set(-0.98, 1.44, 0);
  const antennaRod = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.012, 0.28, 6), matteBlackMat);
  antennaRod.position.set(-1.05, 1.56, 0);
  antennaRod.rotation.z = 0.52;
  bodyGroup.add(antennaBase, antennaRod);

  const addPillarBeam = (
    p1: THREE.Vector3,
    p2: THREE.Vector3,
    wX: number,
    wZ: number,
    mat: THREE.Material
  ) => {
    const dir = new THREE.Vector3().subVectors(p2, p1);
    const len = dir.length();
    const mid = new THREE.Vector3().addVectors(p1, p2).multiplyScalar(0.5);
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(wX, len, wZ), mat);
    mesh.position.copy(mid);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    mesh.castShadow = true;
    bodyGroup.add(mesh);
  };

  for (const side of [-1, 1]) {
    // Raked silver A-pillar
    addPillarBeam(
      new THREE.Vector3(1.06, 0.94, side * 0.76),
      new THREE.Vector3(0.44, 1.44, side * 0.60),
      0.075,
      0.065,
      silverPaintMat
    );
    // Matte-black B-pillar divider between front & rear sedan doors (Photo 1 & 2!)
    addPillarBeam(
      new THREE.Vector3(-0.18, 0.95, side * 0.77),
      new THREE.Vector3(-0.22, 1.48, side * 0.60),
      0.095,
      0.04,
      matteBlackMat
    );
    // Curved silver C-pillar sweeping gracefully down to the sedan trunk!
    addPillarBeam(
      new THREE.Vector3(-1.58, 0.96, side * 0.74),
      new THREE.Vector3(-1.06, 1.41, side * 0.59),
      0.19,
      0.075,
      silverPaintMat
    );
    // Arched silver upper roof side rail
    addPillarBeam(
      new THREE.Vector3(0.44, 1.44, side * 0.60),
      new THREE.Vector3(-0.22, 1.48, side * 0.60),
      0.065,
      0.065,
      silverPaintMat
    );
    addPillarBeam(
      new THREE.Vector3(-0.22, 1.48, side * 0.60),
      new THREE.Vector3(-1.06, 1.41, side * 0.59),
      0.065,
      0.065,
      silverPaintMat
    );

    // Black window rubber perimeter seal (arched Toyota Vios DLO — Photo 1 & 2!)
    const sealPts = [
      new THREE.Vector3(0.95, 0.96, side * 0.775),
      new THREE.Vector3(0.40, 1.41, side * 0.618),
      new THREE.Vector3(-0.22, 1.455, side * 0.615),
      new THREE.Vector3(-0.98, 1.385, side * 0.618),
      new THREE.Vector3(-1.42, 0.99, side * 0.768),
      new THREE.Vector3(-0.20, 0.97, side * 0.78),
      new THREE.Vector3(0.95, 0.96, side * 0.775),
    ];
    const sealCurve = new THREE.CatmullRomCurve3(sealPts, false, 'catmullrom', 0.2);
    const windowSeal = new THREE.Mesh(
      new THREE.TubeGeometry(sealCurve, 48, 0.015, 6, false),
      matteBlackMat
    );
    bodyGroup.add(windowSeal);

    // Tinted Side Window Glass (outward normal oriented!)
    const sideWinGeo = new THREE.BufferGeometry();
    const sVerts = new Float32Array([
      0.93, 0.96, side * 0.765,
      -1.39, 0.99, side * 0.755,
      -0.98, 1.38, side * 0.612,
      0.41, 1.41, side * 0.612,
    ]);
    sideWinGeo.setAttribute('position', new THREE.BufferAttribute(sVerts, 3));
    sideWinGeo.setIndex(side > 0 ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]);
    sideWinGeo.computeVertexNormals();
    bodyGroup.add(new THREE.Mesh(sideWinGeo, tintedGlassMat));
  }

  // Swept-back Front Windshield (outward normals)
  const wsGeo = new THREE.BufferGeometry();
  wsGeo.setAttribute(
    'position',
    new THREE.BufferAttribute(
      new Float32Array([
        1.06, 0.94, -0.73,
        1.06, 0.94, 0.73,
        0.44, 1.44, 0.58,
        0.44, 1.44, -0.58,
      ]),
      3
    )
  );
  wsGeo.setIndex([0, 2, 1, 0, 3, 2]);
  wsGeo.computeVertexNormals();
  bodyGroup.add(new THREE.Mesh(wsGeo, tintedGlassMat));

  // Rear Sloping Sedan Backlight Glass
  const rwGeo = new THREE.BufferGeometry();
  rwGeo.setAttribute(
    'position',
    new THREE.BufferAttribute(
      new Float32Array([
        -1.08, 1.40, -0.56,
        -1.08, 1.40, 0.56,
        -1.64, 0.98, 0.70,
        -1.64, 0.98, -0.70,
      ]),
      3
    )
  );
  rwGeo.setIndex([0, 2, 1, 0, 3, 2]);
  rwGeo.computeVertexNormals();
  bodyGroup.add(new THREE.Mesh(rwGeo, tintedGlassMat));

  // Front wipers & interior rearview mirror
  [-0.22, 0.24].forEach((wz) => {
    const wiper = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.02, 0.52), matteBlackMat);
    wiper.position.set(1.07, 0.96, wz);
    wiper.rotation.y = 0.08;
    bodyGroup.add(wiper);
  });
  const innerMirror = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.055, 0.16), matteBlackMat);
  innerMirror.position.set(0.54, 1.32, 0);
  bodyGroup.add(innerMirror);

  // =========================================================================
  // 3. VISIBLE SEDAN INTERIOR CABIN (Dashboard, Steering Wheel, Seats)
  // =========================================================================
  const dashboard = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.2, 1.32), interiorDarkMat);
  dashboard.position.set(0.66, 0.90, 0);
  bodyGroup.add(dashboard);

  const steeringWheel = new THREE.Mesh(new THREE.TorusGeometry(0.135, 0.02, 8, 18), interiorDarkMat);
  steeringWheel.position.set(0.45, 1.02, -0.32);
  steeringWheel.rotation.y = Math.PI / 2;
  steeringWheel.rotation.x = 0.25;
  bodyGroup.add(steeringWheel);

  [-0.31, 0.31].forEach((sz) => {
    const seatBack = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.44, 0.36), interiorSeatMat);
    seatBack.position.set(-0.08, 0.98, sz);
    seatBack.rotation.z = 0.22;
    const headrest = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.16, 0.19), interiorSeatMat);
    headrest.position.set(-0.14, 1.26, sz);
    bodyGroup.add(seatBack, headrest);
  });

  const rearSeat = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.38, 1.12), interiorSeatMat);
  rearSeat.position.set(-0.92, 0.98, 0);
  rearSeat.rotation.z = 0.18;
  bodyGroup.add(rearSeat);

  // =========================================================================
  // 4. SIGNATURE TOYOTA VIOS "KEEN LOOK" FRONT FASCIA (Photos 1, 2, 3!)
  // =========================================================================
  // A. Narrow Upper Chrome Wing Grille + Center Oval Toyota Logo
  const upperGrilleTex = createViosUpperGrilleTexture(maxAniso);
  const upperGrille = new THREE.Mesh(
    new THREE.PlaneGeometry(0.92, 0.175),
    new THREE.MeshPhysicalMaterial({
      map: upperGrilleTex,
      roughness: 0.18,
      metalness: 0.55,
      clearcoat: 0.9,
    })
  );
  upperGrille.rotation.y = Math.PI / 2;
  upperGrille.position.set(2.248, 0.695, 0);
  bodyGroup.add(upperGrille);

  // B. Iconic Large Black Trapezoidal Lower Mouth Grille!
  const mouthShape = new THREE.Shape();
  mouthShape.moveTo(-0.36, 0.16); // Top narrower edge
  mouthShape.lineTo(0.36, 0.16);
  mouthShape.lineTo(0.56, -0.17); // Wide flaring lower edge (classic Vios mouth!)
  mouthShape.lineTo(-0.56, -0.17);
  mouthShape.closePath();

  const mouthGeo = new THREE.ShapeGeometry(mouthShape);
  const mPos = mouthGeo.attributes.position as THREE.BufferAttribute;
  const mUv = mouthGeo.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < mPos.count; i++) {
    mUv.setXY(i, (mPos.getX(i) + 0.56) / 1.12, (mPos.getY(i) + 0.17) / 0.33);
  }
  const mouthTex = createViosLowerMouthTexture(maxAniso);
  const mouthMesh = new THREE.Mesh(
    mouthGeo,
    new THREE.MeshStandardMaterial({
      map: mouthTex,
      roughness: 0.58,
      metalness: 0.15,
    })
  );
  mouthMesh.rotation.y = Math.PI / 2;
  mouthMesh.position.set(2.248, 0.39, 0);
  bodyGroup.add(mouthMesh);

  // Crisp Silver Lower Chin Lip right underneath the black trapezoid mouth (Photo 2 & 3!)
  const chinLip = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.042, 0.96), silverPaintMat);
  chinLip.position.set(2.23, 0.23, 0);
  bodyGroup.add(chinLip);

  // C. Crisp "VIOS" Front License Plate mounted inside the black mouth (Photo 1!)
  const plateTex = createViosPlateTexture(maxAniso);
  const plateMat = new THREE.MeshStandardMaterial({ map: plateTex, roughness: 0.3, metalness: 0.12 });
  const frontPlate = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.145, 0.36), plateMat);
  frontPlate.position.set(2.265, 0.44, 0);
  bodyGroup.add(frontPlate);

  // D. Wide Swept-Back Multi-Reflector Chrome Headlights with Amber Inner Bulbs (Photo 1 & 3!)
  const hlTexLeft = createViosHeadlightTexture(maxAniso, false);
  const hlTexRight = createViosHeadlightTexture(maxAniso, true);

  [-1, 1].forEach((side) => {
    const hlTex = side > 0 ? hlTexLeft : hlTexRight;
    const hlMat = new THREE.MeshStandardMaterial({
      map: hlTex,
      emissive: 0xfff8e7,
      emissiveMap: hlTex,
      emissiveIntensity: 0.85,
      roughness: 0.12,
      metalness: 0.35,
    });
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.145, 0.40), hlMat);
    hl.position.set(2.13, 0.70, side * 0.59);
    hl.rotation.y = side * -0.38;
    hl.rotation.z = 0.06;
    bodyGroup.add(hl);

    // Triangular Recessed Black Fog Lamp Bezel + Round Chrome Fog Light (Photo 1 & 3!)
    const fogBezel = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.11, 0.16), matteBlackMat);
    fogBezel.position.set(2.14, 0.34, side * 0.65);
    fogBezel.rotation.y = side * -0.36;
    const fogLens = new THREE.Mesh(
      new THREE.CylinderGeometry(0.038, 0.038, 0.04, 14).rotateZ(Math.PI / 2),
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: 0xfef3c7,
        emissiveIntensity: 1.4,
        roughness: 0.1,
      })
    );
    fogLens.position.set(2.18, 0.34, side * 0.66);
    bodyGroup.add(fogBezel, fogLens);
  });

  // =========================================================================
  // 5. BODY-COLOR SILVER SIDE MIRRORS & SILVER DOOR HANDLES (Photo 1 & 2!)
  // =========================================================================
  [-1, 1].forEach((side) => {
    // Silver sculpted side mirror mounted at front window triangle
    const mGrp = new THREE.Group();
    mGrp.position.set(0.76, 0.96, side * 0.79);

    const mountTri = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.08, 0.05), matteBlackMat);
    const housing = new THREE.Mesh(new THREE.SphereGeometry(0.095, 14, 12), silverPaintMat);
    housing.scale.set(1.0, 0.7, 1.3);
    housing.position.set(-0.02, 0.05, side * 0.11);

    const turnLed = new THREE.Mesh(
      new THREE.BoxGeometry(0.025, 0.016, 0.12),
      new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xe2e8f0, emissiveIntensity: 0.9 })
    );
    turnLed.position.set(0.07, 0.05, side * 0.12);
    mGrp.add(mountTri, housing, turnLed);
    bodyGroup.add(mGrp);

    // Body-colored Silver Front & Rear Door Handles
    [0.02, -0.76].forEach((hx) => {
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.038, 0.04), silverPaintMat);
      handle.position.set(hx, 0.85, side * 0.845);
      bodyGroup.add(handle);
    });
  });

  // =========================================================================
  // 6. REAR TOYOTA VIOS FASCIA (Wrap-Around Red/Clear Taillights, Chrome Bar)
  // =========================================================================
  const tailRedMat = new THREE.MeshStandardMaterial({
    color: 0xe11d2e,
    emissive: 0xdc2626,
    emissiveIntensity: 1.85,
    roughness: 0.15,
  });
  const tailClearMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    emissive: 0xe2e8f0,
    emissiveIntensity: 0.45,
    roughness: 0.15,
  });

  [-1, 1].forEach((side) => {
    // Wrap-around red upper/outer taillight housing
    const tlOuter = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.15, 0.34), tailRedMat);
    tlOuter.position.set(-2.06, 0.86, side * 0.61);
    tlOuter.rotation.y = side * 0.24;
    // Clear reverse/indicator inner stripe
    const tlClear = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.055, 0.22), tailClearMat);
    tlClear.position.set(-2.17, 0.83, side * 0.49);
    bodyGroup.add(tlOuter, tlClear);
  });

  // Horizontal chrome trunk garnish bar connecting the two taillights
  const trunkChrome = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.042, 0.94), chromeMat);
  trunkChrome.position.set(-2.18, 0.86, 0);
  bodyGroup.add(trunkChrome);

  // Rear VIOS plate
  const rearPlate = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.135, 0.34), plateMat);
  rearPlate.position.set(-2.19, 0.64, 0);
  bodyGroup.add(rearPlate);

  // Rear subtle lower black valance + single chrome tailpipe on right
  const rearValance = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.09, 1.32), matteBlackMat);
  rearValance.position.set(-2.14, 0.31, 0);
  const exhaustPipe = new THREE.Mesh(
    new THREE.CylinderGeometry(0.036, 0.036, 0.14, 10).rotateZ(Math.PI / 2),
    chromeMat
  );
  exhaustPipe.position.set(-2.16, 0.28, 0.46);
  bodyGroup.add(rearValance, exhaustPipe);

  // =========================================================================
  // 7. FOUR 8-SPOKE BRIGHT MACHINED-SILVER TOYOTA VIOS ALLOY WHEELS
  // =========================================================================
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x15181e,
    roughness: 0.86,
    metalness: 0.05,
  });
  const alloySilverMat = new THREE.MeshPhysicalMaterial({
    color: 0xdbe2ea,
    metalness: 0.88,
    roughness: 0.18,
    clearcoat: 0.85,
    envMapIntensity: 1.5,
  });
  const rotorMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    metalness: 0.85,
    roughness: 0.35,
  });

  const tireWidth = 0.215;
  const treadGeo = new THREE.CylinderGeometry(wheelRadius, wheelRadius, tireWidth * 0.78, 28);
  treadGeo.rotateX(Math.PI / 2);
  const sidewallGeo = new THREE.TorusGeometry(wheelRadius - 0.056, 0.056, 10, 28);
  const barrelGeo = new THREE.CylinderGeometry(wheelRadius * 0.67, wheelRadius * 0.67, tireWidth * 0.82, 22);
  barrelGeo.rotateX(Math.PI / 2);
  const rimLipGeo = new THREE.TorusGeometry(wheelRadius * 0.66, 0.015, 8, 26);
  const rotorGeo = new THREE.CylinderGeometry(wheelRadius * 0.5, wheelRadius * 0.5, 0.03, 18);
  rotorGeo.rotateX(Math.PI / 2);
  const spokeGeo = new THREE.BoxGeometry(wheelRadius * 0.62, 0.032, 0.028);
  const centerCapGeo = new THREE.CylinderGeometry(0.058, 0.058, 0.05, 14).rotateX(Math.PI / 2);

  const wheels: THREE.Group[] = [];
  const wheelCoords: [number, number][] = [
    [wheelFrontX, 0.785],
    [wheelFrontX, -0.785],
    [wheelRearX, 0.785],
    [wheelRearX, -0.785],
  ];

  wheelCoords.forEach(([wx, wz]) => {
    const side = wz > 0 ? 1 : -1;
    const wGrp = new THREE.Group();
    wGrp.position.set(wx, wheelRadius, wz);

    const tread = new THREE.Mesh(treadGeo, tireMat);
    tread.castShadow = true;
    const swOut = new THREE.Mesh(sidewallGeo, tireMat);
    swOut.position.z = side * (tireWidth * 0.32);
    const swIn = new THREE.Mesh(sidewallGeo, tireMat);
    swIn.position.z = -side * (tireWidth * 0.32);
    wGrp.add(tread, swOut, swIn);

    const barrel = new THREE.Mesh(barrelGeo, glossBlackMat);
    const rotor = new THREE.Mesh(rotorGeo, rotorMat);
    rotor.position.z = side * 0.015;
    wGrp.add(barrel, rotor);

    const lip = new THREE.Mesh(rimLipGeo, alloySilverMat);
    lip.position.z = side * (tireWidth * 0.44);
    wGrp.add(lip);

    // Crisp 8-spoke bright silver Vios alloy wheel pattern (Photo 1!)
    for (let s = 0; s < 8; s++) {
      const angle = (s * Math.PI * 2) / 8;
      const spoke = new THREE.Mesh(spokeGeo, alloySilverMat);
      const rMid = wheelRadius * 0.34;
      spoke.position.set(
        Math.cos(angle) * rMid,
        Math.sin(angle) * rMid,
        side * (tireWidth * 0.43)
      );
      spoke.rotation.z = angle;
      wGrp.add(spoke);
    }

    const cap = new THREE.Mesh(centerCapGeo, alloySilverMat);
    cap.position.z = side * (tireWidth * 0.435);
    wGrp.add(cap);

    group.add(wGrp);
    wheels.push(wGrp);
  });

  return {
    group,
    bodyGroup,
    wheels,
    wheelRadius,
  };
}
