import * as THREE from 'three';

export interface ParagliderRig {
  group: THREE.Group;
  wingAndPilot: THREE.Group;
  pilotAnchorY: number;
  wingCenterY: number;
  leftWingtipLocal: THREE.Vector3;
  rightWingtipLocal: THREE.Vector3;
}

function createCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

/**
 * High-Resolution 2048x1024 Procedural Paraglider Ripstop Nylon Canopy Texture
 * Inspired directly by the reference photos:
 * - Vivid fiery crimson-red & sunset orange-red main panels
 * - Swept crisp white & royal blue aerodynamic chevron leading-edge band
 * - 32 individual cell rib seam shadows, micro ripstop nylon grid weave,
 *   dark recessed leading-edge air-intake mouths, and crisp wingtip graphics
 */
function createDetailedCanopyTextures(maxAniso: number): {
  map: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const W = 2048;
  const H = 1024;
  const [canvas, ctx] = createCanvas(W, H);
  const [emCanvas, emCtx] = createCanvas(W, H);
  const [bumpCanvas, bumpCtx] = createCanvas(W, H);

  // 1. Vibrant crimson-red to fiery coral-red main sail gradient (Photos 1 & 2)
  const mainGrad = ctx.createLinearGradient(0, 0, 0, H);
  mainGrad.addColorStop(0, '#e11d38');
  mainGrad.addColorStop(0.55, '#dc2626');
  mainGrad.addColorStop(1, '#c81e3a');
  ctx.fillStyle = mainGrad;
  ctx.fillRect(0, 0, W, H);

  // Warm backlit translucency map (thicker rib seams stay darker, inflated cell centers glow!)
  emCtx.fillStyle = '#a8192c';
  emCtx.fillRect(0, 0, W, H);

  // 2. Swept Aerodynamic Leading-Edge Multi-Color Chevron Bands (White + Royal Blue + Fiery Orange accents)
  // U (x) = span 0..W, V (y) = chord 0 (leading edge) .. H (trailing edge)
  const drawSweptBand = (
    targetCtx: CanvasRenderingContext2D,
    color: string,
    yCenterStart: number,
    yTipStart: number,
    thickness: number
  ) => {
    targetCtx.fillStyle = color;
    targetCtx.beginPath();
    targetCtx.moveTo(0, yTipStart);
    targetCtx.quadraticCurveTo(W * 0.25, yCenterStart * 0.72, W * 0.5, yCenterStart);
    targetCtx.quadraticCurveTo(W * 0.75, yCenterStart * 0.72, W, yTipStart);
    targetCtx.lineTo(W, yTipStart + thickness * 0.65);
    targetCtx.quadraticCurveTo(W * 0.75, yCenterStart * 0.72 + thickness, W * 0.5, yCenterStart + thickness * 1.15);
    targetCtx.quadraticCurveTo(W * 0.25, yCenterStart * 0.72 + thickness, 0, yTipStart + thickness * 0.65);
    targetCtx.closePath();
    targetCtx.fill();
  };

  // Bright warm orange leading nose highlight (Photo 1 fiery glow)
  drawSweptBand(ctx, '#f97316', 18, 45, 92);
  drawSweptBand(emCtx, '#fb923c', 18, 45, 92);

  // Crisp pure white aerodynamic leading chevron (Photo 2 iconic look)
  drawSweptBand(ctx, '#f8fafc', 110, 128, 128);
  drawSweptBand(emCtx, '#e2e8f0', 110, 128, 128);

  // Sharp electric royal-blue accent chevron bordering the white stripe (Photo 2!)
  drawSweptBand(ctx, '#1d4ed8', 238, 212, 82);
  drawSweptBand(emCtx, '#2563eb', 238, 212, 82);

  // Thin crisp white speed pinstripe aft of blue chevron
  drawSweptBand(ctx, 'rgba(255,255,255,0.85)', 325, 272, 16);

  // Sleek dark navy-charcoal trailing edge trim
  ctx.fillStyle = '#1e1b2e';
  ctx.fillRect(0, H - 36, W, 36);
  emCtx.fillStyle = '#090910';
  emCtx.fillRect(0, H - 36, W, 36);

  // 3. Subtle Wingtip Brand/Sport Graphics (clean stylized "AERO" / wingtip stripe like Photo 2!)
  const drawTipGraphic = (xPos: number, mirror: boolean) => {
    ctx.save();
    ctx.translate(xPos, H * 0.68);
    if (mirror) ctx.scale(-1, 1);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.fillRect(-58, -14, 18, 28);
    ctx.font = 'italic 800 44px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('GLIDE', -32, 2);
    ctx.restore();
  };
  drawTipGraphic(W * 0.085, false);
  drawTipGraphic(W * 0.915, true);

  // 4. 32 Individual Pressurized Air Cell Rib Seams, Internal Rib Shadows & Leading Intake Vents!
  const cellCount = 32;
  const cellW = W / cellCount;

  bumpCtx.fillStyle = '#808080';
  bumpCtx.fillRect(0, 0, W, H);

  for (let i = 0; i < cellCount; i++) {
    const x0 = i * cellW;
    const xMid = x0 + cellW * 0.5;

    // Soft pillow shading across each inflated cell (darker at stitched ribs, brighter in middle!)
    const cellShade = ctx.createLinearGradient(x0, 0, x0 + cellW, 0);
    cellShade.addColorStop(0, 'rgba(15, 23, 42, 0.34)');
    cellShade.addColorStop(0.14, 'rgba(15, 23, 42, 0.05)');
    cellShade.addColorStop(0.5, 'rgba(255, 255, 255, 0.11)');
    cellShade.addColorStop(0.86, 'rgba(15, 23, 42, 0.05)');
    cellShade.addColorStop(1, 'rgba(15, 23, 42, 0.34)');
    ctx.fillStyle = cellShade;
    ctx.fillRect(x0, 0, cellW, H);

    // Bump map pillow curve per cell for realistic fabric lighting
    const bumpGrad = bumpCtx.createLinearGradient(x0, 0, x0 + cellW, 0);
    bumpGrad.addColorStop(0, '#2a2a2a');
    bumpGrad.addColorStop(0.22, '#b8b8b8');
    bumpGrad.addColorStop(0.5, '#f2f2f2');
    bumpGrad.addColorStop(0.78, '#b8b8b8');
    bumpGrad.addColorStop(1, '#2a2a2a');
    bumpCtx.fillStyle = bumpGrad;
    bumpCtx.fillRect(x0, 0, cellW, H);

    // Dark internal stitched rib shadow on emissive translucency map (exact backlit Photo 1 & 2 effect!)
    emCtx.fillStyle = 'rgba(0, 0, 0, 0.72)';
    emCtx.fillRect(x0 - 3, 0, 6, H);

    // Crisp leading-edge recessed air-intake mouth vents (visible on cells 3..28!)
    if (i >= 2 && i <= cellCount - 3) {
      const mouthW = cellW * 0.68;
      const mouthH = 44;
      const mouthGrad = ctx.createLinearGradient(0, 12, 0, 12 + mouthH);
      mouthGrad.addColorStop(0, '#0c080c');
      mouthGrad.addColorStop(0.7, '#29121a');
      mouthGrad.addColorStop(1, 'rgba(20, 10, 14, 0)');
      ctx.fillStyle = mouthGrad;
      ctx.beginPath();
      ctx.roundRect(xMid - mouthW / 2, 8, mouthW, mouthH, 10);
      ctx.fill();

      emCtx.fillStyle = '#050408';
      emCtx.beginPath();
      emCtx.roundRect(xMid - mouthW / 2, 8, mouthW, mouthH, 10);
      emCtx.fill();
    }
  }

  // Subtle horizontal stitched load-tape cross seams
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.16)';
  ctx.lineWidth = 3;
  [0.24, 0.56, 0.82].forEach((frac) => {
    ctx.beginPath();
    ctx.moveTo(0, H * frac);
    ctx.lineTo(W, H * frac);
    ctx.stroke();
  });

  const finalize = (c: HTMLCanvasElement, isColor: boolean) => {
    const t = new THREE.CanvasTexture(c);
    if (isColor) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = Math.min(maxAniso, 16);
    t.needsUpdate = true;
    return t;
  };

  return {
    map: finalize(canvas, true),
    emissiveMap: finalize(emCanvas, true),
    bumpMap: finalize(bumpCanvas, false),
  };
}

