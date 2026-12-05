/**
 * NaCl3D.ts — Mô hình 3D thí nghiệm Natri + Clo → Muối ăn
 * (2Na + Cl₂ → 2NaCl) của OpenLab 3D (Three.js, PBR).
 *
 * Bám sát Hình 18.3 SGK Kết nối tri thức + 2 video YouTube (giảng viên
 * khoa Hóa ĐH Sài Gòn; Kết nối tri thức) + 2 video TikTok:
 *  - Lọ natri: lọ thủy tinh miệng rộng, natri ngâm trong dầu (chỉ ghi
 *    "ngâm trong dầu" — video không nêu tên dầu), nhãn "Na".
 *  - Bình khí clo: bình nón Erlenmeyer 250 ml, khí clo vàng lục đậm
 *    dần xuống đáy, nhãn "Cl₂" dán sát cổ bình, vạch chia 100–250 mL;
 *    lúc chưa làm đậy nút thủy tinh mài hình giọt nước, khi đưa natri
 *    vào đậy ngay bằng nút cao su có thìa sắt xuyên qua, khi đưa dây
 *    sắt vào đậy lại bằng nút bần gốc.
 *  - Muỗng đốt / thìa sắt: lòng thìa đựng mẩu natri, cán dài đưa vào bình.
 *  - Kẹp gắp kim loại dài: kẹp giữ vật nóng ở khoảng cách an toàn.
 *  - Dao cắt natri: natri mềm, cắt được bằng dao.
 *  - Tủ hút: đặt mặc định trong phòng (như ổ điện âm sàn), tắt sẵn;
 *    bật: quạt hút chạy + đèn trong tủ sáng.
 *  - Đĩa thủy tinh (mặt kính đồng hồ) đã có sẵn — dùng lại, không làm mới.
 *  - Đèn cồn đã có sẵn (OL3D-EQP-ALC-0001) — nguồn đốt chuẩn, dùng lại.
 *
 * Mỗi món mới làm đúng nguyên lý hoạt động thật để dùng lại cho thí
 * nghiệm khác (tủ hút dùng cho mọi thí nghiệm sinh khí độc; kẹp gắp
 * dùng cho mọi thao tác cầm vật nóng; muỗng đốt dùng cho mọi thí nghiệm
 * đốt chất rắn trong bình khí; nút cao su có thìa sắt dùng cho các thí
 * nghiệm cần đậy kín nhanh).
 */

import * as THREE from 'three';
import type { SceneInstance } from '../domain/types';
import { buildFeClFlaskVisuals } from './FeCl3D';

/* ------------------------------------------------------------------ */
/* Nhãn CanvasTexture (mẫu lọ hóa chất hiện có)                        */
/* ------------------------------------------------------------------ */

function createNaClLabelTexture(opts: {
  title: string;
  formula: string;
  lines: string[];
  accent: string;
}): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 320;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Không tạo được context 2D cho nhãn NaCl');
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, 512, 320);
  // Dải màu nhấn trên cùng.
  ctx.fillStyle = opts.accent;
  ctx.fillRect(0, 0, 512, 54);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 30px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(opts.title.toUpperCase(), 256, 28);
  // Công thức lớn ở giữa.
  ctx.fillStyle = '#0F172A';
  ctx.font = 'bold 84px Arial, sans-serif';
  ctx.fillText(opts.formula, 256, 130);
  // Các dòng ghi chú.
  ctx.font = 'bold 26px Arial, sans-serif';
  ctx.fillStyle = '#334155';
  opts.lines.forEach((line, i) => {
    ctx.fillText(line, 256, 215 + i * 36);
  });
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

/* ------------------------------------------------------------------ */
/* Vật liệu dùng chung                                                 */
/* ------------------------------------------------------------------ */

function clearGlassMat(opacity = 0.25): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color: 0xcbe0f5,
    transparent: true,
    opacity,
    roughness: 0.03,
    metalness: 0.02,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    envMapIntensity: 1.8,
    depthWrite: false,
    side: THREE.FrontSide,
  });
}

const steelMat = new THREE.MeshStandardMaterial({
  color: 0xb8c2cc,
  metalness: 0.9,
  roughness: 0.28,
  envMapIntensity: 1.4,
});

const sodiumMetalMat = new THREE.MeshPhysicalMaterial({
  color: 0xcbd5e1,
  metalness: 0.78,
  roughness: 0.24,
  clearcoat: 0.78,
  clearcoatRoughness: 0.14,
  envMapIntensity: 1.45,
});

const sodiumJarPlasticMat = new THREE.MeshStandardMaterial({
  color: 0xf4f6f8,
  roughness: 0.36,
  metalness: 0.02,
  transparent: false,
  opacity: 1.0,
  depthWrite: true,
  side: THREE.DoubleSide,
});

const sodiumJarThreadMat = new THREE.MeshStandardMaterial({
  color: 0xe6ebf0,
  roughness: 0.42,
  metalness: 0.02,
  transparent: false,
  opacity: 1.0,
  depthWrite: true,
  side: THREE.DoubleSide,
});

/** Natri thật: thân khối xỉn xám do oxi hóa ngoài không khí. */
const sodiumOxidizedMat = new THREE.MeshStandardMaterial({
  color: 0x9aa0a6,
  metalness: 0.6,
  roughness: 0.65,
  envMapIntensity: 0.9,
});

/** Natri thật: mặt cắt mới sáng bóng màu bạc (vừa cắt bằng dao). */
const sodiumFreshCutMat = new THREE.MeshStandardMaterial({
  color: 0xf2f5f7,
  metalness: 0.95,
  roughness: 0.08,
  envMapIntensity: 1.6,
});

/** Vết dao trên mặt cắt mới của natri (rãnh xám đậm song song). */
const sodiumKnifeMarkMat = new THREE.MeshStandardMaterial({
  color: 0xb8c2cc,
  metalness: 0.9,
  roughness: 0.3,
});

const corkMat = new THREE.MeshStandardMaterial({
  color: 0xc89b6a,
  roughness: 1.0,
  metalness: 0.0,
});

const rubberMat = new THREE.MeshStandardMaterial({
  color: 0x3f3a36,
  roughness: 0.95,
  metalness: 0.0,
});

function tagRuntime(group: THREE.Group, kind: string): void {
  group.userData.__naClRuntime = { kind };
}

/* ------------------------------------------------------------------ */
/* 1. Lọ natri — lọ thủy tinh miệng rộng, natri ngâm trong dầu        */
/* ------------------------------------------------------------------ */

