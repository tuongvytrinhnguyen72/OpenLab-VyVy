/**
 * Kéo lăn BỘ XƯƠNG NGƯỜI nguyên khối trên sàn phòng (không cần Shift).
 *
 * Bối cảnh (lỗi Preview vòng 3, 05/12/2026): kéo thân xương bằng chuột
 * thường chỉ XOAY CAMERA, xương đứng yên — và Tran phàn nàn "thao tác
 * di chuyển không theo mong muốn". Hai nguyên nhân gốc ở đường kéo
 * chung (pendingGrab):
 *  1. grabOffset tính từ GIAO ĐIỂM TIA–MẶT SÀN: tia bấm vào xương trên
 *     cao (đầu/cột sống ~1–1,7 m) cắt mặt sàn y = 0 ở điểm xa sau lưng
 *     xương cả mét, nên offset = vị trí xương − điểm đó lớn tới hàng
 *     mét — xương không nằm dưới tay mà nhảy lệch, cảm giác giật.
 *  2. Đường kéo chung phụ thuộc toolMode / tia trúng xương mỏng nên
 *     có trường hợp không tạo được pendingGrab, orbit không tắt, tay
 *     kéo chỉ xoay camera.
 *
 * Đường kéo CHUNG (pendingGrab/ds, xem khung-nhin-phong-lab-3d.tsx)
 * đã khắc phục cả hai cho xương: offset tính từ ĐIỂM BẤM THẬT trên
 * xương (computeSkeletonGrabOffset, dùng trong khối pendingGrab);
 * di chuyển tính trên mặt sàn rồi kẹp bằng clampSkeletonFloorPosition
 * (không xuyên bàn/tường, không đè ổ điện, không lăn vào dải sau bàn
 * nơi tủ kính che khuất — sửa vòng 6) + lăn bánh xe theo quãng đường
 * (trong khối ds pointermove).
 *
 * Đợt sửa 7 (lỗi Preview vòng 6): đường kéo RIÊNG cũ đã BỎ — xương
 * lăn qua đường chung như dụng cụ thường. Các hàm thuần dưới đây là
 * toán kéo lăn dùng chung cho đường chung + test mô phỏng chuỗi
 * pointer (computeSkeletonDragTarget = floorHit + offset rồi kẹp sàn;
 * giữ lại để test khóa hành vi kéo, dù viewport không gọi trực tiếp
 * nữa vì khối ds tự kẹp qua clampSkeletonFloorPosition).
 *
 * Đợt sửa 8 (lỗi Preview vòng 7): khối cấm sàn thu về đúng dấu chân đồ
 * nội thất (xem BENCH_BLOCK trong du-lieu.ts); dải vành vòng xoay hẹp
 * 0,85–1,15 + bấm chân đế/trục đứng không bị vòng cướp (xem
 * shouldPreferSkeletonRing); tia gần trục đứng/chân đế cũng khởi động
 * được kéo lăn (rayNearSkeletonStand — trục mỏng r = 1,2 cm dễ bấm
 * trượt, ở góc Xoay lớn thì xương xoay khỏi trục nên dung sai tới
 * xương không phủ trục nữa).
 *
 * Quy ước thao tác (đã ghi trong gợi ý dưới bảng xương):
 *  - Kéo bộ xương (thân HOẶC chân đế/trục đứng), không cần Shift →
 *    lăn cả bộ xương trên sàn theo tay.
 *  - Shift + kéo (hoặc chế độ Xoay) → xoay xương quanh trục đứng
 *    (vòng xanh quanh chân đế).
 *  - Chạm nhẹ (< 6 px) vào khúc xương → mở thẻ tên + chức năng.
 *
 * Hàm thuần (không phụ thuộc React/Three) để test được bằng tsx.
 */
import { clampSkeletonFloorPosition } from '../phong-lab-3d/xuong-nguoi/du-lieu';

/** Tên các bộ phận thuộc chân đế / trục đứng của bộ xương. */
export function isSkeletonBasePartName(name: string | undefined): boolean {
  if (!name) return false;
  return (
    name === 'skeleton_stand_group' || name.startsWith('skeleton_wheel_')
  );
}

/**
 * Dải vành bấm giải tích của vòng xoay xương (lần bán kính vòng).
 * SỬA VÒNG 8 (lỗi Preview vòng 7 — hướng kéo phụ thuộc góc xoay):
 * dải cũ 0,7–1,3 quá rộng — tia ngắm thân dưới (cẳng chân/mắt cá, trục
 * đứng) có giao điểm mặt sàn rơi vào dải nên `preferRing` thắng, kéo
 * lăn thành kéo xoay (xương không lăn; ở Xoay 306° còn ngược hướng do
 * kẹp sàn cũ đẩy ra mép khối cấm). Dải hẹp 0,85–1,15 chỉ ôm vành
 * xanh thấy được (vành mesh 0,62–1,38 đã rộng, vành vẽ ~±3,5%) cộng
 * dung sai bấm lệch vài cm — tia ngắm thân ở góc nhìn mặc định (xiên
 * ~16°) có giao điểm sàn ở ≥ 1,9 lần bán kính nên không lọt vào dải
 * nữa. Cung xa của vòng vẫn bắt được (tia tới cung xa thường không
 * trúng thân — xem khối kiểm tra vòng trong viewport).
 */
