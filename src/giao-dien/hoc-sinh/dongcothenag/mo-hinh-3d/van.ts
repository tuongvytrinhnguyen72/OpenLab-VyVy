import * as THREE from 'three';

function createCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeColorTexture(
  canvas: HTMLCanvasElement,
  maxAnisotropy: number,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(maxAnisotropy, 16);
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}

/**
 * Procedural asphalt road texture with dashed lane markings, solid shoulders & asphalt grain
 */
export function createAsphaltTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(1024, 512);

  // Dark asphalt base
  ctx.fillStyle = '#2b3038';
  ctx.fillRect(0, 0, 1024, 512);

  // Fine asphalt speckle grain
  for (let i = 0; i < 16000; i++) {
    const x = (Math.sin(i * 12.9898) * 43758.5453) % 1;
    const y = (Math.sin(i * 78.233) * 24634.6345) % 1;
    const px = Math.abs(x) * 1024;
    const py = Math.abs(y) * 512;
    const shade = 34 + ((i * 17) % 34);
    ctx.fillStyle = `rgb(${shade},${shade + 2},${shade + 5})`;
    ctx.fillRect(px, py, 2, 2);
  }

  // Subtle darker tire tracks in lanes
  const trackGrad = (yCenter: number) => {
    const g = ctx.createLinearGradient(0, yCenter - 38, 0, yCenter + 38);
    g.addColorStop(0, 'rgba(12,15,20,0)');
    g.addColorStop(0.5, 'rgba(12,15,20,0.22)');
    g.addColorStop(1, 'rgba(12,15,20,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, yCenter - 38, 1024, 76);
  };
  trackGrad(152);
  trackGrad(360);

  // Concrete shoulder edges
  ctx.fillStyle = '#47505c';
  ctx.fillRect(0, 0, 1024, 28);
  ctx.fillRect(0, 484, 1024, 28);

  // Solid crisp white outer lane lines
  ctx.fillStyle = '#e8eef5';
  ctx.fillRect(0, 38, 1024, 10);
  ctx.fillRect(0, 464, 1024, 10);

  // Center double yellow-amber divider
  ctx.fillStyle = '#f5b82e';
  ctx.fillRect(0, 246, 1024, 7);
  ctx.fillRect(0, 259, 1024, 7);

  // Crisp dashed white lane markings (scrolls cleanly along X)
  ctx.fillStyle = 'rgba(241, 245, 249, 0.92)';
  for (let x = 32; x < 1024; x += 256) {
    ctx.fillRect(x, 146, 128, 9);
    ctx.fillRect(x, 357, 128, 9);
  }

  const tex = finalizeColorTexture(canvas, maxAnisotropy, 10, 1);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

/**
 * Soft radial contact shadow plane texture
 */
export function createContactShadowTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  const grad = ctx.createRadialGradient(128, 128, 22, 128, 128, 122);
  grad.addColorStop(0, 'rgba(5, 10, 20, 0.72)');
  grad.addColorStop(0.55, 'rgba(5, 10, 20, 0.36)');
  grad.addColorStop(1, 'rgba(5, 10, 20, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Paraglider curved canopy texture: vivid blue, bright orange, crisp white panels with rib seams
 */
export function createParagliderCanopyTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(1024, 512);

  // Base white ripstop fabric
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 1024, 512);

  // Vibrant chevron / aerodynamic stripes across span (U = span 0..1, V = chord 0..1)
  // Center blue core + orange outer wings + crisp white contrast accents
  const drawBand = (uStart: number, uEnd: number, color: string) => {
    ctx.fillStyle = color;
    ctx.fillRect(uStart * 1024, 0, (uEnd - uStart) * 1024, 512);
  };

  drawBand(0.0, 0.14, '#0369a1');
  drawBand(0.14, 0.28, '#f97316');
  drawBand(0.28, 0.36, '#ffffff');
  drawBand(0.36, 0.64, '#0284c7');
  drawBand(0.64, 0.72, '#ffffff');
  drawBand(0.72, 0.86, '#f97316');
  drawBand(0.86, 1.0, '#0369a1');

  // Swept aerodynamic orange chevron arc near leading edge
  ctx.fillStyle = '#fb923c';
  ctx.beginPath();
  ctx.moveTo(0.26 * 1024, 0);
  ctx.quadraticCurveTo(0.5 * 1024, 210, 0.74 * 1024, 0);
  ctx.lineTo(0.66 * 1024, 0);
  ctx.quadraticCurveTo(0.5 * 1024, 130, 0.34 * 1024, 0);
  ctx.closePath();
  ctx.fill();

  // Leading-edge dark intake trim
  ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
  ctx.fillRect(0, 0, 1024, 34);

  // Trailing-edge crisp trim
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 488, 1024, 24);

  // Stitched cell rib lines along span
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.22)';
  ctx.lineWidth = 3;
  const cells = 22;
  for (let i = 1; i < cells; i++) {
    const x = (i / cells) * 1024;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 512);
    ctx.stroke();
  }

  return finalizeColorTexture(canvas, maxAnisotropy);
}

