import * as THREE from 'three';

export interface HondaCrvRig {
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
 * High-resolution procedural Honda CR-V RS Front Grille Texture:
 * Bold gloss-black sculpted hexagonal/chevron mesh + central chrome Honda H emblem + red RS badge
 */
function createCrvGrilleTexture(maxAniso: number): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(1024, 512);

  // Deep piano-black recess backdrop
  ctx.fillStyle = '#07090d';
  ctx.fillRect(0, 0, 1024, 512);

  // Sculpted 3D-look bold gloss-black CR-V RS wave/hexagonal mesh slats
  const rows = 5;
  const cols = 7;
  const cellW = 1024 / cols;
  const cellH = 512 / rows;

  for (let r = -1; r <= rows; r++) {
    for (let c = -1; c <= cols; c++) {
      const cx = (c + (r % 2 === 0 ? 0.5 : 0)) * cellW;
      const cy = r * cellH + cellH * 0.5;

      // Outer beveled gloss-black hexagonal bar
      ctx.beginPath();
      ctx.moveTo(cx - cellW * 0.44, cy);
      ctx.lineTo(cx - cellW * 0.22, cy - cellH * 0.42);
      ctx.lineTo(cx + cellW * 0.22, cy - cellH * 0.42);
      ctx.lineTo(cx + cellW * 0.44, cy);
      ctx.lineTo(cx + cellW * 0.22, cy + cellH * 0.42);
      ctx.lineTo(cx - cellW * 0.22, cy + cellH * 0.42);
      ctx.closePath();

      const grad = ctx.createLinearGradient(cx, cy - cellH * 0.42, cx, cy + cellH * 0.42);
      grad.addColorStop(0, '#3a4250');
      grad.addColorStop(0.28, '#171b22');
      grad.addColorStop(0.75, '#0b0e14');
      grad.addColorStop(1, '#262d38');

      ctx.strokeStyle = grad;
      ctx.lineWidth = 15;
      ctx.lineJoin = 'round';
      ctx.stroke();

      // Subtle glossy top highlight ridge on each slat
      ctx.beginPath();
      ctx.moveTo(cx - cellW * 0.2, cy - cellH * 0.37);
      ctx.lineTo(cx + cellW * 0.2, cy - cellH * 0.37);
      ctx.strokeStyle = 'rgba(210, 224, 242, 0.32)';
      ctx.lineWidth = 3;
      ctx.stroke();
    }
  }

  // Central glossy black sensor backing plate behind Honda H emblem
  const emX = 512;
  const emY = 205;
  ctx.save();
  ctx.fillStyle = '#090c12';
  ctx.beginPath();
  ctx.roundRect(emX - 88, emY - 76, 176, 152, 28);
  ctx.fill();
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 5;
  ctx.stroke();

  // Metallic Chrome Honda "H" Emblem (crisp outer bevel + sculpted H arms)
  const chromeGrad = ctx.createLinearGradient(emX - 70, emY - 68, emX + 70, emY + 68);
  chromeGrad.addColorStop(0, '#ffffff');
  chromeGrad.addColorStop(0.3, '#cbd5e1');
  chromeGrad.addColorStop(0.55, '#f8fafc');
  chromeGrad.addColorStop(0.8, '#94a3b8');
  chromeGrad.addColorStop(1, '#e2e8f0');

  ctx.strokeStyle = chromeGrad;
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.moveTo(emX - 58, emY - 58);
  ctx.lineTo(emX + 58, emY - 58);
  ctx.quadraticCurveTo(emX + 72, emY - 58, emX + 68, emY - 38);
  ctx.lineTo(emX + 56, emY + 42);
  ctx.quadraticCurveTo(emX + 52, emY + 58, emX + 34, emY + 58);
  ctx.lineTo(emX - 34, emY + 58);
  ctx.quadraticCurveTo(emX - 52, emY + 58, emX - 56, emY + 42);
  ctx.lineTo(emX - 68, emY - 38);
  ctx.quadraticCurveTo(emX - 72, emY - 58, emX - 58, emY - 58);
  ctx.closePath();
  ctx.stroke();

  // Inner sculpted "H"
  ctx.fillStyle = chromeGrad;
  ctx.beginPath();
  ctx.moveTo(emX - 44, emY - 50);
  ctx.lineTo(emX - 24, emY - 50);
  ctx.lineTo(emX - 18, emY + 2);
  ctx.lineTo(emX + 18, emY + 2);
  ctx.lineTo(emX + 24, emY - 50);
  ctx.lineTo(emX + 44, emY - 50);
  ctx.lineTo(emX + 34, emY + 50);
  ctx.lineTo(emX + 19, emY + 50);
  ctx.lineTo(emX + 16, emY + 20);
  ctx.lineTo(emX - 16, emY + 20);
  ctx.lineTo(emX - 19, emY + 50);
  ctx.lineTo(emX - 34, emY + 50);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Signature Red "RS" Badge on lower-right side of grille
  ctx.save();
  ctx.translate(772, 378);
  ctx.transform(1, 0, -0.22, 1, 0, 0);
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(-52, -26, 104, 52);
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 4;
  ctx.strokeRect(-52, -26, 104, 52);
  ctx.fillStyle = '#ef233c';
  ctx.font = 'italic 900 38px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('RS', 0, 2);
  ctx.restore();

  return toColorTex(canvas, maxAniso);
}

/**
 * Lower Bumper Diamond Cross-Hatch Grille Texture
 */
function createLowerGrilleTexture(maxAniso: number): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512, 128);
  ctx.fillStyle = '#090b10';
  ctx.fillRect(0, 0, 512, 128);

  ctx.strokeStyle = '#252b36';
  ctx.lineWidth = 5;
  const step = 22;
  for (let x = -128; x < 640; x += step) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 128, 128);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(x + 128, 0);
    ctx.lineTo(x, 128);
    ctx.stroke();
  }
  return toColorTex(canvas, maxAniso);
}