export function buildSodiumBottleModel(): THREE.Group {
  const root = new THREE.Group();
  root.name = 'chemical-bottle-na-metal';
  tagRuntime(root, 'sodium-bottle');

  // Thân & cổ lọ nhựa trắng đục có ĐỘ DÀY THÀNH VẬT LÍ thực tế (LatheGeometry khép kín:
  // thành ngoài → vai lọ → cổ ren → vành miệng bo tròn → thành trong → đáy trong).
  const bottleProfile: THREE.Vector2[] = [
    new THREE.Vector2(0.0, 0.001),
    new THREE.Vector2(0.0332, 0.001),
    new THREE.Vector2(0.035, 0.003),
    new THREE.Vector2(0.035, 0.088),
    new THREE.Vector2(0.0338, 0.093),
    new THREE.Vector2(0.0315, 0.097),
    new THREE.Vector2(0.0315, 0.114),
    // Vành miệng bo tròn dày ~5,5 mm
    new THREE.Vector2(0.0326, 0.1152),
    new THREE.Vector2(0.0328, 0.1172),
    new THREE.Vector2(0.032, 0.1188),
    new THREE.Vector2(0.0304, 0.1194),
    new THREE.Vector2(0.0286, 0.1194),
    new THREE.Vector2(0.0273, 0.1186),
    new THREE.Vector2(0.0268, 0.117),
    // Thành trong xuống lòng lọ (rộng hơn miệng một chút, tách hẳn với lớp dầu)
    new THREE.Vector2(0.0268, 0.097),
    new THREE.Vector2(0.03, 0.089),
    new THREE.Vector2(0.03, 0.008),
    new THREE.Vector2(0.0, 0.008),
  ];
  const bodyGeo = new THREE.LatheGeometry(bottleProfile, 48);
  bodyGeo.computeVertexNormals();
  const body = new THREE.Mesh(bodyGeo, sodiumJarPlasticMat);
  body.name = 'na_bottle_body';
  root.add(body);

  // Vòng ren xoắn quanh cổ lọ (rõ ràng khi mở nắp nhìn từ trên xuống/chéo góc).
  const threadPts: THREE.Vector3[] = [];
  const threadTurns = 2.4;
  const threadSegs = 64;
  for (let i = 0; i <= threadSegs; i++) {
    const t = i / threadSegs;
    const ang = t * Math.PI * 2 * threadTurns;
    const y = 0.099 + t * 0.0135;
    threadPts.push(
      new THREE.Vector3(Math.cos(ang) * 0.0316, y, Math.sin(ang) * 0.0316),
    );
  }
  const threadCurve = new THREE.CatmullRomCurve3(threadPts);
  const threadGeo = new THREE.TubeGeometry(threadCurve, 72, 0.00125, 8, false);
  const threadMesh = new THREE.Mesh(threadGeo, sodiumJarThreadMat);
  threadMesh.name = 'na_neck_threads';
  root.add(threadMesh);

  // Vành gờ vai cổ trên (tăng cảm giác miệng lọ dày dặn khi nhìn từ trên xuống).
  const innerRimGeo = new THREE.TorusGeometry(0.0297, 0.0024, 12, 48);
  const innerRim = new THREE.Mesh(innerRimGeo, sodiumJarPlasticMat);
  innerRim.name = 'na_mouth_rim';
  innerRim.rotation.x = Math.PI / 2;
  innerRim.position.y = 0.1176;
  root.add(innerRim);

  // Lớp dầu hỏa vàng nhạt nằm gọn trong lòng lọ (bán kính 2,82 cm < thành trong 3,00 cm,
  // đáy cách đáy trong 2 mm → tuyệt đối không z-fighting với thành lọ).
  const oilGeo = new THREE.CylinderGeometry(0.0282, 0.0282, 0.066, 36);
  const oil = new THREE.Mesh(
    oilGeo,
    new THREE.MeshPhysicalMaterial({
      color: 0xd9b24c,
      transparent: true,
      opacity: 0.58,
      roughness: 0.12,
      clearcoat: 0.85,
      clearcoatRoughness: 0.08,
      depthWrite: false,
    }),
  );
  oil.name = 'na_oil';
  oil.position.y = 0.044;
  oil.renderOrder = 2;
  root.add(oil);

  // Mặt thoáng dầu hỏa óng ánh nhìn rõ khi mở nắp từ trên xuống.
  const oilSurfaceGeo = new THREE.CircleGeometry(0.0281, 36);
  oilSurfaceGeo.rotateX(-Math.PI / 2);
  const oilSurface = new THREE.Mesh(
    oilSurfaceGeo,
    new THREE.MeshPhysicalMaterial({
      color: 0xeed078,
      transparent: true,
      opacity: 0.48,
      roughness: 0.06,
      clearcoat: 1.0,
      envMapIntensity: 1.5,
      depthWrite: false,
    }),
  );
  oilSurface.name = 'na_oil_surface';
  oilSurface.position.y = 0.0772;
  oilSurface.renderOrder = 3;
  root.add(oilSurface);

  // 3 mẩu kim loại Natri (Na) ngâm gọn trong dầu (r <= 1,5 cm, nằm dưới mặt dầu 0,0772 m).
  const chunkDefs: {
    pos: [number, number, number];
    scale: [number, number, number];
    rot: [number, number, number];
  }[] = [
    { pos: [-0.01, 0.067, 0.005], scale: [1.05, 0.72, 0.92], rot: [0.3, 0.7, 0.1] },
    { pos: [0.009, 0.065, -0.007], scale: [0.88, 0.8, 1.05], rot: [-0.2, 1.4, -0.3] },
    { pos: [0.001, 0.069, 0.01], scale: [0.95, 0.68, 0.88], rot: [0.5, 2.1, 0.2] },
  ];
  chunkDefs.forEach((def, i) => {
    const chunk = new THREE.Group();
    chunk.name = `na_chunk_${i}`;
    chunk.position.set(...def.pos);
    chunk.rotation.set(...def.rot);
    const cBodyGeo = new THREE.DodecahedronGeometry(0.0082, 0);
    const cBody = new THREE.Mesh(cBodyGeo, sodiumOxidizedMat);
    cBody.name = `na_chunk_${i}_body`;
    cBody.scale.set(...def.scale);
    chunk.add(cBody);
    const faceGeo = new THREE.BoxGeometry(0.0115, 0.0011, 0.0095);
    const face = new THREE.Mesh(faceGeo, sodiumFreshCutMat);
    face.name = `na_chunk_${i}_cut_face`;
    face.position.set(0.001, 0.0068, 0.0018);
    face.rotation.set(-0.25, 0.3, 0.1);
    chunk.add(face);
    for (let g = 0; g < 3; g++) {
      const groove = new THREE.Mesh(
        new THREE.BoxGeometry(0.0105, 0.0004, 0.001),
        sodiumKnifeMarkMat,
      );
      groove.name = `na_chunk_${i}_knife_mark_${g}`;
      groove.position.set(0.001, 0.0074, -0.0013 + g * 0.003);
      groove.rotation.set(-0.25, 0.3, 0.1);
      chunk.add(groove);
    }
    root.add(chunk);
  });

  // Vòng sáng gợi ý gắp mẫu trên miệng lọ (ẩn mặc định, bật sáng khi kéo kẹp gắp vào vùng gắp).
  const pickupRingGeo = new THREE.RingGeometry(0.03, 0.044, 40);
  pickupRingGeo.rotateX(-Math.PI / 2);
  const pickupRingMat = new THREE.MeshBasicMaterial({
    color: 0x22c55e,
    transparent: true,
    opacity: 0.9,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const pickupRing = new THREE.Mesh(pickupRingGeo, pickupRingMat);
  pickupRing.name = 'na_pickup_ring';
  pickupRing.position.y = 0.1208;
  pickupRing.visible = false;
  pickupRing.userData.nonPickable = true;
  root.add(pickupRing);

  // Nắp vặn nhựa đen (nhấp để mở/đóng — userData để viewport bắt tap).
  const capGroup = new THREE.Group();
  capGroup.name = 'na_cap';
  const capGeo = new THREE.CylinderGeometry(0.036, 0.036, 0.022, 32);
  const capMat = new THREE.MeshStandardMaterial({
    color: 0x1f2937,
    roughness: 0.55,
    metalness: 0.1,
  });
  const cap = new THREE.Mesh(capGeo, capMat);
  cap.position.y = 0.003;
  capGroup.add(cap);
  // Gân chống trượt quanh nắp.
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const rib = new THREE.Mesh(
      new THREE.BoxGeometry(0.002, 0.019, 0.004),
      capMat,
    );
    rib.position.set(Math.cos(a) * 0.036, 0.003, Math.sin(a) * 0.036);
    rib.rotation.y = -a;
    capGroup.add(rib);
  }
  capGroup.position.set(0, 0.12, 0);
  capGroup.userData.isNaClSodiumCap = true;
  root.add(capGroup);

  // Nhãn quấn quanh thân: "Sodium — Na — Bảo quản trong dầu — Tránh nước".
  const labelTex = createNaClLabelTexture({
    title: 'Sodium',
    formula: 'Na',
    lines: ['Bảo quản trong dầu', 'Tránh nước — Ăn mòn / Cháy'],
    accent: '#64748B',
  });
  const labelGeo = new THREE.CylinderGeometry(
    0.0356,
    0.0356,
    0.055,
    36,
    1,
    true,
    -Math.PI * 0.75,
    Math.PI * 1.5,
  );
  const label = new THREE.Mesh(
    labelGeo,
    new THREE.MeshStandardMaterial({
      map: labelTex,
      roughness: 0.5,
      metalness: 0.0,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
  );
  label.name = 'na_bottle_label';
  label.position.y = 0.048;
  root.add(label);

  return root;
}

/** Hoạt hình nắp lọ natri: mở → nắp trượt sang cạnh lọ, đặt trên bàn. */
export function stepNaClSodiumBottleAnimation(
  obj: THREE.Group,
  inst: SceneInstance,
  dt: number,
): boolean {
  const cap = obj.getObjectByName('na_cap');
  if (!cap) return false;
  const open = Boolean(inst.instanceState.naClSodiumCapOpen);
  const target = open
    ? new THREE.Vector3(0.062, 0.012, 0.025)
    : new THREE.Vector3(0, 0.12, 0);
  const k = Math.min(1, dt * 7);
  cap.position.lerp(target, k);
  if (open) cap.rotation.z = THREE.MathUtils.lerp(cap.rotation.z, 1.35, k);
  else cap.rotation.z = THREE.MathUtils.lerp(cap.rotation.z, 0, k);
  return cap.position.distanceTo(target) > 0.0015;
}

/* ------------------------------------------------------------------ */
/* 2. Bình khí clo — bình nón Erlenmeyer 250 ml, khí vàng lục         */
/* ------------------------------------------------------------------ */

/**
 * Miếng dán trắng nhỏ "Cl₂" dán sát cổ bình (ảnh mẫu: nhãn trắng chữ
 * Cl₂ dán trên cổ thủy tinh mờ, chỉ vừa đủ chữ, không che thân bình).
 */
function createCl2NeckLabelTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Không tạo được context 2D cho nhãn cổ bình Cl₂');
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, 512, 256);
  // Viền xám đậm sắc nét quanh tem nhãn cổ bình.
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 502, 246);
  ctx.fillStyle = '#020617';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'right';
  ctx.font = 'bold 150px Arial, sans-serif';
  ctx.fillText('Cl', 302, 124);
  ctx.textAlign = 'left';
  ctx.font = 'bold 104px Arial, sans-serif';
  ctx.fillText('2', 306, 156);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 16;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Vạch chia thể tích 100–250 mL trên thân nón bằng sơn men trắng sắc nét
 * (tỉ lệ canvas 768×1024 khớp đúng 3:4 cung-chiều-cao của thân bình để
 * chữ và vạch không bị kéo dãn hay mờ).
 */
function createCl2GraduationTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Không tạo được context 2D cho vạch chia bình Cl₂');
  ctx.clearRect(0, 0, 768, 1024);
  ctx.shadowColor = 'rgba(15, 23, 42, 0.45)';
  ctx.shadowBlur = 4;
  ctx.shadowOffsetX = 1;
  ctx.shadowOffsetY = 1;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.96)';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
  ctx.textBaseline = 'middle';
  const marks: Array<{ y: number; label: string | null }> = [
    { y: 928, label: '100' },
    { y: 830, label: null },
    { y: 724, label: '150' },
    { y: 604, label: null },
    { y: 468, label: '200' },
    { y: 304, label: null },
    { y: 96, label: '250' },
  ];
  for (const m of marks) {
    const major = m.label !== null;
    ctx.lineWidth = major ? 8 : 5;
    ctx.beginPath();
    ctx.moveTo(286, m.y);
    ctx.lineTo(major ? 452 : 392, m.y);
    ctx.stroke();
    if (major) {
      ctx.textAlign = 'right';
      ctx.font = 'bold 58px Arial, sans-serif';
      ctx.fillText(m.label as string, 266, m.y);
    }
  }
  ctx.textAlign = 'left';
  ctx.font = 'bold 50px Arial, sans-serif';
  ctx.fillText('250 ml', 476, 198);
  ctx.font = 'bold 30px Arial, sans-serif';
  ctx.fillStyle = 'rgba(248, 250, 252, 0.9)';
  ctx.fillText('APPROX', 480, 252);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 16;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