/**
 * Evaluate exact 3D point on the deeply-arched high-aspect-ratio Ram-Air Paraglider Canopy
 */
function sampleCanopyPoint(
  u: number, // 0..1 across span
  v: number, // 0 = leading edge, 1 = trailing edge
  isUpper: boolean,
  wingTopY: number
): THREE.Vector3 {
  const s = (u - 0.5) * 2; // -1..1
  const absS = Math.abs(s);

  // Elliptical chord planform tapering smoothly into rounded stabilo wingtips
  const taper = Math.pow(Math.max(0.16, 1 - Math.pow(absS, 2.45) * 0.78), 0.52);
  const chord = 2.55 * taper;

  // Deep graceful horseshoe arch (matching real paragliders in Photos 1 & 2: ±60°)
  const archR = 4.7;
  const maxArchAngle = 1.06;
  const archAngle = s * maxArchAngle;

  const zArch = Math.sin(archAngle) * archR;
  const yArch = wingTopY + (Math.cos(archAngle) - 1) * archR * 0.76;

  // Swept-back crescent leading edge & curved trailing edge
  const sweepX = -Math.pow(absS, 2.15) * 0.92;
  const xLocal = (0.42 - v) * chord + sweepX;

  // True cambered ram-air airfoil profile (thick rounded leading nose, razor trailing edge)
  const camber = Math.sin(v * Math.PI) * 0.24 * taper;
  const upperThick = Math.sin(Math.pow(v, 0.62) * Math.PI) * 0.31 * taper;
  const lowerThick = -Math.sin(Math.pow(v, 0.68) * Math.PI) * 0.085 * taper;

  // 32 individual pressurized scalloped air-cell bulges!
  const cellWave = Math.pow(Math.abs(Math.sin(u * Math.PI * 32)), 0.55);
  const cellPuff = (isUpper ? 0.068 : -0.028) * cellWave * taper * Math.sin(v * Math.PI);

  // Apply airfoil thickness perpendicular to the local arch normal so wingtips stay thick & crisp!
  const normalOffset = camber + (isUpper ? upperThick : lowerThick) + cellPuff;
  const nx = 0;
  const ny = Math.cos(archAngle);
  const nz = Math.sin(archAngle);

  return new THREE.Vector3(
    xLocal + nx * normalOffset,
    yArch + ny * normalOffset,
    zArch + nz * normalOffset
  );
}