/**
 * Crisp Black License Plate reading "CR-V e:HEV" matching the reference images
 */
function createLicensePlateTexture(maxAniso: number): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512, 224);
  ctx.fillStyle = '#07090e';
  ctx.fillRect(0, 0, 512, 224);

  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 8;
  ctx.strokeRect(6, 6, 500, 212);

  // "CR-V" crisp white title
  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 108px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('CR-V', 256, 86);

  // Blue "e:" badge + white "HEV"
  ctx.fillStyle = '#0ea5e9';
  ctx.beginPath();
  ctx.roundRect(142, 146, 56, 40, 6);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.font = '700 32px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('e:', 170, 168);

  ctx.fillStyle = '#e2e8f0';
  ctx.font = '600 42px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('HEV', 208, 169);

  return toColorTex(canvas, maxAniso);
}

/**
 * Multi-Projector LED Headlight Optics Texture (3 crisp crystal modules + dark chrome reflector + top LED DRL brow)
 */
function createHeadlightTexture(maxAniso: number): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512, 160);

  // Smoked dark chrome reflector interior
  const bg = ctx.createLinearGradient(0, 0, 0, 160);
  bg.addColorStop(0, '#0f131b');
  bg.addColorStop(0.55, '#1d2430');
  bg.addColorStop(1, '#090b10');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 160);

  // Continuous razor-sharp white LED DRL brow along top edge
  const drl = ctx.createLinearGradient(0, 10, 0, 38);
  drl.addColorStop(0, '#ffffff');
  drl.addColorStop(0.6, '#e0f2fe');
  drl.addColorStop(1, '#93c5fd');
  ctx.fillStyle = drl;
  ctx.fillRect(10, 12, 492, 22);

  // Three sharp multi-projector LED jewel chambers
  const centers = [110, 245, 385];
  centers.forEach((cx) => {
    ctx.fillStyle = '#090d14';
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(cx - 52, 54, 104, 78, 10);
    ctx.fill();
    ctx.stroke();

    // Glowing LED lens core
    const lens = ctx.createRadialGradient(cx, 92, 4, cx, 92, 34);
    lens.addColorStop(0, '#ffffff');
    lens.addColorStop(0.5, '#dbeafe');
    lens.addColorStop(1, '#1e3a5f');
    ctx.fillStyle = lens;
    ctx.beginPath();
    ctx.arc(cx, 92, 28, 0, Math.PI * 2);
    ctx.fill();
  });

  return toColorTex(canvas, maxAniso);
}

/**
 * Build a sculpted, lofted lower SUV body shell with realistic hood taper,
 * sharp beltline crease, rear tailgate angle, and deep recessed wheel wells!
 */