/** Khí clo vàng lục đậm đặc trưng, đậm dần xuống đáy bình như ảnh mẫu. */
function createCl2GasGradientTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 32;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Không tạo được context 2D cho gradient khí Cl₂');
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, '#BDD410');
  grad.addColorStop(0.5, '#99B804');
  grad.addColorStop(1, '#6C8B00');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 32, 512);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

function coneRadiusAt(y: number): number {
  // Thân nón: y 0,005 → 0,10; bán kính 0,042 (đáy) → 0,017 (cổ).
  const t = THREE.MathUtils.clamp((y - 0.005) / 0.095, 0, 1);
  return 0.042 - t * 0.025;
}

const CL2_STOPPER_CLOSED_POS = new THREE.Vector3(0, 0.104, 0);
const CL2_STOPPER_OPEN_POS = new THREE.Vector3(-0.072, 0.002, 0.012);

export function buildChlorineFlaskModel(): THREE.Group {
  const root = new THREE.Group();
  root.name = 'chlorine-flask-erlenmeyer';
  tagRuntime(root, 'chlorine-flask');

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xf2f8ff,
    transparent: true,
    opacity: 0.15,
    roughness: 0.02,
    metalness: 0.02,
    clearcoat: 1.0,
    clearcoatRoughness: 0.01,
    reflectivity: 0.95,
    envMapIntensity: 2.3,
    depthWrite: false,
    side: THREE.FrontSide,
  });

  // Thân bình nón Erlenmeyer 250 mL tiện liền vách ngoài (không khép đáy bằng
  // quạt tam giác đồng phẳng để tránh tuyệt đối lỗi z-fighting sọc tia ở đáy).
  const coneProfile: Array<[number, number]> = [
    [0.0345, 0.0025],
    [0.0398, 0.0038],
    [0.0426, 0.0075],
    [0.0432, 0.0115],
    [0.0418, 0.017],
    [0.0362, 0.036],
    [0.0286, 0.061],
    [0.0212, 0.086],
    [0.0182, 0.096],
    [0.0170, 0.102],
    [0.0168, 0.106],
  ];
  const coneGeo = new THREE.LatheGeometry(
    coneProfile.map(([r, y]) => new THREE.Vector2(r, y)),
    48,
  );
  const cone = new THREE.Mesh(coneGeo, glassMat);
  cone.name = 'cl2_flask_cone';
  cone.renderOrder = 5;
  root.add(cone);

  // Đĩa thủy tinh dày ở đáy bình (1 mặt tròn duy nhất hướng lên trên, tách khỏi mặt bàn).
  const bottomGeo = new THREE.CircleGeometry(0.0355, 48);
  const bottom = new THREE.Mesh(
    bottomGeo,
    new THREE.MeshPhysicalMaterial({
      color: 0xdbeafe,
      transparent: true,
      opacity: 0.24,
      roughness: 0.04,
      clearcoat: 0.9,
      depthWrite: false,
      side: THREE.FrontSide,
    }),
  );
  bottom.rotation.x = -Math.PI / 2;
  bottom.position.y = 0.003;
  bottom.renderOrder = 4;
  root.add(bottom);

  // Vòng khúc xạ ánh vàng lục đặc trưng ở gót đáy dày (như ảnh mẫu).
  const heelGlowGeo = new THREE.TorusGeometry(0.0382, 0.0024, 14, 48);
  const heelGlow = new THREE.Mesh(
    heelGlowGeo,
    new THREE.MeshBasicMaterial({
      color: 0xc2da0a,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
    }),
  );
  heelGlow.name = 'cl2_base_refraction_glow';
  heelGlow.rotation.x = Math.PI / 2;
  heelGlow.position.y = 0.0065;
  heelGlow.renderOrder = 3;
  root.add(heelGlow);

  // Cổ thủy tinh mài nhám mờ hơi loe nhẹ lên trên (ảnh mẫu).
  const frostedNeckMat = new THREE.MeshPhysicalMaterial({
    color: 0xedf2f7,
    transparent: true,
    opacity: 0.62,
    roughness: 0.88,
    metalness: 0.02,
    clearcoat: 0.06,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const neckGeo = new THREE.CylinderGeometry(0.0182, 0.0168, 0.036, 40, 1, true);
  const neck = new THREE.Mesh(neckGeo, frostedNeckMat);
  neck.name = 'cl2_flask_neck';
  neck.position.y = 0.123;
  neck.renderOrder = 4;
  root.add(neck);

  // Vành miệng bình loe dày bo tròn ở đỉnh cổ nhám.
  const rimProfile: Array<[number, number]> = [
    [0.0166, 0.138],
    [0.0182, 0.1395],
    [0.0205, 0.1415],
    [0.0205, 0.1445],
    [0.0185, 0.1455],
    [0.0164, 0.144],
  ];
  const jointGeo = new THREE.LatheGeometry(
    rimProfile.map(([r, y]) => new THREE.Vector2(r, y)),
    40,
  );
  const joint = new THREE.Mesh(jointGeo, frostedNeckMat);
  joint.name = 'cl2_flask_ground_joint';
  joint.renderOrder = 5;
  root.add(joint);

  // Lõi khí clo đậm bên trong giúp màu vàng lục sâu và đồng đều như khí thật,
  // trong khi vỏ ngoài cl2_gas giữ nguyên opacity = 0.5 để khớp chuẩn phản ứng.
  const gasCoreGeo = new THREE.CylinderGeometry(0.014, 0.0365, 0.084, 40, 1, true);
  const gasCoreMat = new THREE.MeshBasicMaterial({
    color: 0x8fad00,
    transparent: true,
    opacity: 0.46,
    depthWrite: false,
    side: THREE.FrontSide,
  });
  const gasCore = new THREE.Mesh(gasCoreGeo, gasCoreMat);
  gasCore.name = 'cl2_gas_core';
  gasCore.position.y = 0.053;
  gasCore.renderOrder = 1;
  root.add(gasCore);

  // Vỏ khí clo vàng lục (opacity = 0.5 lúc chưa phản ứng).
  const gasGeo = new THREE.CylinderGeometry(0.0154, 0.0392, 0.088, 44, 1, true);
  const gasMat = new THREE.MeshPhysicalMaterial({
    map: createCl2GasGradientTexture(),
    color: 0xffffff,
    transparent: true,
    opacity: 0.5,
    roughness: 0.28,
    metalness: 0.0,
    emissive: 0x6b8a00,
    emissiveIntensity: 0.14,
    depthWrite: false,
    side: THREE.FrontSide,
  });
  const gas = new THREE.Mesh(gasGeo, gasMat);
  gas.name = 'cl2_gas';
  gas.position.y = 0.053;
  gas.renderOrder = 2;
  root.add(gas);

  // Miếng dán trắng "Cl₂" đậm sắc nét dán sát giữa cổ bình nhám (như ảnh mẫu).
  const neckLabelTex = createCl2NeckLabelTexture();
  const neckLabelGeo = new THREE.CylinderGeometry(0.0184, 0.0177, 0.0175, 32, 1, true, -0.72, 1.44);
  const neckLabel = new THREE.Mesh(
    neckLabelGeo,
    new THREE.MeshStandardMaterial({
      map: neckLabelTex,
      roughness: 0.45,
      metalness: 0.0,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
  );
  neckLabel.name = 'cl2_flask_label';
  neckLabel.position.y = 0.123;
  neckLabel.renderOrder = 6;
  root.add(neckLabel);

  // Vạch chia 100–250 mL sơn trắng sắc nét dán sát thân nón mặt trước.
  const gradTex = createCl2GraduationTexture();
  const gradGeo = new THREE.CylinderGeometry(0.0226, 0.0392, 0.064, 48, 1, true, -0.78, 1.56);
  const grad = new THREE.Mesh(
    gradGeo,
    new THREE.MeshBasicMaterial({
      map: gradTex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  grad.name = 'cl2_flask_graduations';
  grad.position.y = 0.053;
  grad.renderOrder = 6;
  root.add(grad);

  // Nút bần gốc — đậy lại sau khi đưa dây sắt vào (thí nghiệm Fe + Cl₂).
  const corkGroup = new THREE.Group();
  corkGroup.name = 'cl2_cork_stopper';
  const corkGeo = new THREE.CylinderGeometry(0.014, 0.018, 0.032, 24);
  const cork = new THREE.Mesh(corkGeo, corkMat);
  cork.position.y = 0.016;
  corkGroup.add(cork);
  corkGroup.position.set(0, 0.138, 0);
  corkGroup.userData.isNaClFlaskStopper = true;
  root.add(corkGroup);

  // Nút thủy tinh mài gọn tỷ lệ chuẩn (bầu tròn nhỏ hơn vành miệng cổ lọ,
  // chiều cao phần nhô tương đương cổ nhám như ảnh mẫu):
  // Nhấp chuột 1 lần vào nắp → mở ra đặt sang bên trái lọ trên mặt bàn;
  // nhấp lại → đậy kín cổ lọ.
  const glassGroup = new THREE.Group();
  glassGroup.name = 'cl2_glass_stopper';

  const frostedPlugProfile: Array<[number, number]> = [
    [0.0, 0.002],
    [0.0112, 0.002],
    [0.0124, 0.007],
    [0.0146, 0.037],
    [0.0, 0.037],
  ];
  const plugMesh = new THREE.Mesh(
    new THREE.LatheGeometry(
      frostedPlugProfile.map(([r, y]) => new THREE.Vector2(r, y)),
      28,
    ),
    new THREE.MeshPhysicalMaterial({
      color: 0xe2e8f0,
      transparent: true,
      opacity: 0.68,
      roughness: 0.85,
      metalness: 0.02,
      depthWrite: false,
      side: THREE.FrontSide,
    }),
  );
  plugMesh.name = 'cl2_glass_stopper_plug';
  plugMesh.renderOrder = 5;
  glassGroup.add(plugMesh);

  const stopperProfile: Array<[number, number]> = [
    [0.0144, 0.0365],
    [0.0158, 0.039],
    [0.0142, 0.0418],
    [0.0094, 0.0452],
    [0.0128, 0.0495],
    [0.0150, 0.055],
    [0.0154, 0.0605],
    [0.0142, 0.066],
    [0.0108, 0.071],
    [0.0056, 0.075],
    [0.0, 0.0785],
  ];
  const stopperGeo = new THREE.LatheGeometry(
    stopperProfile.map(([x, y]) => new THREE.Vector2(x, y)),
    36,
  );
  const stopperMat = new THREE.MeshPhysicalMaterial({
    color: 0xf0f7ff,
    transparent: true,
    opacity: 0.42,
    roughness: 0.02,
    metalness: 0.04,
    clearcoat: 1.0,
    clearcoatRoughness: 0.01,
    reflectivity: 1.0,
    envMapIntensity: 2.4,
    depthWrite: false,
    side: THREE.FrontSide,
  });
  const stopper = new THREE.Mesh(stopperGeo, stopperMat);
  stopper.name = 'cl2_glass_stopper_bulb';
  stopper.renderOrder = 6;
  glassGroup.add(stopper);

  // Vỏ phản chiếu bên trong tạo cảm giác nút thủy tinh rỗng hai lớp như ảnh mẫu.
  const innerBulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.0114, 24, 16),
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.25,
      roughness: 0.03,
      clearcoat: 1.0,
      envMapIntensity: 2.4,
      depthWrite: false,
    }),
  );
  innerBulb.position.y = 0.0595;
  innerBulb.scale.set(1, 1.06, 1);
  innerBulb.renderOrder = 6;
  glassGroup.add(innerBulb);

  // Hit-proxy vô hình bao quanh bầu nút để nhấp 1 lần trúng ngay cả khi đậy hoặc đặt bên trái.
  const stopperHitProxy = new THREE.Mesh(
    new THREE.CylinderGeometry(0.019, 0.019, 0.068, 16),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  stopperHitProxy.position.y = 0.048;
  stopperHitProxy.userData = { isNaClFlaskStopperHitProxy: true };
  glassGroup.add(stopperHitProxy);

  glassGroup.position.copy(CL2_STOPPER_CLOSED_POS);
  glassGroup.userData.isNaClFlaskStopper = true;
  root.add(glassGroup);

  // Nút cao su có thìa sắt xuyên qua (video 2 YouTube) — đậy kín ngay
  // khi đưa natri vào; thìa sắt giữ mẩu natri trong bình khi cháy.
  const rubberGroup = new THREE.Group();
  rubberGroup.name = 'cl2_rubber_stopper_spoon';
  rubberGroup.visible = false;
  const rubberGeo = new THREE.CylinderGeometry(0.015, 0.02, 0.035, 24);
  const rubber = new THREE.Mesh(rubberGeo, rubberMat);
  rubber.position.y = 0.0175;
  rubberGroup.add(rubber);
  const shaftGeo = new THREE.CylinderGeometry(0.0028, 0.0028, 0.11, 12);
  const shaft = new THREE.Mesh(shaftGeo, steelMat);
  shaft.position.y = -0.038;
  rubberGroup.add(shaft);
  // Lòng thìa sắt ở đầu dưới (đựng mẩu natri đang cháy).
  const bowlGeo = new THREE.SphereGeometry(0.011, 20, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);
  const bowl = new THREE.Mesh(bowlGeo, steelMat);
  bowl.name = 'cl2_spoon_bowl';
  bowl.position.y = -0.092;
  bowl.rotation.x = Math.PI;
  rubberGroup.add(bowl);
  // Mẩu natri trong lòng thìa (sáng cam khi cháy).
  const pieceGeo = new THREE.SphereGeometry(0.006, 14, 10);
  const pieceMat = new THREE.MeshStandardMaterial({
    color: 0xd7dde3,
    metalness: 0.85,
    roughness: 0.3,
    emissive: 0x000000,
    emissiveIntensity: 1,
  });
  const piece = new THREE.Mesh(pieceGeo, pieceMat);
  piece.name = 'cl2_sodium_piece';
  piece.position.y = -0.09;
  rubberGroup.add(piece);
  rubberGroup.position.set(0, 0.138, 0);
  rubberGroup.userData.isNaClFlaskStopper = true;
  root.add(rubberGroup);

  // --- Hiệu ứng phản ứng ---
  // Ngọn lửa cam ở lòng thìa.
  const flameGroup = new THREE.Group();
  flameGroup.name = 'cl2_flame';
  flameGroup.visible = false;
  const flameGeo = new THREE.SphereGeometry(0.009, 14, 10);
  const flameMat = new THREE.MeshBasicMaterial({
    color: 0xff8c1a,
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const flame = new THREE.Mesh(flameGeo, flameMat);
  flameGroup.add(flame);
  const flameLight = new THREE.PointLight(0xff9a3c, 0, 0.5, 2);
  flameLight.name = 'cl2_flame_light';
  flameGroup.add(flameLight);
  flameGroup.position.set(0, 0.048, 0);
  root.add(flameGroup);

  // Ánh sáng vàng-trắng chói cả bình.
  const glowGroup = new THREE.Group();
  glowGroup.name = 'cl2_glow';
  glowGroup.visible = false;
  const glowGeo = new THREE.SphereGeometry(0.032, 20, 14);
  const glowMat = new THREE.MeshBasicMaterial({
    color: 0xffd75e,
    transparent: true,
    opacity: 0.55,
  });
  const glow = new THREE.Mesh(glowGeo, glowMat);
  glowGroup.add(glow);
  const glowLight = new THREE.PointLight(0xffe27a, 0, 0.9, 2);
  glowLight.name = 'cl2_glow_light';
  glowGroup.add(glowLight);
  glowGroup.position.set(0, 0.055, 0);
  root.add(glowGroup);

  // Khói trắng (6 cụm cầu, bay lên trong bình).
  const smokeGroup = new THREE.Group();
  smokeGroup.name = 'cl2_smoke';
  smokeGroup.visible = false;
  const smokeMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.32,
  });
  for (let i = 0; i < 6; i++) {
    const r = 0.007 + (i % 3) * 0.003;
    const puff = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), smokeMat);
    puff.name = `cl2_smoke_puff_${i}`;
    puff.position.set(0, 0.06 + i * 0.012, 0);
    smokeGroup.add(puff);
  }
  root.add(smokeGroup);

  // Tinh thể NaCl trắng bám thành bình (36 hạt, hiện dần theo tiến trình).
  const crystalGroup = new THREE.Group();
  crystalGroup.name = 'cl2_crystals';
  crystalGroup.visible = false;
  const crystalGeo = new THREE.TetrahedronGeometry(0.0032);
  const crystalMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.35,
    metalness: 0.0,
  });
  // Giả ngẫu nhiên xác định (LCG) để vị trí ổn định giữa các lần chạy.
  let seed = 1234567;
  const rand = () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };
  for (let i = 0; i < 36; i++) {
    const y = 0.012 + rand() * 0.075;
    const angle = rand() * Math.PI * 2;
    const r = coneRadiusAt(y) - 0.002;
    const c = new THREE.Mesh(crystalGeo, crystalMat);
    c.position.set(Math.cos(angle) * r, y, Math.sin(angle) * r);
    c.rotation.set(rand() * 3, rand() * 3, rand() * 3);
    crystalGroup.add(c);
  }
  // 8 hạt ở đáy bình.
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2;
    const c = new THREE.Mesh(crystalGeo, crystalMat);
    c.position.set(Math.cos(angle) * 0.02, 0.008, Math.sin(angle) * 0.02);
    crystalGroup.add(c);
  }
  root.add(crystalGroup);

  // Vết nứt khi dùng natri ≥ 2 g (bình nứt do sốc nhiệt).
  const crackGroup = new THREE.Group();
  crackGroup.name = 'cl2_cracks';
  crackGroup.visible = false;
  const crackMat = new THREE.MeshBasicMaterial({ color: 0x1f2937 });
  for (let i = 0; i < 3; i++) {
    const crack = new THREE.Mesh(new THREE.BoxGeometry(0.0012, 0.05, 0.001), crackMat);
    const angle = (i / 3) * Math.PI * 2 + 0.4;
    crack.position.set(Math.cos(angle) * 0.036, 0.05, Math.sin(angle) * 0.036);
    crack.rotation.z = 0.5 - i * 0.35;
    crack.rotation.y = -angle;
    crackGroup.add(crack);
  }
  root.add(crackGroup);

  // Hiệu ứng thí nghiệm Dây sắt + Clo (2Fe + 3Cl₂ → 2FeCl₃): lớp cát
  // lót đáy, dây sắt trong bình, khói cam-nâu đỏ, tia sáng, tinh thể
  // FeCl₃, dung dịch đỏ nâu — cùng bình clo, điều khiển riêng.
  root.add(buildFeClFlaskVisuals());

  return root;
}