/**
 * Procedural Earth textures: Albedo (continents, oceans, deserts, ice), Roughness map, Night city lights & Clouds
 */
export interface EarthTextures {
  dayMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
  cloudMap: THREE.CanvasTexture;
}

export function createEarthTextures(maxAnisotropy: number): EarthTextures {
  const W = 1024;
  const H = 512;
  const [dayCanvas, dayCtx] = createCanvas(W, H);
  const [roughCanvas, roughCtx] = createCanvas(W, H);
  const [nightCanvas, nightCtx] = createCanvas(W, H);

  // Deep ocean gradient
  const oceanGrad = dayCtx.createLinearGradient(0, 0, 0, H);
  oceanGrad.addColorStop(0, '#0c356a');
  oceanGrad.addColorStop(0.25, '#0b4a8c');
  oceanGrad.addColorStop(0.5, '#0c5da5');
  oceanGrad.addColorStop(0.75, '#0b4a8c');
  oceanGrad.addColorStop(1, '#0c356a');
  dayCtx.fillStyle = oceanGrad;
  dayCtx.fillRect(0, 0, W, H);

  // Ocean roughness = smooth glossy (~0.28 => 72/255)
  roughCtx.fillStyle = 'rgb(74, 74, 74)';
  roughCtx.fillRect(0, 0, W, H);

  // Night black base
  nightCtx.fillStyle = '#000000';
  nightCtx.fillRect(0, 0, W, H);

  // Helper to paint realistic stylized continents using multi-point polygons
  const drawLandmass = (
    points: [number, number][],
    baseColor: string,
    accentColor: string,
    cityClusters: [number, number][]
  ) => {
    const trace = (ctx: CanvasRenderingContext2D) => {
      ctx.beginPath();
      points.forEach(([nx, ny], idx) => {
        const px = nx * W;
        const py = ny * H;
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.closePath();
    };

    // Coastal turquoise shelf glow
    dayCtx.save();
    trace(dayCtx);
    dayCtx.strokeStyle = 'rgba(34, 211, 238, 0.34)';
    dayCtx.lineWidth = 10;
    dayCtx.lineJoin = 'round';
    dayCtx.stroke();
    dayCtx.restore();

    // Main land fill
    dayCtx.save();
    trace(dayCtx);
    const lGrad = dayCtx.createLinearGradient(0, H * 0.15, 0, H * 0.85);
    lGrad.addColorStop(0, baseColor);
    lGrad.addColorStop(0.55, accentColor);
    lGrad.addColorStop(1, baseColor);
    dayCtx.fillStyle = lGrad;
    dayCtx.fill();
    dayCtx.restore();

    // Matte roughness for land (~0.84 => 214/255)
    roughCtx.save();
    trace(roughCtx);
    roughCtx.fillStyle = 'rgb(218, 218, 218)';
    roughCtx.fill();
    roughCtx.restore();

    // Subtle city lights on night side
    cityClusters.forEach(([cx, cy]) => {
      for (let k = 0; k < 18; k++) {
        const angle = (k * 2.39996) % (Math.PI * 2);
        const rad = ((k * 7) % 14) + 2;
        const px = cx * W + Math.cos(angle) * rad;
        const py = cy * H + Math.sin(angle) * rad * 0.6;
        const r = 1.1 + (k % 2) * 0.7;
        nightCtx.fillStyle = k % 3 === 0 ? 'rgba(255, 224, 130, 0.85)' : 'rgba(255, 190, 92, 0.65)';
        nightCtx.beginPath();
        nightCtx.arc(px, py, r, 0, Math.PI * 2);
        nightCtx.fill();
      }
    });
  };

  // North America
  drawLandmass(
    [
      [0.09, 0.22], [0.16, 0.16], [0.27, 0.18], [0.33, 0.26],
      [0.31, 0.35], [0.26, 0.43], [0.23, 0.49], [0.19, 0.45],
      [0.14, 0.37], [0.11, 0.29],
    ],
    '#2f6e3f',
    '#6c8c49',
    [[0.26, 0.32], [0.21, 0.36], [0.16, 0.34]]
  );

  // South America
  drawLandmass(
    [
      [0.25, 0.51], [0.32, 0.54], [0.37, 0.61], [0.34, 0.72],
      [0.29, 0.84], [0.26, 0.81], [0.24, 0.67], [0.23, 0.57],
    ],
    '#246b3a',
    '#4d8b46',
    [[0.33, 0.68], [0.29, 0.75]]
  );

  // Greenland
  drawLandmass(
    [
      [0.35, 0.11], [0.43, 0.1], [0.45, 0.18], [0.39, 0.22], [0.35, 0.17],
    ],
    '#d8e5ee',
    '#c7d8e4',
    []
  );

  // Europe + Asia (Eurasia)
  drawLandmass(
    [
      [0.47, 0.22], [0.54, 0.16], [0.68, 0.15], [0.84, 0.18],
      [0.91, 0.25], [0.87, 0.36], [0.82, 0.46], [0.78, 0.5],
      [0.73, 0.45], [0.68, 0.49], [0.64, 0.42], [0.57, 0.39],
      [0.52, 0.35], [0.46, 0.32],
    ],
    '#346b3c',
    '#9a8f5a',
    [[0.51, 0.28], [0.58, 0.27], [0.71, 0.42], [0.82, 0.36], [0.86, 0.34], [0.78, 0.46]]
  );

  // Africa
  drawLandmass(
    [
      [0.46, 0.38], [0.55, 0.38], [0.61, 0.45], [0.63, 0.54],
      [0.59, 0.67], [0.54, 0.76], [0.5, 0.73], [0.48, 0.59],
      [0.43, 0.5], [0.43, 0.43],
    ],
    '#b89a5c',
    '#4a7a3e',
    [[0.55, 0.41], [0.54, 0.72]]
  );

  // Southeast Asia / Maritime Islands
  drawLandmass(
    [
      [0.77, 0.54], [0.84, 0.55], [0.87, 0.59], [0.79, 0.59],
    ],
    '#256d3c',
    '#3d854b',
    [[0.81, 0.57]]
  );

  // Australia
  drawLandmass(
    [
      [0.8, 0.64], [0.89, 0.64], [0.92, 0.72], [0.88, 0.78], [0.8, 0.75], [0.78, 0.69],
    ],
    '#b87846',
    '#98673e',
    [[0.89, 0.74]]
  );

  // Polar ice caps (Arctic & Antarctica)
  dayCtx.fillStyle = '#e6f0f7';
  dayCtx.fillRect(0, 0, W, 28);
  dayCtx.fillRect(0, H - 34, W, 34);
  roughCtx.fillStyle = 'rgb(190, 190, 190)';
  roughCtx.fillRect(0, 0, W, 28);
  roughCtx.fillRect(0, H - 34, W, 34);

  // Sahara & desert warm tint patches
  const desertPatch = (x: number, y: number, rx: number, ry: number) => {
    const g = dayCtx.createRadialGradient(x * W, y * H, 4, x * W, y * H, rx * W);
    g.addColorStop(0, 'rgba(205, 173, 112, 0.78)');
    g.addColorStop(1, 'rgba(205, 173, 112, 0)');
    dayCtx.fillStyle = g;
    dayCtx.save();
    dayCtx.translate(x * W, y * H);
    dayCtx.scale(1, ry / rx);
    dayCtx.beginPath();
    dayCtx.arc(0, 0, rx * W, 0, Math.PI * 2);
    dayCtx.fill();
    dayCtx.restore();
  };
  desertPatch(0.51, 0.44, 0.08, 0.045);
  desertPatch(0.68, 0.33, 0.08, 0.035);
  desertPatch(0.85, 0.70, 0.05, 0.035);

  // Procedural swirling cloud layer with transparency
  const [cloudCanvas, cloudCtx] = createCanvas(W, H);
  cloudCtx.clearRect(0, 0, W, H);
  for (let i = 0; i < 165; i++) {
    const cx = (Math.abs(Math.sin(i * 19.13 + 0.5) * 43758.5) % 1) * W;
    const cy = 36 + (Math.abs(Math.sin(i * 41.73 + 1.2) * 19384.2) % 1) * (H - 72);
    const rx = 24 + (i % 7) * 16;
    const ry = 8 + (i % 5) * 5;
    const g = cloudCtx.createRadialGradient(cx, cy, 2, cx, cy, rx);
    g.addColorStop(0, 'rgba(255, 255, 255, 0.68)');
    g.addColorStop(0.55, 'rgba(241, 248, 255, 0.34)');
    g.addColorStop(1, 'rgba(255, 255, 255, 0)');
    cloudCtx.save();
    cloudCtx.translate(cx, cy);
    cloudCtx.rotate(((i % 9) - 4) * 0.08);
    cloudCtx.scale(1, ry / rx);
    cloudCtx.fillStyle = g;
    cloudCtx.beginPath();
    cloudCtx.arc(0, 0, rx, 0, Math.PI * 2);
    cloudCtx.fill();
    cloudCtx.restore();
  }

  const dayMap = finalizeColorTexture(dayCanvas, maxAnisotropy);
  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.anisotropy = Math.min(maxAnisotropy, 16);
  roughnessMap.needsUpdate = true;

  const emissiveMap = finalizeColorTexture(nightCanvas, maxAnisotropy);
  const cloudMap = finalizeColorTexture(cloudCanvas, maxAnisotropy);

  return { dayMap, roughnessMap, emissiveMap, cloudMap };
}

/**
 * Photovoltaic Blue Solar Panel Cell Grid Texture
 */
export function createSolarPanelTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512, 256);

  // Deep photovoltaic silicon blue gradient
  const grad = ctx.createLinearGradient(0, 0, 512, 256);
  grad.addColorStop(0, '#0b2c6b');
  grad.addColorStop(0.5, '#13429b');
  grad.addColorStop(1, '#092359');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  // Individual silicon cells with subtle sheen variation
  const cols = 12;
  const rows = 6;
  const cw = 512 / cols;
  const ch = 256 / rows;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const tint = ((r * 7 + c * 13) % 5) * 4;
      ctx.fillStyle = `rgb(${15 + tint}, ${58 + tint * 2}, ${142 + tint * 3})`;
      ctx.fillRect(c * cw + 2, r * ch + 2, cw - 4, ch - 4);

      // Fine silver horizontal collector fingers
      ctx.fillStyle = 'rgba(203, 224, 255, 0.25)';
      ctx.fillRect(c * cw + 2, r * ch + ch * 0.5, cw - 4, 1);
    }
  }

  // Crisp metallic silver busbar grid lines
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 2.5;
  for (let c = 0; c <= cols; c++) {
    ctx.beginPath();
    ctx.moveTo(c * cw, 0);
    ctx.lineTo(c * cw, 256);
    ctx.stroke();
  }
  for (let r = 0; r <= rows; r++) {
    ctx.beginPath();
    ctx.moveTo(0, r * ch);
    ctx.lineTo(512, r * ch);
    ctx.stroke();
  }

  // Outer aluminum frame border
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 504, 248);

  return finalizeColorTexture(canvas, maxAnisotropy);
}