export const SKELETON_RING_BAND_LO = 0.85;
export const SKELETON_RING_BAND_HI = 1.15;

/**
 * Cú bấm có trúng chân đế / trục đứng của xương không — đi lên cây cha
 * từ vật trúng tới khi gặp tên thuộc chân đế (xem isSkeletonBasePartName).
 * Kiểu cấu trúc (name/parent) để test được mà không cần three.js.
 * Dùng ở khối kiểm tra vòng: bấm vào chân đế là ý muốn KÉO LĂN, vòng
 * không được cướp thành xoay (vòng 8).
 */
export interface NamedAncestor {
  name?: string;
  parent?: NamedAncestor | null;
}
export function isSkeletonStandHit(
  object: NamedAncestor | null | undefined,
): boolean {
  let curr: NamedAncestor | null | undefined = object;
  while (curr) {
    if (isSkeletonBasePartName(curr.name)) return true;
    curr = curr.parent;
  }
  return false;
}

/**
 * Vòng xoay có được thắng cú bấm để xoay không, khi tia đã nằm trong
 * dải vành giải tích. Chân đế/trục đứng trúng tia → KÉO LĂN, vòng thua
 * (dù tia nằm trong dải — tia ngắm bánh xe/trục thấp luôn có giao điểm
 * sàn trong dải vành). Bấm vòng thật (tia không trúng chân đế) → vòng
 * thắng như cũ.
 */
export function shouldPreferSkeletonRing(
  hitIsStand: boolean,
  analyticInBand: boolean,
): boolean {
  return analyticInBand && !hitIsStand;
}

// ===========================================================================
// Tia gần trục đứng / chân đế (vòng 8)
// ===========================================================================

/** Trục đứng của xương: đoạn thẳng đứng tại (baseX; baseZ − 0,085), y 0,04–1,02 (xem buildSkeletonStand — cột r = 0,012 m, cao 0,98 m, tâm y = 0,53, z = −0,085). */
const SKELETON_POLE_LOCAL_Z_M = -0.085;
const SKELETON_POLE_Y_MIN_M = 0.04;
const SKELETON_POLE_Y_MAX_M = 1.02;
/** 5 bánh xe chân đế: góc đặt như buildSkeletonStand (90° + i·72°), bán kính 0,3 m, tâm y = 0,025. */
const SKELETON_WHEEL_ANGLES_RAD = [
  Math.PI / 2,
  (Math.PI / 2 + (2 * Math.PI) / 5) % (2 * Math.PI),
  (Math.PI / 2 + (4 * Math.PI) / 5) % (2 * Math.PI),
  (Math.PI / 2 + (6 * Math.PI) / 5) % (2 * Math.PI),
  (Math.PI / 2 + (8 * Math.PI) / 5) % (2 * Math.PI),
] as const;
const SKELETON_WHEEL_RADIUS_M = 0.3;
const SKELETON_WHEEL_Y_M = 0.025;

type Vec3Like = { x: number; y: number; z: number };

function dot3(a: Vec3Like, b: Vec3Like): number {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

/**
 * Điểm gần nhất TRÊN ĐOẠN THẲNG tới một tia (và khoảng cách từ tia tới
 * điểm đó). Thuật toán điểm gần nhất giữa 2 đoạn (Ericson, Real-Time
 * Collision Detection §5.1.8): tia là đoạn có tham số s ∈ [0, ∞).
 */
function raySegmentClosest(
  origin: Vec3Like,
  dir: Vec3Like,
  a: Vec3Like,
  b: Vec3Like,
): { point: Vec3Like; dist: number } {
  const d2 = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z };
  const r = { x: origin.x - a.x, y: origin.y - a.y, z: origin.z - a.z };
  const aa = dot3(dir, dir);
  const ee = dot3(d2, d2);
  const ff = dot3(d2, r);
  let sc = 0;
  let tc = 0;
  if (aa <= 1e-12 && ee <= 1e-12) {
    tc = 0;
  } else if (aa <= 1e-12) {
    sc = 0;
    tc = Math.max(0, Math.min(1, ff / ee));
  } else {
    const cc = dot3(dir, r);
    if (ee <= 1e-12) {
      tc = 0;
      sc = Math.max(0, -cc / aa);
    } else {
      const bb = dot3(dir, d2);
      const denom = aa * ee - bb * bb;
      sc = denom > 1e-12 ? Math.max(0, (bb * ff - cc * ee) / denom) : 0;
      tc = (bb * sc + ff) / ee;
      if (tc < 0) {
        tc = 0;
        sc = Math.max(0, -cc / aa);
      } else if (tc > 1) {
        tc = 1;
        sc = Math.max(0, (bb - cc) / aa);
      }
    }
  }
  const point = {
    x: a.x + tc * d2.x,
    y: a.y + tc * d2.y,
    z: a.z + tc * d2.z,
  };
  const rayPoint = {
    x: origin.x + sc * dir.x,
    y: origin.y + sc * dir.y,
    z: origin.z + sc * dir.z,
  };
  return {
    point,
    dist: Math.hypot(
      point.x - rayPoint.x,
      point.y - rayPoint.y,
      point.z - rayPoint.z,
    ),
  };
}