/**
 * Hoạt hình bình clo theo trạng thái thí nghiệm (đọc instanceState):
 * nút thủy tinh mài / nút bần / nút cao su, ngọn lửa cam, ánh sáng
 * vàng-trắng, khói trắng, tinh thể NaCl bám thành bình, vết nứt.
 * Trả về true khi còn hiệu ứng đang chạy (để vòng lặp render tiếp tục).
 */
export function stepNaClFlaskAnimation(
  obj: THREE.Group,
  inst: SceneInstance,
  dt: number,
  nowSec: number,
): boolean {
  const st = inst.instanceState;
  const running = Boolean(st.naClReactionRunning);
  const progress = Math.max(0, Math.min(1, st.naClReactionProgress ?? 0));
  const inserted = Boolean(st.naClInserted);
  const flaskOpen = Boolean(st.naClFlaskOpen);
  const cracked = Boolean(st.naClFlaskCracked);
  const done = Boolean(st.naClReactionDone);
  const feClInserted = Boolean(st.feClInserted);
  const feClFlaskOpen = Boolean(st.feClFlaskOpen);
  const anyFlaskOpen = flaskOpen || feClFlaskOpen;

  const glass = obj.getObjectByName('cl2_glass_stopper');
  const cork = obj.getObjectByName('cl2_cork_stopper');
  const rubber = obj.getObjectByName('cl2_rubber_stopper_spoon');
  // Chưa đưa natri / dây sắt vào: dùng nút thủy tinh mài (mở bình thì đặt
  // sang bên trái lọ trên bàn; đậy thì quay về cổ bình). Đã đưa natri vào:
  // đậy nút cao su có thìa sắt. Đã đưa dây sắt vào: đậy lại bằng nút bần gốc.
  let stopperAnimating = false;
  if (glass) {
    glass.visible = !inserted && !feClInserted;
    const targetPos = anyFlaskOpen
      ? CL2_STOPPER_OPEN_POS
      : CL2_STOPPER_CLOSED_POS;
    const k = Math.min(1, Math.max(0.016, dt) * 11);
    glass.position.x = THREE.MathUtils.lerp(glass.position.x, targetPos.x, k);
    glass.position.z = THREE.MathUtils.lerp(glass.position.z, targetPos.z, k);
    const horizFrac = THREE.MathUtils.clamp(
      -glass.position.x / Math.abs(CL2_STOPPER_OPEN_POS.x),
      0,
      1,
    );
    const arcLift = Math.sin(horizFrac * Math.PI) * 0.075;
    glass.position.y =
      THREE.MathUtils.lerp(
        CL2_STOPPER_CLOSED_POS.y,
        CL2_STOPPER_OPEN_POS.y,
        horizFrac,
      ) + arcLift;
    if (
      Math.hypot(
        glass.position.x - targetPos.x,
        glass.position.z - targetPos.z,
      ) > 0.001
    ) {
      stopperAnimating = true;
    } else {
      glass.position.copy(targetPos);
    }
  }
  if (cork) cork.visible = feClInserted && !feClFlaskOpen;
  if (rubber) rubber.visible = inserted && !flaskOpen && !feClInserted;

  const flame = obj.getObjectByName('cl2_flame');
  const glow = obj.getObjectByName('cl2_glow');
  const smoke = obj.getObjectByName('cl2_smoke');
  const crystals = obj.getObjectByName('cl2_crystals');
  const cracks = obj.getObjectByName('cl2_cracks');
  const gas = obj.getObjectByName('cl2_gas') as THREE.Mesh | undefined;
  const gasCore = obj.getObjectByName('cl2_gas_core') as THREE.Mesh | undefined;
  const piece = obj.getObjectByName('cl2_sodium_piece') as THREE.Mesh | undefined;

  // Pha cháy: 0–0,2 lửa cam; 0,2–0,65 sáng vàng-trắng; 0,65–1 khói + tinh thể.
  const phase =
    !running && progress <= 0
      ? 'idle'
      : progress >= 1
        ? 'done'
        : progress < 0.2
          ? 'flame-orange'
          : progress < 0.65
            ? 'glow-white'
            : 'smoke-crystals';

  if (flame) {
    flame.visible = running && phase === 'flame-orange';
    if (flame.visible) {
      const s = 1 + 0.25 * Math.sin(nowSec * 22);
      flame.scale.setScalar(s);
      const light = flame.getObjectByName('cl2_flame_light') as THREE.PointLight | undefined;
      if (light) light.intensity = 1.1 + 0.3 * Math.sin(nowSec * 18);
    }
  }
  if (glow) {
    const glowOn = running && (phase === 'glow-white' || phase === 'smoke-crystals');
    glow.visible = glowOn || done;
    if (glow.visible) {
      const target = done ? 0.25 : phase === 'glow-white' ? 1 : 0.6;
      const mat = (glow.children[0] as THREE.Mesh)
        .material as THREE.MeshBasicMaterial;
      mat.opacity = 0.55 * target;
      const light = glow.getObjectByName('cl2_glow_light') as THREE.PointLight | undefined;
      if (light) {
        light.intensity = (done ? 0.4 : 2.4) * target;
      }
    }
  }
  if (smoke) {
    smoke.visible = running && progress > 0.15;
    if (smoke.visible) {
      smoke.children.forEach((puff, i) => {
        const frac = (nowSec * 0.12 + i * 0.17) % 1;
        puff.position.y = 0.05 + frac * 0.075;
        const wob = Math.sin(nowSec * 2 + i * 1.7) * 0.008;
        puff.position.x = wob;
        puff.position.z = Math.cos(nowSec * 1.6 + i) * 0.006;
        puff.scale.setScalar(0.7 + frac * 0.8);
      });
    }
  }
  if (crystals) {
    const show = progress > 0.6 || done;
    crystals.visible = show;
    if (show) {
      const k = done ? 1 : THREE.MathUtils.clamp((progress - 0.6) / 0.4, 0, 1);
      crystals.scale.setScalar(Math.max(0.05, k));
    }
  }
  if (cracks) cracks.visible = cracked;
  if (gas) {
    const mat = gas.material as THREE.MeshPhysicalMaterial;
    // Khí clo vơi dần khi phản ứng (đáy bình còn khí vàng — video 2).
    mat.opacity = 0.5 - 0.2 * progress;
    if (running && phase === 'glow-white') {
      mat.emissive.setHex(0xffe27a);
      mat.emissiveIntensity = 0.55;
    } else {
      mat.emissive.setHex(0x6b8a00);
      mat.emissiveIntensity = 0.14 * (1 - 0.6 * progress);
    }
  }
  if (gasCore) {
    const coreMat = gasCore.material as THREE.MeshBasicMaterial;
    coreMat.opacity = 0.46 * (1 - 0.55 * progress);
  }
  if (piece) {
    const mat = piece.material as THREE.MeshStandardMaterial;
    mat.emissive.setHex(running ? 0xff6a00 : 0x000000);
    mat.emissiveIntensity = running ? 1.6 : 0;
    piece.visible = inserted;
  }

  return running || stopperAnimating;
}