/**
 * Build a watertight, high-resolution 3D Inflated Ram-Air Paraglider Wing BufferGeometry
 */
function createDetailedWingGeometry(wingTopY: number): THREE.BufferGeometry {
  const spanSegs = 128; // 4 segments per cell across 32 cells for razor-sharp scallops
  const chordSegs = 16;

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const rowLen = chordSegs + 1;
  const upperVertCount = (spanSegs + 1) * rowLen;

  // Upper skin (isUpper = true)
  for (let i = 0; i <= spanSegs; i++) {
    const u = i / spanSegs;
    for (let j = 0; j <= chordSegs; j++) {
      const v = j / chordSegs;
      const p = sampleCanopyPoint(u, v, true, wingTopY);
      positions.push(p.x, p.y, p.z);
      uvs.push(u, v);
    }
  }

  // Lower skin (isUpper = false)
  for (let i = 0; i <= spanSegs; i++) {
    const u = i / spanSegs;
    for (let j = 0; j <= chordSegs; j++) {
      const v = j / chordSegs;
      const p = sampleCanopyPoint(u, v, false, wingTopY);
      positions.push(p.x, p.y, p.z);
      uvs.push(u, v);
    }
  }

  // Upper surface triangles (outward normal pointing up/out)
  for (let i = 0; i < spanSegs; i++) {
    for (let j = 0; j < chordSegs; j++) {
      const a = i * rowLen + j;
      const b = a + 1;
      const c = a + rowLen;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  // Lower surface triangles (outward normal pointing down/in toward pilot)
  for (let i = 0; i < spanSegs; i++) {
    for (let j = 0; j < chordSegs; j++) {
      const a = upperVertCount + i * rowLen + j;
      const b = a + 1;
      const c = a + rowLen;
      const d = c + 1;
      indices.push(a, b, c, b, d, c);
    }
  }

  // Close left & right wingtip end-caps cleanly
  for (const tipIdx of [0, spanSegs]) {
    const isLeft = tipIdx === 0;
    for (let j = 0; j < chordSegs; j++) {
      const uA = tipIdx * rowLen + j;
      const uB = uA + 1;
      const lA = upperVertCount + uA;
      const lB = lA + 1;
      if (isLeft) indices.push(uA, uB, lA, lA, uB, lB);
      else indices.push(uA, lA, uB, lA, lB, uB);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Build High-Detail 3D Paraglider Model (Deeply-Arched 32-Cell Wing + 2-Tier Cascade Rigging Lines + Articulated Pilot & Harness)
 */
export function createDetailedParagliderModel(maxAniso: number): ParagliderRig {
  const group = new THREE.Group();
  const wingAndPilot = new THREE.Group();
  group.add(wingAndPilot);

  // Authentic tall line length ratio (canopy center sits 5.85m above pilot harness seat — exact Photo 1 & 2 look!)
  const wingTopY = 5.85;

  // =========================================================================
  // 1. 32-CELL INFLATED RAM-AIR CANOPY WITH BACKLIT SUNLIT TRANSLUCENCY
  // =========================================================================
  const wingGeo = createDetailedWingGeometry(wingTopY);
  const { map, emissiveMap, bumpMap } = createDetailedCanopyTextures(maxAniso);

  const wingMat = new THREE.MeshPhysicalMaterial({
    map,
    bumpMap,
    bumpScale: 0.032,
    emissive: new THREE.Color(0xff9b71),
    emissiveMap,
    emissiveIntensity: 0.38, // Authentic warm sunlit ripstop fabric translucency!
    roughness: 0.48,
    metalness: 0.0,
    sheen: 0.55,
    sheenRoughness: 0.45,
    sheenColor: new THREE.Color(0xfff1f2),
    side: THREE.DoubleSide,
  });

  const canopyMesh = new THREE.Mesh(wingGeo, wingMat);
  canopyMesh.castShadow = true;
  canopyMesh.receiveShadow = true;
  wingAndPilot.add(canopyMesh);

  // =========================================================================
  // 2. REALISTIC 2-TIER CASCADE SUSPENSION LINES + RED/ORANGE BRAKE LINES
  // =========================================================================
  const mainLinePos: number[] = [];
  const brakeLinePos: number[] = [];

  const leftRiserTop = new THREE.Vector3(0.02, 1.32, -0.34);
  const rightRiserTop = new THREE.Vector3(0.02, 1.32, 0.34);
  const leftBrakeHand = new THREE.Vector3(0.08, 0.96, -0.44);
  const rightBrakeHand = new THREE.Vector3(0.08, 0.96, 0.44);

  // 8 spanwise cascade groups per wing half (A-row front, B-row mid, C-row aft)
  const halfStations = [0.06, 0.14, 0.22, 0.30, 0.38, 0.45];
  const chordRows = [0.16, 0.44, 0.72]; // A, B, C attachment rows on lower surface

  const pushSeg = (arr: number[], a: THREE.Vector3, b: THREE.Vector3) => {
    arr.push(a.x, a.y, a.z, b.x, b.y, b.z);
  };

  for (const isRight of [false, true]) {
    const riser = isRight ? rightRiserTop : leftRiserTop;
    const brakeHand = isRight ? rightBrakeHand : leftBrakeHand;

    // Pair adjacent spanwise stations into crisp Y-cascade collector knots (just like real Dyneema rigging!)
    for (let g = 0; g < halfStations.length; g += 2) {
      const u1 = isRight ? 1 - halfStations[g] : halfStations[g];
      const u2 = isRight ? 1 - halfStations[g + 1] : halfStations[g + 1];

      for (const vRow of chordRows) {
        const p1 = sampleCanopyPoint(u1, vRow, false, wingTopY);
        const p2 = sampleCanopyPoint(u2, vRow, false, wingTopY);

        // Cascade Y-split junction sits ~56% down from canopy toward riser
        const midTop = new THREE.Vector3().addVectors(p1, p2).multiplyScalar(0.5);
        const knot = new THREE.Vector3().lerpVectors(midTop, riser, 0.44);

        pushSeg(mainLinePos, p1, knot);
        pushSeg(mainLinePos, p2, knot);
        pushSeg(mainLinePos, knot, riser);
      }
    }

    // Trailing-edge brake cascade fan converging to pilot's raised brake toggle handle!
    const brakeUs = [0.05, 0.16, 0.28, 0.40].map((u) => (isRight ? 1 - u : u));
    const brakePulley = new THREE.Vector3(riser.x - 0.12, riser.y - 0.04, riser.z * 1.15);
    const brakeCollector = new THREE.Vector3().lerpVectors(
      sampleCanopyPoint(brakeUs[1], 0.96, false, wingTopY),
      brakePulley,
      0.52
    );
    for (const bu of brakeUs) {
      const tePt = sampleCanopyPoint(bu, 0.96, false, wingTopY);
      pushSeg(brakeLinePos, tePt, brakeCollector);
    }
    pushSeg(brakeLinePos, brakeCollector, brakePulley);
    pushSeg(brakeLinePos, brakePulley, brakeHand);
  }

  const mainLinesGeo = new THREE.BufferGeometry();
  mainLinesGeo.setAttribute('position', new THREE.Float32BufferAttribute(mainLinePos, 3));
  const mainLinesMat = new THREE.LineBasicMaterial({
    color: 0xe2e8f0,
    transparent: true,
    opacity: 0.72,
  });
  wingAndPilot.add(new THREE.LineSegments(mainLinesGeo, mainLinesMat));

  const brakeLinesGeo = new THREE.BufferGeometry();
  brakeLinesGeo.setAttribute('position', new THREE.Float32BufferAttribute(brakeLinePos, 3));
  const brakeLinesMat = new THREE.LineBasicMaterial({
    color: 0xf97316,
    transparent: true,
    opacity: 0.88,
  });
  wingAndPilot.add(new THREE.LineSegments(brakeLinesGeo, brakeLinesMat));

  // =========================================================================
  // 3. WEBBING RISERS, CARABINERS & ARTICULATED PILOT IN SEATED HARNESS
  // =========================================================================
  const pilotGroup = new THREE.Group();
  wingAndPilot.add(pilotGroup);

  const harnessMat = new THREE.MeshStandardMaterial({ color: 0x161b24, roughness: 0.78, metalness: 0.08 });
  const harnessAccentMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.55 });
  const jacketMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.62, metalness: 0.05 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.82 });
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x27272a, roughness: 0.88 });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0xdbe4ee, metalness: 0.9, roughness: 0.2 });
  const helmetMat = new THREE.MeshPhysicalMaterial({
    color: 0xf8fafc,
    roughness: 0.16,
    metalness: 0.12,
    clearcoat: 1.0,
  });
  const visorMat = new THREE.MeshPhysicalMaterial({
    color: 0x020617,
    roughness: 0.05,
    metalness: 0.35,
    clearcoat: 1.0,
  });
  const handleMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.45 });

  // Twin black webbing risers + metallic carabiners connecting seat harness up to line maillons
  [-1, 1].forEach((side) => {
    const riserStrap = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.72, 0.024), harnessMat);
    riserStrap.position.set(0.02, 0.96, side * 0.31);
    riserStrap.rotation.x = side * 0.08;
    const carabiner = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.014, 8, 16), metalMat);
    carabiner.position.set(0.02, 0.60, side * 0.28);
    carabiner.rotation.y = Math.PI / 2;
    const maillon = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.04, 0.035), metalMat);
    maillon.position.set(0.02, 1.32, side * 0.34);
    pilotGroup.add(riserStrap, carabiner, maillon);
  });

  // Sculpted Paragliding Harness Back-Protector Pod & Seatboard (exact silhouette from Photos 1 & 2!)
  const backPod = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 0.56, 10, 16), harnessMat);
  backPod.position.set(-0.28, 0.16, 0);
  backPod.rotation.z = -0.34;
  backPod.castShadow = true;
  pilotGroup.add(backPod);

  const seatBase = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.18, 0.48), harnessMat);
  seatBase.position.set(0.02, -0.14, 0);
  seatBase.rotation.z = 0.14;
  pilotGroup.add(seatBase);

  // Orange harness trim stripe & reserve handle
  const harnessStripe = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.42, 0.52), harnessAccentMat);
  harnessStripe.position.set(-0.36, 0.12, 0);
  harnessStripe.rotation.z = -0.34;
  pilotGroup.add(harnessStripe);

  // Pilot Torso (sporty blue flight jacket)
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.20, 0.46, 8, 14), jacketMat);
  torso.position.set(-0.02, 0.25, 0);
  torso.rotation.z = -0.22;
  torso.castShadow = true;
  pilotGroup.add(torso);

  // Aerodynamic Helmet + Dark Reflective Visor
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.20, 18, 16), helmetMat);
  helmet.position.set(0.08, 0.68, 0);
  helmet.scale.set(1.08, 1.0, 0.96);
  pilotGroup.add(helmet);

  const visor = new THREE.Mesh(
    new THREE.SphereGeometry(0.192, 16, 12, -Math.PI * 0.36, Math.PI * 0.72, Math.PI * 0.26, Math.PI * 0.42),
    visorMat
  );
  visor.position.set(0.115, 0.68, 0);
  pilotGroup.add(visor);

  // Legs dangling naturally forward in seated flying pose + hiking boots (exact Photo 1 & 2!)
  [-0.13, 0.13].forEach((lz) => {
    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.40, 6, 10), pantsMat);
    thigh.position.set(0.28, -0.08, lz);
    thigh.rotation.z = Math.PI * 0.44;
    const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.38, 6, 10), pantsMat);
    shin.position.set(0.55, -0.26, lz);
    shin.rotation.z = -0.38;
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.12, 0.12), bootMat);
    boot.position.set(0.66, -0.45, lz);
    boot.rotation.z = -0.25;
    pilotGroup.add(thigh, shin, boot);
  });

  // Raised Pilot Arms gripping the Red Brake Control Toggle Handles! (Photo 1 & 2!)
  [-1, 1].forEach((side) => {
    const upperArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.28, 6, 10), jacketMat);
    upperArm.position.set(0.04, 0.56, side * 0.28);
    upperArm.rotation.x = side * -0.58;
    upperArm.rotation.z = -0.18;

    const forearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.056, 0.28, 6, 10), jacketMat);
    forearm.position.set(0.07, 0.80, side * 0.40);
    forearm.rotation.x = side * -0.22;
    forearm.rotation.z = -0.08;

    const glove = new THREE.Mesh(new THREE.SphereGeometry(0.062, 10, 10), harnessMat);
    glove.position.set(0.08, 0.94, side * 0.43);

    const toggleHandle = new THREE.Mesh(new THREE.TorusGeometry(0.048, 0.014, 6, 12), handleMat);
    toggleHandle.position.set(0.08, 0.96, side * 0.44);
    pilotGroup.add(upperArm, forearm, glove, toggleHandle);
  });

  const leftWingtipLocal = sampleCanopyPoint(0.01, 0.92, false, wingTopY);
  const rightWingtipLocal = sampleCanopyPoint(0.99, 0.92, false, wingTopY);

  return {
    group,
    wingAndPilot,
    pilotAnchorY: -0.42,
    wingCenterY: wingTopY,
    leftWingtipLocal,
    rightWingtipLocal,
  };
}