function rayPointDist(
  origin: Vec3Like,
  dir: Vec3Like,
  p: Vec3Like,
): number {
  const t = Math.max(0, dot3({ x: p.x - origin.x, y: p.y - origin.y, z: p.z - origin.z }, dir));
  return Math.hypot(
    p.x - (origin.x + t * dir.x),
    p.y - (origin.y + t * dir.y),
    p.z - (origin.z + t * dir.z),
  );
}

/**
 * Tia chuột có đi gần trục đứng / chân đế của xương không (vòng 8).
 * Trục đứng mỏng (r = 1,2 cm) nên tia dễ trượt — bấm trượt là camera
 * xoay thay vì kéo lăn; ở góc Xoay lớn thì xương đã xoay khỏi trục nên
 * dung sai 0,12 m tới xương (findSkeletonRegionNearRay) cũng không phủ
 * trục nữa. Kiểm tra tia với trục đứng (đoạn thẳng đứng), tâm chân đế
 * và 5 bánh xe; dung sai 0,08 m (chặt hơn 0,12 m của xương để tia ngắm
 * cung xa của vòng — thường cách trục > 0,2 m ở góc nhìn mặc định —
 * không bị nhận nhầm thành bấm trục). Trả về điểm gần nhất trên trục
 * đứng / chân đế, hoặc null khi tia ở xa hơn dung sai.
 */
export function rayNearSkeletonStand(
  origin: Vec3Like,
  direction: Vec3Like,
  baseX: number,
  baseZ: number,
  toleranceM = 0.08,
): Vec3Like | null {
  const len = Math.hypot(direction.x, direction.y, direction.z);
  if (len <= 0) return null;
  const dir = {
    x: direction.x / len,
    y: direction.y / len,
    z: direction.z / len,
  };
  const pole = raySegmentClosest(
    origin,
    dir,
    { x: baseX, y: SKELETON_POLE_Y_MIN_M, z: baseZ + SKELETON_POLE_LOCAL_Z_M },
    { x: baseX, y: SKELETON_POLE_Y_MAX_M, z: baseZ + SKELETON_POLE_LOCAL_Z_M },
  );
  let best: { point: Vec3Like; dist: number } | null =
    pole.dist <= toleranceM ? pole : null;
  const points: Vec3Like[] = [
    { x: baseX, y: 0.03, z: baseZ },
    ...SKELETON_WHEEL_ANGLES_RAD.map((ang) => ({
      x: baseX + SKELETON_WHEEL_RADIUS_M * Math.cos(ang),
      y: SKELETON_WHEEL_Y_M,
      z: baseZ + SKELETON_WHEEL_RADIUS_M * Math.sin(ang),
    })),
  ];
  for (const p of points) {
    const dist = rayPointDist(origin, dir, p);
    if (dist <= toleranceM && (!best || dist < best.dist)) {
      best = { point: p, dist };
    }
  }
  return best ? best.point : null;
}

/**
 * Offset bám tay khi bắt đầu kéo xương: vị trí chân đế TRỪ điểm bấm
 * thật trên xương. Điểm bấm nằm ngay trên thân xương nên offset chỉ
 * vài cm (bấm đầu xương đang đứng ở (6,6; −3,3) thì offset ≈ (0; −0,05));
 * cách cũ (điểm giao tia–mặt sàn) cho offset tới hàng mét.
 */
export function computeSkeletonGrabOffset(
  objX: number,
  objZ: number,
  grabX: number,
  grabZ: number,
): { offsetX: number; offsetZ: number } {
  return { offsetX: objX - grabX, offsetZ: objZ - grabZ };
}

/**
 * Vị trí đích của chân đế khi tay kéo tới điểm sàn (floorX, floorZ):
 * cộng offset bám tay rồi kẹp trong giới hạn sàn (kẹp theo vị trí
 * xương đang đứng để không nhảy xuyên bàn — xem
 * clampSkeletonFloorPosition).
 */
export function computeSkeletonDragTarget(
  floorX: number,
  floorZ: number,
  offsetX: number,
  offsetZ: number,
  prevX: number,
  prevZ: number,
): { x: number; z: number } {
  return clampSkeletonFloorPosition(
    floorX + offsetX,
    floorZ + offsetZ,
    prevX,
    prevZ,
  );
}