/* ------------------------------------------------------------------ */
/* 3. Kẹp gắp kim loại dài — giữ vật nóng ở khoảng cách an toàn       */
/* ------------------------------------------------------------------ */

export function buildMetalTongsModel(): THREE.Group {
  const root = new THREE.Group();
  root.name = 'metal-tongs';
  tagRuntime(root, 'metal-tongs');

  // Hai càng thép dài 22 cm gắn quanh khớp chuôi để đóng/mở nhánh kẹp mượt mà.
  const armGeo = new THREE.BoxGeometry(0.22, 0.006, 0.014);
  const tipGeo = new THREE.BoxGeometry(0.02, 0.008, 0.006);

  const armAPivot = new THREE.Group();
  armAPivot.name = 'tongs_arm_a_pivot';
  armAPivot.position.set(-0.105, 0.004, 0.0085);
  armAPivot.rotation.y = 0.012;
  const armA = new THREE.Mesh(armGeo, steelMat);
  armA.name = 'tongs_arm_a';
  armA.position.set(0.105, 0, 0);
  armAPivot.add(armA);
  const tipA = new THREE.Mesh(tipGeo, steelMat);
  tipA.name = 'tongs_tip_a';
  tipA.position.set(0.22, 0, -0.0024);
  armAPivot.add(tipA);
  root.add(armAPivot);

  const armBPivot = new THREE.Group();
  armBPivot.name = 'tongs_arm_b_pivot';
  armBPivot.position.set(-0.105, 0.004, -0.0085);
  armBPivot.rotation.y = -0.012;
  const armB = new THREE.Mesh(armGeo, steelMat);
  armB.name = 'tongs_arm_b';
  armB.position.set(0.105, 0, 0);
  armBPivot.add(armB);
  const tipB = new THREE.Mesh(tipGeo, steelMat);
  tipB.name = 'tongs_tip_b';
  tipB.position.set(0.22, 0, 0.0024);
  armBPivot.add(tipB);
  root.add(armBPivot);

  // Khớp nối ở chuôi.
  const pivot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.009, 0.009, 0.03, 16),
    steelMat,
  );
  pivot.rotation.x = Math.PI / 2;
  pivot.position.set(-0.105, 0.004, 0);
  root.add(pivot);

  // Mẩu kim loại Natri (Na) xám bạc có độ bóng nhẹ của dầu hỏa, gắn giữa 2 đầu mũi kẹp.
  const held = new THREE.Mesh(
    new THREE.DodecahedronGeometry(0.0068, 0),
    sodiumMetalMat,
  );
  held.name = 'tongs_sodium';
  held.scale.set(1.12, 0.88, 0.85);
  held.visible = false;
  held.position.set(0.118, 0.004, 0);
  root.add(held);

  // Hit-proxy vô hình bao quanh toàn bộ kẹp (22 cm).
  const hitProxy = new THREE.Mesh(
    new THREE.BoxGeometry(0.26, 0.04, 0.06),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  hitProxy.position.set(0.005, 0.004, 0);
  hitProxy.userData = { tongsHitProxy: true };
  root.add(hitProxy);

  return root;
}