/**
 * Crinkled Gold MLI Foil Texture for Satellite Bus
 */
export function createGoldFoilTexture(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const [canvas, ctx] = createCanvas(256, 256);
  const [bumpCanvas, bumpCtx] = createCanvas(256, 256);

  ctx.fillStyle = '#d4a017';
  ctx.fillRect(0, 0, 256, 256);
  bumpCtx.fillStyle = '#808080';
  bumpCtx.fillRect(0, 0, 256, 256);

  // Faceted crinkled foil triangles
  const step = 32;
  for (let y = 0; y < 256; y += step) {
    for (let x = 0; x < 256; x += step) {
      const seed = Math.abs(Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1;
      const lum = Math.floor(175 + seed * 70);
      ctx.fillStyle = `rgb(${Math.min(255, lum + 35)}, ${Math.floor(lum * 0.8)}, ${Math.floor(lum * 0.18)})`;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + step, y);
      ctx.lineTo(x + step * 0.5, y + step);
      ctx.closePath();
      ctx.fill();

      const bVal = Math.floor(90 + seed * 130);
      bumpCtx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
      bumpCtx.beginPath();
      bumpCtx.moveTo(x, y);
      bumpCtx.lineTo(x + step, y);
      bumpCtx.lineTo(x + step * 0.5, y + step);
      bumpCtx.closePath();
      bumpCtx.fill();
    }
  }

  const map = finalizeColorTexture(canvas, maxAnisotropy, 2, 2);
  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(2, 2);
  bumpMap.needsUpdate = true;

  return { map, bumpMap };
}