function createSculptedSuvBodyGeometry(): THREE.BufferGeometry {
  // Longitudinal stations from Rear (-2.28) to Front (+2.36)
  // Dense around the front (+1.42) & rear (-1.36) wheel wells for ultra-clean arch recesses
  const xStations: number[] = [
    -2.26, -2.20, -2.10, -1.96, -1.84,
    -1.76, -1.66, -1.52, -1.36, -1.20, -1.06, -0.96, -0.88,
    -0.50, 0.0, 0.50, 0.88,
    0.96, 1.08, 1.24, 1.42, 1.60, 1.76, 1.88,
    2.02, 2.16, 2.26, 2.33, 2.36,
  ];

  // Cross-section profile parameters (0..1 around half-perimeter from bottom-center -> outer side -> top-center)
  // We build full closed ring around left & right sides (mirrored symmetrically)
  const ringPoints = 15; // Per side (bottom center -> outer rocker -> wheel flare -> beltline -> hood/top center)

  const wheelFrontX = 1.42;
  const wheelRearX = -1.36;
  const wheelCenterY = 0.415;
  const archCutR = 0.475;

  const sampleProfile = (x: number) => {
    // Plan-view width taper at front nose and rear corners
    let widthScale = 1.0;
    if (x > 1.75) {
      const t = (x - 1.75) / (2.36 - 1.75);
      widthScale = 1.0 - 0.14 * Math.pow(t, 1.85);
    } else if (x < -1.78) {
      const t = (-1.78 - x) / (-1.78 - -2.26);
      widthScale = 1.0 - 0.12 * Math.pow(t, 1.75);
    }

    // Top deck height (hood -> windshield base -> beltline -> rear deck)
    let beltY = 1.09;
    let centerTopY = 1.13;
    if (x > 0.92) {
      // Long flat assertive CR-V hood sloping gently right at the nose
      const t = (x - 0.92) / (2.36 - 0.92);
      beltY = 1.10 - 0.05 * t - 0.07 * Math.pow(Math.max(0, (t - 0.72) / 0.28), 2);
      centerTopY = beltY + 0.055 * (1 - 0.45 * Math.pow(t, 2));
    } else if (x < -1.55) {
      // Slight upward kick on rear quarter shoulder
      const t = (-1.55 - x) / (-1.55 - -2.26);
      beltY = 1.09 + 0.04 * t - 0.08 * Math.pow(Math.max(0, (t - 0.78) / 0.22), 2);
      centerTopY = beltY + 0.02;
    }

    // Bottom height (front/rear overhang slightly raised for SUV approach/departure angles)
    let botY = 0.26;
    if (x > 1.85) botY = 0.26 + ((x - 1.85) / 0.51) * 0.1;
    else if (x < -1.82) botY = 0.26 + ((-1.82 - x) / 0.44) * 0.12;

    const maxW = 0.935 * widthScale;
    const shoulderW = 0.92 * widthScale;
    const beltW = 0.875 * widthScale;

    // Raw half-section control points from bottom-center -> right side -> top-center
    const raw: [number, number][] = [
      [0.0, botY],
      [maxW * 0.72, botY],
      [maxW * 0.95, botY + 0.06],
      [maxW * 0.99, botY + 0.18],
      [maxW, 0.56],
      [maxW * 1.01, 0.72], // Muscular lower fender swell
      [shoulderW, 0.88],
      [shoulderW * 0.99, 0.99], // Crisp CR-V character crease below beltline
      [beltW, beltY], // Beltline / hood edge
      [beltW * 0.86, centerTopY - 0.015], // Sculpted outer hood power bulge
      [beltW * 0.62, centerTopY - 0.022], // Subtle hood valley
      [beltW * 0.35, centerTopY - 0.005],
      [0.0, centerTopY],
    ];

    // Check wheel-well cavity recess for front & rear arches
    const distFrontX = Math.abs(x - wheelFrontX);
    const distRearX = Math.abs(x - wheelRearX);

    return raw.map(([z, y]) => {
      let adjZ = z;
      if (z > 0.55) {
        const dF = Math.hypot(distFrontX, y - wheelCenterY);
        const dR = Math.hypot(distRearX, y - wheelCenterY);
        const dMin = Math.min(dF, dR);
        if (dMin < archCutR && y < wheelCenterY + archCutR) {
          // Smoothly recess metal inward inside wheel well so tires sit cleanly inside!
          const recessT = THREE.MathUtils.smoothstep(archCutR - dMin, 0, 0.08);
          adjZ = THREE.MathUtils.lerp(z, 0.58, recessT);
        }
      }
      return [adjZ, y] as [number, number];
    });
  };

  // Build full closed loop per station (left side mirrored -> bottom -> right side -> top)
  const fullLoopCount = 24; // 13 right points + 11 mirrored left points = 24 unique loop points
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const getFullLoop = (x: number): [number, number][] => {
    const right = sampleProfile(x); // 13 pts: idx 0 = bot center, idx 12 = top center
    const loop: [number, number][] = [];
    for (let i = 0; i < right.length; i++) {
      loop.push(right[i]);
    }
    for (let i = right.length - 2; i >= 1; i--) {
      loop.push([-right[i][0], right[i][1]]);
    }
    return loop; // 24 pts
  };

  for (let xi = 0; xi < xStations.length; xi++) {
    const x = xStations[xi];
    const loop = getFullLoop(x);
    const u = (x + 2.26) / (2.36 + 2.26);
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

  // Cap Front & Rear ends cleanly
  const addEndCap = (stationIdx: number, flip: boolean) => {
    const row = stationIdx * fullLoopCount;
    const x = xStations[stationIdx];
    const centerIdx = positions.length / 3;
    positions.push(x, 0.68, 0);
    uvs.push(flip ? 0 : 1, 0.5);
    for (let j = 0; j < fullLoopCount; j++) {
      const jNext = (j + 1) % fullLoopCount;
      if (flip) indices.push(centerIdx, row + jNext, row + j);
      else indices.push(centerIdx, row + j, row + jNext);
    }
  };
  addEndCap(0, false);
  addEndCap(xStations.length - 1, true);

  void ringPoints;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Create a curved 3D glossy black SUV wheel-arch fender eyebrow cladding
 */
function createWheelArchCladding(radiusInner: number, radiusOuter: number, depth: number): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  const startAngle = -0.14;
  const endAngle = Math.PI + 0.14;
  const segs = 28;

  for (let i = 0; i <= segs; i++) {
    const a = THREE.MathUtils.lerp(startAngle, endAngle, i / segs);
    const x = Math.cos(a) * radiusOuter;
    const y = Math.sin(a) * radiusOuter;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  for (let i = segs; i >= 0; i--) {
    const a = THREE.MathUtils.lerp(startAngle, endAngle, i / segs);
    const x = Math.cos(a) * radiusInner;
    const y = Math.sin(a) * radiusInner;
    shape.lineTo(x, y);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.018,
    bevelSize: 0.015,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -depth / 2);
  return geo;
}

/**
 * Build the high-detail 3D Honda CR-V e:HEV RS SUV (Ignite Red Metallic)
 */
export function createHondaCrvModel(maxAniso: number): HondaCrvRig {
  const group = new THREE.Group();
  const bodyGroup = new THREE.Group();
  group.add(bodyGroup);

  const wheelRadius = 0.415;
  const wheelFrontX = 1.42;
  const wheelRearX = -1.36;

  // =========================================================================
  // CALIBRATED AUTOMOTIVE PBR MATERIALS (Ignite Red Metallic + Gloss Black RS Trim)
  // =========================================================================
  const paintMat = new THREE.MeshPhysicalMaterial({
    color: 0xa61221, // Deep Metallic Ignite Red matching the CR-V photos
    metalness: 0.56,
    roughness: 0.22,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    envMapIntensity: 1.45,
  });

  const glossBlackMat = new THREE.MeshPhysicalMaterial({
    color: 0x0c0f15,
    metalness: 0.22,
    roughness: 0.14,
    clearcoat: 0.9,
    clearcoatRoughness: 0.08,
    envMapIntensity: 1.35,
  });

  const satinCladdingMat = new THREE.MeshStandardMaterial({
    color: 0x14171e,
    metalness: 0.12,
    roughness: 0.52,
  });

  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xe6edf5,
    metalness: 0.95,
    roughness: 0.14,
    envMapIntensity: 1.5,
  });

  const darkChromeMat = new THREE.MeshStandardMaterial({
    color: 0x525b68,
    metalness: 0.9,
    roughness: 0.2,
    envMapIntensity: 1.4,
  });

  const tintedGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0d1420,
    metalness: 0.15,
    roughness: 0.05,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    transparent: true,
    opacity: 0.66, // Semi-transparent so cabin seats & dashboard are genuinely visible!
    side: THREE.DoubleSide,
    envMapIntensity: 1.6,
  });

  const sunroofGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x070b12,
    metalness: 0.2,
    roughness: 0.04,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    envMapIntensity: 1.7,
  });

  const interiorDarkMat = new THREE.MeshStandardMaterial({
    color: 0x1a1e26,
    roughness: 0.85,
    metalness: 0.04,
  });

  const interiorLeatherMat = new THREE.MeshStandardMaterial({
    color: 0x2a2623,
    roughness: 0.72,
    metalness: 0.06,
  });

  // =========================================================================
  // 1. SCULPTED LOWER SUV BODY SHELL + WHEEL WELL LINERS + CLADDING
  // =========================================================================
  const lowerBodyGeo = createSculptedSuvBodyGeometry();
  const lowerBodyMesh = new THREE.Mesh(lowerBodyGeo, paintMat);
  lowerBodyMesh.castShadow = true;
  lowerBodyMesh.receiveShadow = true;
  bodyGroup.add(lowerBodyMesh);

  // Dark inner wheel-well liners behind the 4 wheels
  const linerGeo = new THREE.CylinderGeometry(0.455, 0.455, 0.36, 20, 1, false, 0, Math.PI);
  linerGeo.rotateX(Math.PI / 2);
  linerGeo.rotateZ(Math.PI / 2);
  const archGeo = createWheelArchCladding(0.45, 0.525, 0.075);
  const amberMarkerMat = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    emissive: 0xea580c,
    emissiveIntensity: 0.45,
    roughness: 0.2,
  });

  const wheelAxles = [
    { x: wheelFrontX, isFront: true },
    { x: wheelRearX, isFront: false },
  ];
  for (const axle of wheelAxles) {
    for (const side of [-1, 1]) {
      // Inner matte black wheel well drum
      const wellDrum = new THREE.Mesh(
        new THREE.CylinderGeometry(0.45, 0.45, 0.34, 18),
        satinCladdingMat
      );
      wellDrum.rotation.x = Math.PI / 2;
      wellDrum.position.set(axle.x, wheelRadius + 0.02, side * 0.72);
      bodyGroup.add(wellDrum);

      // Gloss/satin black SUV fender-arch eyebrow cladding
      const arch = new THREE.Mesh(archGeo, glossBlackMat);
      arch.position.set(axle.x, wheelRadius, side * 0.925);
      bodyGroup.add(arch);

      // Amber side-marker reflector strip on front arch leading edge (exact Photo 1 detail!)
      if (axle.isFront) {
        const marker = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.16, 0.03), amberMarkerMat);
        marker.position.set(axle.x + 0.44, wheelRadius + 0.18, side * 0.942);
        marker.rotation.z = 0.38;
        bodyGroup.add(marker);
      }
    }
  }
  linerGeo.dispose();

  // Lower black rocker panel side-sill cladding between front & rear arches
  [-1, 1].forEach((side) => {
    const sill = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.14, 0.09), glossBlackMat);
    sill.position.set(0.03, 0.31, side * 0.905);
    bodyGroup.add(sill);

    // Subtle crisp lower door crease chrome/dark trim accent
    const lowerCrease = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.024, 0.025), satinCladdingMat);
    lowerCrease.position.set(0.03, 0.42, side * 0.935);
    bodyGroup.add(lowerCrease);
  });

  // =========================================================================
  // 2. UPPER GREENHOUSE, ROOF, PANORAMIC SUNROOF, SILVER ROOF RAILS & PILLARS
  // =========================================================================
  // Sculpted Roof Skin (metallic red with panoramic glass sunroof inset)
  const roofCurve = new THREE.Shape();
  roofCurve.moveTo(-1.82, 1.65); // Rear spoiler base
  roofCurve.lineTo(-1.72, 1.68);
  roofCurve.quadraticCurveTo(-0.7, 1.74, 0.48, 1.67); // Slightly crowned SUV roofline
  roofCurve.lineTo(0.55, 1.63);
  roofCurve.lineTo(-1.75, 1.61);
  roofCurve.closePath();

  const roofGeo = new THREE.ExtrudeGeometry(roofCurve, {
    depth: 1.32,
    bevelEnabled: true,
    bevelThickness: 0.045,
    bevelSize: 0.03,
    bevelSegments: 3,
  });
  roofGeo.translate(0, 0, -0.66);
  const roofMesh = new THREE.Mesh(roofGeo, paintMat);
  roofMesh.castShadow = true;
  bodyGroup.add(roofMesh);

  // Large Panoramic Black Glass Sunroof (prominently visible in Photo 3!)
  const sunroof = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.032, 1.06), sunroofGlassMat);
  sunroof.position.set(-0.22, 1.718, 0);
  sunroof.rotation.z = -0.015;
  bodyGroup.add(sunroof);

  // Satin-Silver Longitudinal Roof Rails along both roof edges (Photo 1 & 3!)
  [-1, 1].forEach((side) => {
    const railPts = [
      new THREE.Vector3(0.46, 1.69, side * 0.66),
      new THREE.Vector3(0.15, 1.74, side * 0.65),
      new THREE.Vector3(-0.65, 1.755, side * 0.65),
      new THREE.Vector3(-1.48, 1.725, side * 0.65),
      new THREE.Vector3(-1.72, 1.685, side * 0.66),
    ];
    const railCurve = new THREE.CatmullRomCurve3(railPts);
    const railMesh = new THREE.Mesh(
      new THREE.TubeGeometry(railCurve, 24, 0.026, 8, false),
      chromeMat
    );
    bodyGroup.add(railMesh);
  });

  // Body-colored Shark-Fin Antenna at rear center of roof
  const finShape = new THREE.Shape();
  finShape.moveTo(0, 0);
  finShape.lineTo(-0.24, 0);
  finShape.lineTo(-0.2, 0.095);
  finShape.quadraticCurveTo(-0.1, 0.075, 0, 0);
  const finGeo = new THREE.ExtrudeGeometry(finShape, {
    depth: 0.036,
    bevelEnabled: true,
    bevelThickness: 0.01,
    bevelSize: 0.008,
    bevelSegments: 2,
  });
  finGeo.translate(0, 0, -0.018);
  const sharkFin = new THREE.Mesh(finGeo, paintMat);
  sharkFin.position.set(-1.32, 1.71, 0);
  bodyGroup.add(sharkFin);

  // Rear Roof Spoiler with gloss-black lower accent & LED high-mount stop light
  const spoiler = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.075, 1.38), paintMat);
  spoiler.position.set(-1.92, 1.645, 0);
  spoiler.rotation.z = 0.08;
  bodyGroup.add(spoiler);
  const spoilerLip = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.035, 1.34), glossBlackMat);
  spoilerLip.position.set(-2.02, 1.615, 0);
  bodyGroup.add(spoilerLip);

  // Sculpted A-Pillars (painted metallic red) & D-Pillars (painted metallic red) connecting body to roof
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
    // A-pillar (sleek red frame flanking windshield)
    addPillarBeam(
      new THREE.Vector3(1.07, 1.07, side * 0.85),
      new THREE.Vector3(0.49, 1.66, side * 0.67),
      0.085,
      0.075,
      paintMat
    );
    // B-pillar (glossy piano-black divider between front & rear side windows)
    addPillarBeam(
      new THREE.Vector3(-0.18, 1.08, side * 0.855),
      new THREE.Vector3(-0.22, 1.68, side * 0.675),
      0.11,
      0.045,
      glossBlackMat
    );
    // C-pillar (glossy piano-black divider between rear door & quarter glass)
    addPillarBeam(
      new THREE.Vector3(-1.12, 1.09, side * 0.85),
      new THREE.Vector3(-1.24, 1.67, side * 0.675),
      0.095,
      0.045,
      glossBlackMat
    );
    // Sculpted thick metallic-red D-pillar sail panel at rear corner
    addPillarBeam(
      new THREE.Vector3(-1.86, 1.08, side * 0.82),
      new THREE.Vector3(-1.74, 1.65, side * 0.66),
      0.24,
      0.095,
      paintMat
    );
    // Roof cant-rail (red header bar running above side windows)
    addPillarBeam(
      new THREE.Vector3(0.50, 1.66, side * 0.67),
      new THREE.Vector3(-1.74, 1.65, side * 0.66),
      0.075,
      0.08,
      paintMat
    );

    // Signature Bright Satin-Chrome DLO Window Surround Trim (exact Photo 1 outline!)
    const trimPts = [
      new THREE.Vector3(0.95, 1.11, side * 0.862),
      new THREE.Vector3(0.46, 1.625, side * 0.695),
      new THREE.Vector3(-0.3, 1.655, side * 0.69),
      new THREE.Vector3(-1.26, 1.635, side * 0.69),
      new THREE.Vector3(-1.68, 1.54, side * 0.72),
      new THREE.Vector3(-1.78, 1.24, side * 0.81),
      new THREE.Vector3(-1.54, 1.14, side * 0.855),
      new THREE.Vector3(-0.4, 1.12, side * 0.865),
      new THREE.Vector3(0.95, 1.11, side * 0.862),
    ];
    const trimCurve = new THREE.CatmullRomCurve3(trimPts, false, 'catmullrom', 0.15);
    const chromeTrim = new THREE.Mesh(
      new THREE.TubeGeometry(trimCurve, 56, 0.016, 6, false),
      chromeMat
    );
    bodyGroup.add(chromeTrim);

    // Tinted Side Window Glass Sheet (custom 4-corner quad matching cabin tumblehome!)
    const sideWinGeo = new THREE.BufferGeometry();
    const sVerts = new Float32Array([
      0.93, 1.10, side * 0.85,    // Front-bottom
      -1.74, 1.14, side * 0.835,  // Rear-bottom
      -1.66, 1.61, side * 0.695,  // Rear-top
      0.47, 1.62, side * 0.688,   // Front-top
    ]);
    sideWinGeo.setAttribute('position', new THREE.BufferAttribute(sVerts, 3));
    sideWinGeo.setIndex(side > 0 ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]);
    sideWinGeo.computeVertexNormals();
    const sideWin = new THREE.Mesh(sideWinGeo, tintedGlassMat);
    bodyGroup.add(sideWin);
  }

  // Raked Front Windshield Glass (tapered trapezoid matching A-pillars!)
  const wsGeo = new THREE.BufferGeometry();
  wsGeo.setAttribute(
    'position',
    new THREE.BufferAttribute(
      new Float32Array([
        1.07, 1.09, -0.82,
        1.07, 1.09, 0.82,
        0.50, 1.65, 0.65,
        0.50, 1.65, -0.65,
      ]),
      3
    )
  );
  wsGeo.setIndex([0, 2, 1, 0, 3, 2]);
  wsGeo.computeVertexNormals();
  const windshield = new THREE.Mesh(wsGeo, tintedGlassMat);
  bodyGroup.add(windshield);

  // Rear Tailgate Glass
  const rwGeo = new THREE.BufferGeometry();
  rwGeo.setAttribute(
    'position',
    new THREE.BufferAttribute(
      new Float32Array([
        -1.85, 1.62, -0.61,
        -1.85, 1.62, 0.61,
        -2.16, 1.10, 0.76,
        -2.16, 1.10, -0.76,
      ]),
      3
    )
  );
  rwGeo.setIndex([0, 2, 1, 0, 3, 2]);
  rwGeo.computeVertexNormals();
  const rearGlass = new THREE.Mesh(rwGeo, tintedGlassMat);
  bodyGroup.add(rearGlass);

  // Subtle Windshield Wiper Blades & Top Honda Sensing Camera Housing
  const sensorBox = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 0.16), glossBlackMat);
  sensorBox.position.set(0.62, 1.56, 0);
  bodyGroup.add(sensorBox);

  [-0.24, 0.28].forEach((wz) => {
    const wiper = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.025, 0.56), glossBlackMat);
    wiper.position.set(1.1, 1.11, wz);
    wiper.rotation.y = 0.08;
    bodyGroup.add(wiper);
  });

  // =========================================================================
  // 3. VISIBLE INTERIOR CABIN (Dashboard, Steering Wheel, Seats & Headrests)
  // =========================================================================
  const dashboard = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.24, 1.48), interiorDarkMat);
  dashboard.position.set(0.66, 1.04, 0);
  bodyGroup.add(dashboard);

  // Center floating infotainment screen
  const screen = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.16, 0.28), glossBlackMat);
  screen.position.set(0.55, 1.2, 0);
  bodyGroup.add(screen);

  // Steering wheel (left-hand drive like Photo 3)
  const steeringWheel = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.022, 8, 20), interiorDarkMat);
  steeringWheel.position.set(0.45, 1.16, -0.36);
  steeringWheel.rotation.y = Math.PI / 2;
  steeringWheel.rotation.x = 0.25;
  bodyGroup.add(steeringWheel);

  // Front Bucket Seats + Headrests
  [-0.36, 0.36].forEach((sz) => {
    const seatBack = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.52, 0.42), interiorLeatherMat);
    seatBack.position.set(-0.08, 1.12, sz);
    seatBack.rotation.z = 0.22;
    const headrest = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.18, 0.22), interiorLeatherMat);
    headrest.position.set(-0.15, 1.44, sz);
    bodyGroup.add(seatBack, headrest);
  });

  // Rear Bench Seat Backrest + 3 Headrests
  const rearSeat = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.48, 1.28), interiorLeatherMat);
  rearSeat.position.set(-1.02, 1.12, 0);
  rearSeat.rotation.z = 0.18;
  bodyGroup.add(rearSeat);
  [-0.4, 0, 0.4].forEach((rz) => {
    const rHead = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.16, 0.2), interiorLeatherMat);
    rHead.position.set(-1.08, 1.42, rz);
    bodyGroup.add(rHead);
  });

  // =========================================================================
  // 4. SIGNATURE CR-V RS FRONT FASCIA (Grille, Headlights, Bumper, Plate)
  // =========================================================================
  // Hexagonal Upper Grille Mesh (textured with bold gloss-black mesh, Chrome H & red RS!)
  const grilleShape = new THREE.Shape();
  grilleShape.moveTo(-0.58, 0.18);
  grilleShape.lineTo(0.58, 0.18);
  grilleShape.lineTo(0.44, -0.22);
  grilleShape.lineTo(-0.44, -0.22);
  grilleShape.closePath();

  const grilleGeo = new THREE.ShapeGeometry(grilleShape);
  // Normalize UVs cleanly to [0, 1] across the hexagonal grille
  const gPos = grilleGeo.attributes.position as THREE.BufferAttribute;
  const gUv = grilleGeo.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < gPos.count; i++) {
    const gx = gPos.getX(i);
    const gy = gPos.getY(i);
    gUv.setXY(i, (gx + 0.58) / 1.16, (gy + 0.22) / 0.4);
  }
  const grilleTex = createCrvGrilleTexture(maxAniso);
  const grilleMat = new THREE.MeshPhysicalMaterial({
    map: grilleTex,
    roughness: 0.22,
    metalness: 0.38,
    clearcoat: 0.85,
    clearcoatRoughness: 0.1,
  });
  const grilleMesh = new THREE.Mesh(grilleGeo, grilleMat);
  grilleMesh.rotation.y = Math.PI / 2;
  grilleMesh.position.set(2.368, 0.80, 0);
  bodyGroup.add(grilleMesh);

  // 3D Dark-Chrome / Satin-Chrome Grille Outer Surround Frame
  const framePts = [
    new THREE.Vector3(2.365, 0.99, -0.60),
    new THREE.Vector3(2.375, 0.99, 0.60),
    new THREE.Vector3(2.365, 0.58, 0.46),
    new THREE.Vector3(2.365, 0.58, -0.46),
    new THREE.Vector3(2.365, 0.99, -0.60),
  ];
  const grilleFrameCurve = new THREE.CatmullRomCurve3(framePts, false, 'catmullrom', 0.05);
  const grilleFrame = new THREE.Mesh(
    new THREE.TubeGeometry(grilleFrameCurve, 40, 0.022, 8, false),
    darkChromeMat
  );
  bodyGroup.add(grilleFrame);

  // Signature Continuous Upper Chrome/Black Wing Brow stretching across Grille into Headlights!
  const browPts = [
    new THREE.Vector3(2.15, 0.97, -0.84),
    new THREE.Vector3(2.34, 0.995, -0.58),
    new THREE.Vector3(2.385, 1.005, 0),
    new THREE.Vector3(2.34, 0.995, 0.58),
    new THREE.Vector3(2.15, 0.97, 0.84),
  ];
  const browCurve = new THREE.CatmullRomCurve3(browPts);
  const upperBrow = new THREE.Mesh(
    new THREE.TubeGeometry(browCurve, 32, 0.022, 8, false),
    chromeMat
  );
  bodyGroup.add(upperBrow);

  // Slim Angular Multi-Projector LED Headlights (left & right, wrapping sleekly into fenders!)
  const hlTex = createHeadlightTexture(maxAniso);
  const hlMat = new THREE.MeshStandardMaterial({
    map: hlTex,
    emissive: 0xe0f2fe,
    emissiveMap: hlTex,
    emissiveIntensity: 1.35,
    roughness: 0.12,
    metalness: 0.25,
  });

  [-1, 1].forEach((side) => {
    const hlGrp = new THREE.Group();
    // Main front-angled LED housing
    const hlMesh = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.125, 0.44), hlMat);
    hlMesh.position.set(2.26, 0.915, side * 0.68);
    hlMesh.rotation.y = side * -0.34;
    hlMesh.rotation.z = 0.04;
    hlGrp.add(hlMesh);

    // Bright LED DRL outer eyebrow strip extending cleanly onto side fender
    const drlStrip = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.028, 0.045),
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: 0xe0f2fe,
        emissiveIntensity: 2.2,
      })
    );
    drlStrip.position.set(2.08, 0.955, side * 0.855);
    drlStrip.rotation.y = side * -0.14;
    hlGrp.add(drlStrip);

    bodyGroup.add(hlGrp);
  });

  // Lower Front Bumper Black Chin Spoiler + Diamond Mesh Intake + Corner L-Ducts
  const lowerGrilleTex = createLowerGrilleTexture(maxAniso);
  const lowerIntake = new THREE.Mesh(
    new THREE.BoxGeometry(0.12, 0.19, 1.08),
    new THREE.MeshStandardMaterial({ map: lowerGrilleTex, roughness: 0.48, metalness: 0.2 })
  );
  lowerIntake.position.set(2.33, 0.39, 0);
  bodyGroup.add(lowerIntake);

  // Front lower black chin lip
  const frontChin = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 1.62), glossBlackMat);
  frontChin.position.set(2.28, 0.30, 0);
  bodyGroup.add(frontChin);

  // Angular Gloss-Black L-Shaped Front Corner Air-Curtain Trims (Photo 1 & 2!)
  [-1, 1].forEach((side) => {
    const vBar = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.24, 0.045), glossBlackMat);
    vBar.position.set(2.27, 0.47, side * 0.72);
    vBar.rotation.x = side * 0.22;
    vBar.rotation.y = side * -0.35;
    const hBar = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.045, 0.26), darkChromeMat);
    hBar.position.set(2.30, 0.36, side * 0.64);
    hBar.rotation.y = side * -0.25;
    bodyGroup.add(vBar, hBar);
  });

  // Crisp Front "CR-V e:HEV" License Plate (exact placement on front bumper below grille!)
  const plateTex = createLicensePlateTexture(maxAniso);
  const plateMat = new THREE.MeshStandardMaterial({
    map: plateTex,
    roughness: 0.28,
    metalness: 0.15,
  });
  const frontPlate = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.17, 0.39), plateMat);
  frontPlate.position.set(2.39, 0.51, 0);
  bodyGroup.add(frontPlate);

  // =========================================================================
  // 5. DOOR-MOUNTED GLOSS BLACK MIRRORS, BLACK HANDLES & DOOR SEAMS
  // =========================================================================
  [-1, 1].forEach((side) => {
    // Glossy Black Aerodynamic Side Mirror on Door Stalk (RS Trim)
    const mirrorGrp = new THREE.Group();
    mirrorGrp.position.set(0.76, 1.08, side * 0.89);

    const stalk = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.09, 0.08), glossBlackMat);
    stalk.position.set(0, 0.02, side * 0.02);
    const housing = new THREE.Mesh(new THREE.SphereGeometry(0.115, 14, 12), glossBlackMat);
    housing.scale.set(1.05, 0.72, 1.25);
    housing.position.set(-0.02, 0.09, side * 0.12);

    // Subtle LED turn signal bar on mirror outer face
    const turnSig = new THREE.Mesh(
      new THREE.BoxGeometry(0.03, 0.018, 0.14),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, emissive: 0xe2e8f0, emissiveIntensity: 0.9 })
    );
    turnSig.position.set(0.085, 0.09, side * 0.13);
    mirrorGrp.add(stalk, housing, turnSig);
    bodyGroup.add(mirrorGrp);

    // Glossy Black Front & Rear Door Handles (RS Trim — Photo 1!)
    [0.06, -0.78].forEach((hx) => {
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.042, 0.045), glossBlackMat);
      handle.position.set(hx, 0.96, side * 0.915);
      bodyGroup.add(handle);
    });
  });

  // =========================================================================
  // 6. SIGNATURE REAR CR-V FASCIA (Vertical L-Shaped LED Taillights, Exhausts)
  // =========================================================================
  const tailLedMat = new THREE.MeshStandardMaterial({
    color: 0xff1e2d,
    emissive: 0xdc2626,
    emissiveIntensity: 2.1,
    roughness: 0.12,
  });

  [-1, 1].forEach((side) => {
    // Signature Honda CR-V vertical D-pillar LED light column
    const tailVert = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.56, 0.10), tailLedMat);
    tailVert.position.set(-2.14, 1.32, side * 0.76);
    tailVert.rotation.z = -0.34;
    // Lower L-hook turning horizontally into the tailgate
    const tailHook = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.10, 0.36), tailLedMat);
    tailHook.position.set(-2.24, 1.02, side * 0.64);
    bodyGroup.add(tailVert, tailHook);

    // Rear lower red reflector
    const reflector = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.045, 0.24), tailLedMat);
    reflector.position.set(-2.27, 0.54, side * 0.62);
    bodyGroup.add(reflector);

    // Dual Chrome Trapezoid Exhaust Finishers
    const exhaust = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.075, 0.22), chromeMat);
    exhaust.position.set(-2.24, 0.36, side * 0.54);
    bodyGroup.add(exhaust);
  });

  // Rear lower black bumper diffuser cladding
  const rearDiffuser = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.20, 1.62), glossBlackMat);
  rearDiffuser.position.set(-2.22, 0.38, 0);
  bodyGroup.add(rearDiffuser);

  // Rear license plate
  const rearPlate = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.15, 0.36), plateMat);
  rearPlate.position.set(-2.28, 0.72, 0);
  bodyGroup.add(rearPlate);

  // =========================================================================
  // 7. FOUR RS GLOSS-BLACK 10-SPOKE (5 TWIN-Y) ALLOY WHEELS + BRAKES
  // =========================================================================
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x13161b,
    roughness: 0.86,
    metalness: 0.05,
  });
  const blackAlloyMat = new THREE.MeshPhysicalMaterial({
    color: 0x161a22,
    metalness: 0.82,
    roughness: 0.2,
    clearcoat: 0.9,
    clearcoatRoughness: 0.1,
    envMapIntensity: 1.5,
  });
  const rotorMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    metalness: 0.88,
    roughness: 0.32,
  });

  // Sculpted tire with rounded sidewall shoulders (cylinder tread + twin shoulder toruses)
  const tireWidth = 0.265;
  const treadGeo = new THREE.CylinderGeometry(wheelRadius, wheelRadius, tireWidth * 0.78, 30);
  treadGeo.rotateX(Math.PI / 2);

  const sidewallGeo = new THREE.TorusGeometry(wheelRadius - 0.068, 0.068, 12, 30);
  const rimBarrelGeo = new THREE.CylinderGeometry(wheelRadius * 0.68, wheelRadius * 0.68, tireWidth * 0.84, 24);
  rimBarrelGeo.rotateX(Math.PI / 2);
  const rimLipGeo = new THREE.TorusGeometry(wheelRadius * 0.67, 0.018, 10, 28);
  const rotorGeo = new THREE.CylinderGeometry(wheelRadius * 0.52, wheelRadius * 0.52, 0.035, 20);
  rotorGeo.rotateX(Math.PI / 2);
  const spokeGeo = new THREE.BoxGeometry(wheelRadius * 0.64, 0.028, 0.032);
  const centerHubGeo = new THREE.CylinderGeometry(0.068, 0.068, 0.06, 16);
  centerHubGeo.rotateX(Math.PI / 2);

  const wheels: THREE.Group[] = [];
  const wheelCoords: [number, number][] = [
    [wheelFrontX, 0.86],
    [wheelFrontX, -0.86],
    [wheelRearX, 0.86],
    [wheelRearX, -0.86],
  ];

  wheelCoords.forEach(([wx, wz]) => {
    const side = wz > 0 ? 1 : -1;
    const wGrp = new THREE.Group();
    wGrp.position.set(wx, wheelRadius, wz);

    // Tire carcass
    const tread = new THREE.Mesh(treadGeo, tireMat);
    tread.castShadow = true;
    const swOut = new THREE.Mesh(sidewallGeo, tireMat);
    swOut.position.z = side * (tireWidth * 0.32);
    const swIn = new THREE.Mesh(sidewallGeo, tireMat);
    swIn.position.z = -side * (tireWidth * 0.32);
    wGrp.add(tread, swOut, swIn);

    // Dark recessed wheel barrel & brake disc rotor inside
    const barrel = new THREE.Mesh(rimBarrelGeo, satinCladdingMat);
    const rotor = new THREE.Mesh(rotorGeo, rotorMat);
    rotor.position.z = side * 0.02;
    wGrp.add(barrel, rotor);

    // Outer Glossy Black RS Rim Ring
    const lip = new THREE.Mesh(rimLipGeo, blackAlloyMat);
    lip.position.z = side * (tireWidth * 0.44);
    wGrp.add(lip);

    // 5 Twin-Y (10-spoke) RS Gloss Black Alloy Spokes!
    for (let s = 0; s < 5; s++) {
      const baseAngle = (s * Math.PI * 2) / 5;
      for (const fork of [-0.14, 0.14]) {
        const angle = baseAngle + fork;
        const spoke = new THREE.Mesh(spokeGeo, blackAlloyMat);
        const rMid = wheelRadius * 0.35;
        spoke.position.set(
          Math.cos(angle) * rMid,
          Math.sin(angle) * rMid,
          side * (tireWidth * 0.43)
        );
        spoke.rotation.z = angle;
        wGrp.add(spoke);
      }

      // 5 tiny bright metallic lug nuts around center hub
      const lug = new THREE.Mesh(
        new THREE.CylinderGeometry(0.011, 0.011, 0.03, 6).rotateX(Math.PI / 2),
        chromeMat
      );
      lug.position.set(
        Math.cos(baseAngle) * 0.095,
        Math.sin(baseAngle) * 0.095,
        side * (tireWidth * 0.44)
      );
      wGrp.add(lug);
    }

    // Center cap + tiny bright chrome ring
    const hub = new THREE.Mesh(centerHubGeo, blackAlloyMat);
    hub.position.z = side * (tireWidth * 0.43);
    const hubAccent = new THREE.Mesh(
      new THREE.TorusGeometry(0.032, 0.006, 6, 14),
      chromeMat
    );
    hubAccent.position.z = side * (tireWidth * 0.465);
    wGrp.add(hub, hubAccent);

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