/**
 * Điều khiển độ mở 2 nhánh kẹp gắp kim loại:
 * openAmount = -1 (kẹp chặt giữ mẩu Na) .. 0 (nghỉ tự nhiên) .. +1 (mở rộng).
 */
export function setTongsJawOpenness(obj: THREE.Object3D, openAmount: number): void {
  const armAPivot = obj.getObjectByName('tongs_arm_a_pivot');
  const armBPivot = obj.getObjectByName('tongs_arm_b_pivot');
  if (!armAPivot || !armBPivot) return;
  const clamped = THREE.MathUtils.clamp(openAmount, -1, 1);
  // openAmount = 0 -> rotY = ±0.012; +1 (mở rộng) -> ±(-0.065); -1 (kẹp chặt) -> ±0.018
  const rotA =
    clamped >= 0
      ? THREE.MathUtils.lerp(0.012, -0.065, clamped)
      : THREE.MathUtils.lerp(0.012, 0.018, -clamped);
  armAPivot.rotation.y = rotA;
  armBPivot.rotation.y = -rotA;
}

/* ------------------------------------------------------------------ */
/* 4. Muỗng đốt / thìa sắt — lòng thìa đựng mẩu chất rắn, cán dài     */
/* ------------------------------------------------------------------ */

export function buildCombustionSpoonModel(): THREE.Group {
  const root = new THREE.Group();
  root.name = 'combustion-spoon';
  tagRuntime(root, 'combustion-spoon');

  // Cán dài 25 cm.
  const handle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0035, 0.0035, 0.25, 12),
    steelMat,
  );
  handle.rotation.z = Math.PI / 2;
  handle.position.set(0, 0.004, 0);
  root.add(handle);
  // Lòng thìa (bán cầu Ø ~2,5 cm) ở đầu.
  const bowlGeo = new THREE.SphereGeometry(0.013, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2);
  const bowl = new THREE.Mesh(bowlGeo, steelMat);
  bowl.name = 'spoon_bowl';
  bowl.position.set(0.125, 0.004, 0);
  bowl.rotation.z = -Math.PI / 2;
  root.add(bowl);
  // Mẩu natri trong lòng thìa (sáng cam khi đun nóng).
  const pieceMat = new THREE.MeshStandardMaterial({
    color: 0xd7dde3,
    metalness: 0.85,
    roughness: 0.3,
    emissive: 0x000000,
    emissiveIntensity: 1,
  });
  const piece = new THREE.Mesh(new THREE.SphereGeometry(0.006, 14, 10), pieceMat);
  piece.name = 'spoon_sodium';
  piece.visible = false;
  piece.position.set(0.125, 0.009, 0);
  root.add(piece);
  // Bột phosphor đỏ thẩm mịn trong lòng thìa (sáng cam rực khi đang cháy
  // trong không khí — thí nghiệm P + O₂, R18). Ẩn mặc định.
  const pPieceMat = new THREE.MeshStandardMaterial({
    color: 0x5c1a15,
    roughness: 0.94,
    metalness: 0.0,
    emissive: 0x000000,
    emissiveIntensity: 1,
  });
  const pPiece = new THREE.Mesh(new THREE.SphereGeometry(0.008, 16, 12), pPieceMat);
  pPiece.name = 'spoon_phosphorus';
  pPiece.scale.set(1, 0.45, 1);
  pPiece.visible = false;
  pPiece.position.set(0.125, 0.008, 0);
  const clumpGeo = new THREE.DodecahedronGeometry(0.0014, 0);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const rad = i < 3 ? 0.0015 : 0.0046;
    const clump = new THREE.Mesh(clumpGeo, pPieceMat);
    clump.position.set(Math.cos(a) * rad, 0.003 + (i % 3) * 0.0012, Math.sin(a) * rad);
    clump.rotation.set(i, i * 1.4, 0);
    pPiece.add(clump);
  }
  root.add(pPiece);

  return root;
}

