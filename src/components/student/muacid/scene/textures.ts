import * as THREE from 'three';

function createCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

// Deterministic fast PRNG so procedural textures are crisp and consistent across reloads
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function finalizeColorTexture(
  canvas: HTMLCanvasElement,
  maxAnisotropy: number,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = Math.min(16, maxAnisotropy);
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

function finalizeDataTexture(
  canvas: HTMLCanvasElement,
  maxAnisotropy: number,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = Math.min(16, maxAnisotropy);
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Converts a grayscale height canvas into a crisp tangent-space normal map
 * so sunlight carves sharp micro-relief on bricks, limestone, bark, foliage, and terrain.
 */
function buildNormalMapFromHeight(
  heightCanvas: HTMLCanvasElement,
  strength: number,
  maxAnisotropy: number,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const srcCtx = heightCanvas.getContext('2d')!;
  const src = srcCtx.getImageData(0, 0, w, h).data;

  const [outCanvas, outCtx] = createCanvas(w, h);
  const outImg = outCtx.createImageData(w, h);
  const dst = outImg.data;

  const sample = (x: number, y: number) => {
    const wx = ((x % w) + w) % w;
    const wy = ((y % h) + h) % h;
    return src[(wy * w + wx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const hL = sample(x - 1, y);
      const hR = sample(x + 1, y);
      const hU = sample(x, y - 1);
      const hD = sample(x, y + 1);

      const dx = (hL - hR) * strength;
      const dy = (hU - hD) * strength;
      const dz = 1.0;
      const invLen = 1 / Math.hypot(dx, dy, dz);

      const idx = (y * w + x) * 4;
      dst[idx] = Math.round((dx * invLen * 0.5 + 0.5) * 255);
      dst[idx + 1] = Math.round((dy * invLen * 0.5 + 0.5) * 255);
      dst[idx + 2] = Math.round((dz * invLen * 0.5 + 0.5) * 255);
      dst[idx + 3] = 255;
    }
  }
  outCtx.putImageData(outImg, 0, 0);
  return finalizeDataTexture(outCanvas, maxAnisotropy, repeatX, repeatY);
}

export interface ProceduralTextureSet {
  terrainGrass: THREE.CanvasTexture;
  terrainNormal: THREE.CanvasTexture;
  treeBark: THREE.CanvasTexture;
  barkNormal: THREE.CanvasTexture;
  foliageDetail: THREE.CanvasTexture;
  foliageNormal: THREE.CanvasTexture;
  limestoneClean: THREE.CanvasTexture;
  limestoneDamaged: THREE.CanvasTexture;
  stoneNormal: THREE.CanvasTexture;
  stoneDamagedNormal: THREE.CanvasTexture;
  steelClean: THREE.CanvasTexture;
  steelRusted: THREE.CanvasTexture;
  factoryBrick: THREE.CanvasTexture;
  brickNormal: THREE.CanvasTexture;
  factoryConcrete: THREE.CanvasTexture;
  softParticle: THREE.CanvasTexture;
  dispose: () => void;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureSet {
  const rand = mulberry32(842025);

  // 1. Crisp 1024x1024 Terrain Grass & Micro-soil Texture + Normal Map
  const [grassC, grassCtx] = createCanvas(1024, 1024);
  grassCtx.fillStyle = '#e4ece0';
  grassCtx.fillRect(0, 0, 1024, 1024);

  const [grassH, grassHCtx] = createCanvas(512, 512);
  grassHCtx.fillStyle = '#808080';
  grassHCtx.fillRect(0, 0, 512, 512);

  // Subtle organic turf patches for richer ground tonal variation
  for (let i = 0; i < 420; i++) {
    const x = rand() * 1024;
    const y = rand() * 1024;
    const r = 14 + rand() * 38;
    const shade = 200 + Math.floor(rand() * 48);
    grassCtx.fillStyle = `rgba(${shade - 10}, ${shade}, ${shade - 14}, 0.22)`;
    grassCtx.beginPath();
    grassCtx.arc(x, y, r, 0, Math.PI * 2);
    grassCtx.fill();
  }

  // Crisp grass tufts and blades
  for (let i = 0; i < 18000; i++) {
    const x = rand() * 1024;
    const y = rand() * 1024;
    const len = 4 + rand() * 10;
    const lean = (rand() - 0.5) * 5;
    const shade = 175 + Math.floor(rand() * 78);
    grassCtx.strokeStyle = `rgba(${shade - 14}, ${shade}, ${shade - 20}, 0.68)`;
    grassCtx.lineWidth = 1.2 + rand() * 1.4;
    grassCtx.beginPath();
    grassCtx.moveTo(x, y);
    grassCtx.lineTo(x + lean, y - len);
    grassCtx.stroke();

    if (i < 9000) {
      const hx = x * 0.5;
      const hy = y * 0.5;
      const g = 65 + Math.floor(rand() * 175);
      grassHCtx.strokeStyle = `rgba(${g}, ${g}, ${g}, 0.72)`;
      grassHCtx.lineWidth = 1.4;
      grassHCtx.beginPath();
      grassHCtx.moveTo(hx, hy);
      grassHCtx.lineTo(hx + lean * 0.5, hy - len * 0.5);
      grassHCtx.stroke();
    }
  }
  const terrainGrass = finalizeColorTexture(grassC, maxAnisotropy, 14, 14);
  const terrainNormal = buildNormalMapFromHeight(grassH, 1.8, maxAnisotropy, 14, 14);

  // 2. Crisp Furrowed Tree Bark Texture + Normal Map
  const [barkC, barkCtx] = createCanvas(512, 512);
  const [barkH, barkHCtx] = createCanvas(512, 512);
  barkCtx.fillStyle = '#c8bcb0';
  barkCtx.fillRect(0, 0, 512, 512);
  barkHCtx.fillStyle = '#909090';
  barkHCtx.fillRect(0, 0, 512, 512);

  for (let x = 0; x < 512; x += 4) {
    const v = 148 + Math.floor(rand() * 68);
    barkCtx.fillStyle = `rgba(${v}, ${v - 10}, ${v - 20}, 0.68)`;
    barkCtx.fillRect(x, 0, 3, 512);
    const hv = 100 + Math.floor(rand() * 115);
    barkHCtx.fillStyle = `rgb(${hv}, ${hv}, ${hv})`;
    barkHCtx.fillRect(x, 0, 3, 512);
  }
  for (let i = 0; i < 1200; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const w = 2 + rand() * 4;
    const h = 18 + rand() * 62;
    const dark = 52 + Math.floor(rand() * 65);
    barkCtx.fillStyle = `rgba(${dark}, ${dark - 8}, ${dark - 14}, 0.72)`;
    barkCtx.fillRect(x, y, w, h);

    barkHCtx.fillStyle = `rgba(28, 28, 28, 0.75)`;
    barkHCtx.fillRect(x, y, w, h);
  }
  const treeBark = finalizeColorTexture(barkC, maxAnisotropy, 2, 3);
  const barkNormal = buildNormalMapFromHeight(barkH, 2.8, maxAnisotropy, 2, 3);

  // 3. Crisp Botanical Foliage Needle/Leaf Texture + Normal Map (1024x1024)
  const [leafC, leafCtx] = createCanvas(1024, 1024);
  leafCtx.fillStyle = '#d4dcd1';
  leafCtx.fillRect(0, 0, 1024, 1024);

  const [leafH, leafHCtx] = createCanvas(512, 512);
  leafHCtx.fillStyle = '#6c6c6c';
  leafHCtx.fillRect(0, 0, 512, 512);

  // Dark interior shadow crevices between leaf clusters for crisp depth
  for (let i = 0; i < 1800; i++) {
    const cx = rand() * 1024;
    const cy = rand() * 1024;
    const r = 6 + rand() * 16;
    leafCtx.fillStyle = `rgba(92, 108, 88, 0.34)`;
    leafCtx.beginPath();
    leafCtx.arc(cx, cy, r, 0, Math.PI * 2);
    leafCtx.fill();
  }

  // Crisp leaf/needle strokes
  for (let i = 0; i < 12000; i++) {
    const cx = rand() * 1024;
    const cy = rand() * 1024;
    const angle = rand() * Math.PI * 2;
    const len = 8 + rand() * 15;
    const bright = 165 + Math.floor(rand() * 90);
    leafCtx.strokeStyle = `rgba(${bright - 14}, ${bright}, ${bright - 18}, 0.84)`;
    leafCtx.lineWidth = 2.4;
    leafCtx.beginPath();
    leafCtx.moveTo(cx, cy);
    leafCtx.lineTo(cx + Math.cos(angle) * len, cy + Math.sin(angle) * len);
    leafCtx.stroke();

    if (i < 7000) {
      const hx = cx * 0.5;
      const hy = cy * 0.5;
      const bVal = 70 + Math.floor(rand() * 185);
      leafHCtx.strokeStyle = `rgba(${bVal}, ${bVal}, ${bVal}, 0.8)`;
      leafHCtx.lineWidth = 2.2;
      leafHCtx.beginPath();
      leafHCtx.moveTo(hx, hy);
      leafHCtx.lineTo(hx + Math.cos(angle) * len * 0.5, hy + Math.sin(angle) * len * 0.5);
      leafHCtx.stroke();
    }
  }
  const foliageDetail = finalizeColorTexture(leafC, maxAnisotropy, 3, 3);
  const foliageNormal = buildNormalMapFromHeight(leafH, 2.4, maxAnisotropy, 3, 3);

  // 4. Clean Limestone (CaCO3) 1024x1024 + Crisp Ashlar Normal Map
  const [stoneCleanC, stoneCleanCtx] = createCanvas(1024, 1024);
  const [stoneCleanH, stoneCleanHCtx] = createCanvas(512, 512);
  stoneCleanCtx.fillStyle = '#f2ece0';
  stoneCleanCtx.fillRect(0, 0, 1024, 1024);
  stoneCleanHCtx.fillStyle = '#c8c8c8';
  stoneCleanHCtx.fillRect(0, 0, 512, 512);

  // Subtle mineral speckles
  for (let i = 0; i < 6500; i++) {
    const x = rand() * 1024;
    const y = rand() * 1024;
    const w = 3 + rand() * 12;
    const h = 2 + rand() * 8;
    const v = 212 + Math.floor(rand() * 40);
    stoneCleanCtx.fillStyle = `rgba(${v}, ${v - 5}, ${v - 14}, 0.42)`;
    stoneCleanCtx.fillRect(x, y, w, h);
  }
  // Crisp ashlar stone block joints
  stoneCleanCtx.strokeStyle = 'rgba(115, 104, 88, 0.52)';
  stoneCleanCtx.lineWidth = 3.5;
  stoneCleanHCtx.strokeStyle = '#383838';
  stoneCleanHCtx.lineWidth = 3;

  for (let y = 128; y < 1024; y += 128) {
    stoneCleanCtx.beginPath();
    stoneCleanCtx.moveTo(0, y);
    stoneCleanCtx.lineTo(1024, y);
    stoneCleanCtx.stroke();

    stoneCleanHCtx.beginPath();
    stoneCleanHCtx.moveTo(0, y * 0.5);
    stoneCleanHCtx.lineTo(512, y * 0.5);
    stoneCleanHCtx.stroke();
  }
  for (let row = 0; row < 8; row++) {
    const offset = (row % 2) * 128;
    for (let x = offset; x < 1024; x += 256) {
      stoneCleanCtx.beginPath();
      stoneCleanCtx.moveTo(x, row * 128);
      stoneCleanCtx.lineTo(x, (row + 1) * 128);
      stoneCleanCtx.stroke();

      stoneCleanHCtx.beginPath();
      stoneCleanHCtx.moveTo(x * 0.5, row * 64);
      stoneCleanHCtx.lineTo(x * 0.5, (row + 1) * 64);
      stoneCleanHCtx.stroke();
    }
  }
  const limestoneClean = finalizeColorTexture(stoneCleanC, maxAnisotropy, 2, 2);
  const stoneNormal = buildNormalMapFromHeight(stoneCleanH, 2.2, maxAnisotropy, 2, 2);

  // 5. Corroded / Acid-weathered Limestone 1024x1024 + Pitted Normal Map
  const [stoneDmgC, stoneDmgCtx] = createCanvas(1024, 1024);
  const [stoneDmgH, stoneDmgHCtx] = createCanvas(512, 512);
  stoneDmgCtx.drawImage(stoneCleanC, 0, 0);
  stoneDmgHCtx.drawImage(stoneCleanH, 0, 0);

  for (let i = 0; i < 2400; i++) {
    const x = rand() * 1024;
    const y = rand() * 1024;
    const r = 3 + rand() * 20;
    const dark = 50 + Math.floor(rand() * 68);
    stoneDmgCtx.fillStyle = `rgba(${dark}, ${dark - 6}, ${dark - 14}, 0.62)`;
    stoneDmgCtx.beginPath();
    stoneDmgCtx.arc(x, y, r, 0, Math.PI * 2);
    stoneDmgCtx.fill();

    stoneDmgHCtx.fillStyle = `rgba(30, 30, 30, 0.72)`;
    stoneDmgHCtx.beginPath();
    stoneDmgHCtx.arc(x * 0.5, y * 0.5, r * 0.5, 0, Math.PI * 2);
    stoneDmgHCtx.fill();
  }
  // Vertical acid runoff erosion streaks
  for (let i = 0; i < 190; i++) {
    const x = rand() * 1024;
    const y = rand() * 520;
    const h = 90 + rand() * 420;
    const w = 4 + rand() * 10;
    const grad = stoneDmgCtx.createLinearGradient(x, y, x, y + h);
    grad.addColorStop(0, 'rgba(38, 32, 26, 0.82)');
    grad.addColorStop(1, 'rgba(38, 32, 26, 0)');
    stoneDmgCtx.fillStyle = grad;
    stoneDmgCtx.fillRect(x, y, w, h);
  }
  const limestoneDamaged = finalizeColorTexture(stoneDmgC, maxAnisotropy, 2, 2);
  const stoneDamagedNormal = buildNormalMapFromHeight(stoneDmgH, 4.2, maxAnisotropy, 2, 2);

  // 6. Clean Brushed Steel 512x512
  const [steelCleanC, steelCleanCtx] = createCanvas(512, 512);
  steelCleanCtx.fillStyle = '#c8d4e3';
  steelCleanCtx.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 2) {
    const shade = 175 + Math.floor(rand() * 55);
    steelCleanCtx.fillStyle = `rgba(${shade}, ${shade + 8}, ${shade + 18}, 0.52)`;
    steelCleanCtx.fillRect(0, y, 512, 1.6);
  }
  // Subtle structural rivet lines
  steelCleanCtx.strokeStyle = 'rgba(71, 85, 105, 0.45)';
  steelCleanCtx.lineWidth = 2;
  for (let x = 128; x < 512; x += 128) {
    steelCleanCtx.beginPath();
    steelCleanCtx.moveTo(x, 0);
    steelCleanCtx.lineTo(x, 512);
    steelCleanCtx.stroke();
  }
  const steelClean = finalizeColorTexture(steelCleanC, maxAnisotropy, 2, 2);

  // 7. Vivid Rusted Steel 512x512
  const [steelRustC, steelRustCtx] = createCanvas(512, 512);
  steelRustCtx.drawImage(steelCleanC, 0, 0);
  const rustPalette = ['#9a3412', '#7c2d12', '#c2410c', '#631d0c', '#d95b1e'];
  for (let i = 0; i < 2000; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const r = 2 + rand() * 15;
    steelRustCtx.fillStyle = rustPalette[i % rustPalette.length];
    steelRustCtx.globalAlpha = 0.35 + rand() * 0.52;
    steelRustCtx.beginPath();
    steelRustCtx.arc(x, y, r, 0, Math.PI * 2);
    steelRustCtx.fill();
  }
  steelRustCtx.globalAlpha = 1;
  const steelRusted = finalizeColorTexture(steelRustC, maxAnisotropy, 2, 2);

  // 8. Crisp Terracotta Factory Brick 1024x1024 + Mortar Normal Map
  const [brickC, brickCtx] = createCanvas(1024, 1024);
  const [brickH, brickHCtx] = createCanvas(512, 512);
  // Crisp mortar background
  brickCtx.fillStyle = '#cfc7bc';
  brickCtx.fillRect(0, 0, 1024, 1024);
  brickHCtx.fillStyle = '#323232';
  brickHCtx.fillRect(0, 0, 512, 512);

  const brickHpx = 32;
  const brickWpx = 64;
  for (let row = 0; row < 32; row++) {
    const offset = (row % 2) * (brickWpx / 2);
    for (let col = -1; col < 17; col++) {
      const shade = Math.floor((rand() - 0.5) * 38);
      const r = THREE.MathUtils.clamp(178 + shade, 115, 220);
      const g = THREE.MathUtils.clamp(78 + Math.floor(shade * 0.55), 45, 118);
      const b = THREE.MathUtils.clamp(56 + Math.floor(shade * 0.45), 32, 90);
      brickCtx.fillStyle = `rgb(${r}, ${g}, ${b})`;
      brickCtx.fillRect(col * brickWpx + offset + 3, row * brickHpx + 3, brickWpx - 6, brickHpx - 6);

      // Subtle brick top highlight for crispness
      brickCtx.fillStyle = 'rgba(255, 228, 204, 0.14)';
      brickCtx.fillRect(col * brickWpx + offset + 3, row * brickHpx + 3, brickWpx - 6, 4);

      const bv = 185 + Math.floor(rand() * 55);
      brickHCtx.fillStyle = `rgb(${bv}, ${bv}, ${bv})`;
      brickHCtx.fillRect(
        (col * brickWpx + offset + 3) * 0.5,
        (row * brickHpx + 3) * 0.5,
        (brickWpx - 6) * 0.5,
        (brickHpx - 6) * 0.5
      );
    }
  }
  const factoryBrick = finalizeColorTexture(brickC, maxAnisotropy, 2, 2);
  const brickNormal = buildNormalMapFromHeight(brickH, 3.0, maxAnisotropy, 2, 2);

  // 9. Crisp Industrial Concrete 512x512 with Expansion Joints
  const [concC, concCtx] = createCanvas(512, 512);
  concCtx.fillStyle = '#d8e0ea';
  concCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 4000; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const v = 175 + Math.floor(rand() * 62);
    concCtx.fillStyle = `rgba(${v}, ${v + 4}, ${v + 10}, 0.42)`;
    concCtx.fillRect(x, y, 2.5, 2.5);
  }
  concCtx.strokeStyle = 'rgba(100, 116, 139, 0.36)';
  concCtx.lineWidth = 2;
  for (let p = 128; p < 512; p += 128) {
    concCtx.beginPath();
    concCtx.moveTo(p, 0);
    concCtx.lineTo(p, 512);
    concCtx.stroke();
    concCtx.beginPath();
    concCtx.moveTo(0, p);
    concCtx.lineTo(512, p);
    concCtx.stroke();
  }
  const factoryConcrete = finalizeColorTexture(concC, maxAnisotropy, 2, 2);

  // 10. Soft radial particle sprite
  const [partC, partCtx] = createCanvas(128, 128);
  const rad = partCtx.createRadialGradient(64, 64, 4, 64, 64, 62);
  rad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  rad.addColorStop(0.32, 'rgba(255, 255, 255, 0.85)');
  rad.addColorStop(0.68, 'rgba(255, 255, 255, 0.25)');
  rad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  partCtx.fillStyle = rad;
  partCtx.fillRect(0, 0, 128, 128);
  const softParticle = finalizeColorTexture(partC, maxAnisotropy, 1, 1);

  return {
    terrainGrass,
    terrainNormal,
    treeBark,
    barkNormal,
    foliageDetail,
    foliageNormal,
    limestoneClean,
    limestoneDamaged,
    stoneNormal,
    stoneDamagedNormal,
    steelClean,
    steelRusted,
    factoryBrick,
    brickNormal,
    factoryConcrete,
    softParticle,
    dispose: () => {
      terrainGrass.dispose();
      terrainNormal.dispose();
      treeBark.dispose();
      barkNormal.dispose();
      foliageDetail.dispose();
      foliageNormal.dispose();
      limestoneClean.dispose();
      limestoneDamaged.dispose();
      stoneNormal.dispose();
      stoneDamagedNormal.dispose();
      steelClean.dispose();
      steelRusted.dispose();
      factoryBrick.dispose();
      brickNormal.dispose();
      factoryConcrete.dispose();
      softParticle.dispose();
    },
  };
}