/* ------------------------------------------------------------------ */
/* 5. Nút cao su có thìa sắt xuyên qua (đậy kín nhanh)                */
/* ------------------------------------------------------------------ */

export function buildRubberStopperSpoonModel(): THREE.Group {
  const root = new THREE.Group();
  root.name = 'rubber-stopper-spoon';
  tagRuntime(root, 'rubber-stopper-spoon');

  const cone = new THREE.Mesh(
    new THREE.CylinderGeometry(0.015, 0.02, 0.035, 24),
    rubberMat,
  );
  cone.name = 'rubber_cone';
  cone.position.y = 0.0175;
  root.add(cone);
  const shaft = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0028, 0.0028, 0.11, 12),
    steelMat,
  );
  shaft.position.y = -0.038;
  root.add(shaft);
  const bowlGeo = new THREE.SphereGeometry(0.011, 20, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);
  const bowl = new THREE.Mesh(bowlGeo, steelMat);
  bowl.position.y = -0.092;
  bowl.rotation.x = Math.PI;
  root.add(bowl);

  return root;
}

/* ------------------------------------------------------------------ */
/* 6. Nút bần (đậy bình clo lúc chưa làm)                             */
/* ------------------------------------------------------------------ */

export function buildCorkStopperModel(): THREE.Group {
  const root = new THREE.Group();
  root.name = 'cork-stopper';
  tagRuntime(root, 'cork-stopper');

  const cone = new THREE.Mesh(
    new THREE.CylinderGeometry(0.014, 0.018, 0.032, 24),
    corkMat,
  );
  cone.name = 'cork_cone';
  cone.position.y = 0.016;
  root.add(cone);
  return root;
}

/* ------------------------------------------------------------------ */
/* 7. Dao cắt natri — natri mềm, cắt được bằng dao                   */
/* ------------------------------------------------------------------ */

export function buildSodiumKnifeModel(): THREE.Group {
  const root = new THREE.Group();
  root.name = 'sodium-knife';
  tagRuntime(root, 'sodium-knife');

  // Cán dao.
  const handle = new THREE.Mesh(
    new THREE.BoxGeometry(0.09, 0.016, 0.013),
    new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.5 }),
  );
  handle.position.set(-0.045, 0.008, 0);
  root.add(handle);
  // Lưỡi dao thép (mỏng, hơi vát đầu).
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.0025, 0.02), steelMat);
  blade.position.set(0.0425, 0.008, 0);
  root.add(blade);
  // Gờ chắn tay.
  const guard = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.024, 0.016), steelMat);
  guard.position.set(0, 0.008, 0);
  root.add(guard);

  return root;
}

/* ------------------------------------------------------------------ */
/* Trạng thái dụng cụ (kẹp / muỗng đốt)                               */
/* ------------------------------------------------------------------ */

/**
 * Đồng bộ dụng cụ với trạng thái thí nghiệm: kẹp đang giữ mẩu natri,
 * muỗng đốt đang đựng mẩu natri (sáng cam khi đã đun nóng).
 */
export function applyNaClToolState(obj: THREE.Object3D, inst: SceneInstance): void {
  const st = inst.instanceState;
  const holding = Boolean(st.naClTongsHolding);
  if (!obj.userData.__tongsAnimActive) {
    const held = obj.getObjectByName('tongs_sodium');
    if (held) held.visible = holding;
    setTongsJawOpenness(obj, holding ? -0.9 : 0);
  }
  const piece = obj.getObjectByName('spoon_sodium') as THREE.Mesh | undefined;
  if (piece) {
    piece.visible = Boolean(st.naClSpoonLoaded);
    const mat = piece.material as THREE.MeshStandardMaterial;
    const heated = Boolean(st.naClSpoonHeated);
    mat.emissive.setHex(heated ? 0xff6a00 : 0x000000);
    mat.emissiveIntensity = heated ? 1.6 : 0;
  }
}
