/**
 * Test kéo lăn BỘ XƯƠNG NGƯỜI nguyên khối trên sàn (không cần Shift).
 * Chạy bằng: npx tsx kiem-thu/keo-lan-xuong-nguoi.test.ts
 * (File này cũng phải sạch khi `npm run lint`.)
 *
 * Bối cảnh (lỗi Preview vòng 3, 05/12/2026): kéo thân xương bằng chuột
 * thường chỉ XOAY CAMERA, xương đứng yên; Tran phàn nàn "thao tác di
 * chuyển không theo mong muốn". Hai nguyên nhân gốc ở đường kéo chung
 * (pendingGrab):
 *  1. grabOffset tính từ GIAO ĐIỂM TIA–MẶT SÀN: tia bấm xương trên cao
 *     cắt mặt sàn y = 0 ở điểm xa sau lưng xương cả chục mét nên offset
 *     lớn hàng mét — xương không nằm dưới tay mà nhảy lệch, cảm giác
 *     giật (đã sửa 1 phần ở vòng c347d36 bằng kẹp theo vị trí trước).
 *  2. Đường kéo chung phụ thuộc toolMode / tia trúng xương mỏng nên có
 *     lúc không tạo được pendingGrab, orbit không tắt.
 *
 * Sửa: đường kéo RIÊNG cho bộ xương (xem khung-nhin-phong-lab-3d.tsx):
 * offset tính từ ĐIỂM BẤM THẬT trên xương; orbit tắt ngay ở pointerdown;
 * di chuyển trên mặt sàn, kẹp trong giới hạn sàn, bánh xe lăn theo.
 * Quy ước: kéo bộ xương (thân hoặc chân đế) không cần Shift → lăn trên
 * sàn; Shift + kéo (hoặc chế độ Xoay) → xoay quanh trục đứng.
 *
 * Gồm:
 *  A. Offset bám tay từ điểm bấm thật: chỉ vài cm (khóa lỗi offset mét).
 *  B. Vị trí đích theo tay kéo: đi đúng hướng kéo, kẹp không xuyên bàn.
 *  C. Nhận diện bộ phận chân đế (chân đế / bánh xe).
 */

import * as THREE from 'three';
import {
  computeSkeletonDragTarget,
  computeSkeletonGrabOffset,
  isSkeletonBasePartName,
} from '../src/nghiep-vu/keo-xuong-nguoi';
import { getDefaultCameraView } from '../src/phong-lab-3d/goc-nhin-mac-dinh';

let failures = 0;
let checks = 0;

function check(name: string, cond: boolean, detail?: string): void {
  checks += 1;
  if (cond) {
    console.log(`  ✓ ${name}`);
  } else {
    failures += 1;
    console.log(`  ✗ ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

function testGrabOffset(): void {
  console.log('A. Offset bám tay từ điểm bấm thật trên xương:');
  // Bộ xương đứng mặc định ở (6,6; 0; −3,3); bấm vào đầu xương
  // (6,6; 1,7; −3,25) — điểm bấm nằm ngay trên thân xương.
  const offset = computeSkeletonGrabOffset(6.6, -3.3, 6.6, -3.25);
  const offsetLen = Math.hypot(offset.offsetX, offset.offsetZ);
  check(
    'A1. Bấm đầu xương → offset chỉ ~5 cm (xương nằm đúng dưới tay)',
    offsetLen < 0.1,
    `offset=(${offset.offsetX.toFixed(3)}, ${offset.offsetZ.toFixed(3)}) dài ${offsetLen.toFixed(3)} m`,
  );
  // Đối chứng cách cũ: tia từ camera mặc định qua đầu xương cắt mặt sàn
  // y = 0 ở điểm xa sau lưng xương — offset cũ lớn hàng mét (lỗi gốc).
  const view = getDefaultCameraView(false);
  const cam = new THREE.PerspectiveCamera(54, 16 / 9, 0.02, 40);
  cam.position.set(view.position[0], view.position[1], view.position[2]);
  cam.lookAt(view.target[0], view.target[1], view.target[2]);
  cam.updateMatrixWorld(true);
  const skull = new THREE.Vector3(6.6, 1.7, -3.25);
  const ray = new THREE.Ray();
  ray.origin.copy(cam.position);
  ray.direction.copy(skull).sub(cam.position).normalize();
  const floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const floorHit = new THREE.Vector3();
  const hitFloor = ray.intersectPlane(floorPlane, floorHit);
  const oldOffsetLen =
    hitFloor !== null
      ? Math.hypot(6.6 - floorHit.x, -3.3 - floorHit.z)
      : 0;
  check(
    'A2. Cách cũ (giao điểm tia–mặt sàn) cho offset > 1 m — đúng là lỗi gốc',
    hitFloor !== null && oldOffsetLen > 1,
    `điểm giao sàn=(${floorHit.x.toFixed(2)}, ${floorHit.z.toFixed(2)}) offset cũ ${oldOffsetLen.toFixed(2)} m`,
  );
  // Bấm chân đế (điểm bấm gần vị trí chân đế) → offset gần như bằng 0.
  const baseOffset = computeSkeletonGrabOffset(6.6, -3.3, 6.62, -3.28);
  check(
    'A3. Bấm chân đế → offset < 3 cm',
    Math.hypot(baseOffset.offsetX, baseOffset.offsetZ) < 0.03,
    `offset=(${baseOffset.offsetX.toFixed(3)}, ${baseOffset.offsetZ.toFixed(3)})`,
  );
}

function testDragTarget(): void {
  console.log('B. Vị trí đích theo tay kéo (mặt sàn, kẹp giới hạn):');
  // Tay kéo từ (6,6; −3,3) sang trái-trước (về giữa phòng): điểm sàn
  // dưới tay (6,3; −2,9), offset bấm đầu xương (0; −0,05) → đích
  // ≈ (6,3; −2,95), đi đúng hướng.
  const target = computeSkeletonDragTarget(6.3, -2.9, 0, -0.05, 6.6, -3.3);
  check(
    'B1. Kéo sang trái-trước → xương đi sang trái-trước (không đứng yên, không bật ngược)',
    target.x < 6.6 && target.z > -3.3,
    `đích=(${target.x.toFixed(3)}, ${target.z.toFixed(3)})`,
  );
  check(
    'B2. Đích theo đúng tay kéo + offset (sai số < 1 cm)',
    Math.abs(target.x - 6.3) < 0.01 && Math.abs(target.z - -2.95) < 0.01,
    `đích=(${target.x.toFixed(3)}, ${target.z.toFixed(3)})`,
  );
  // Kéo vào giữa bàn (khối bàn x ∈ [−1,9; 1,9], z ∈ [0; 2,1]) → kẹp
  // đẩy ra mép phải khối bàn (theo vị trí xương đang đứng), không nhảy
  // xuyên qua bàn.
  const intoBench = computeSkeletonDragTarget(0.5, 0.0, 0, 0, 6.6, -3.3);
  check(
    'B3. Kéo vào khối bàn → vị trí kẹp ngoài mép phải khối bàn (x > 1,9)',
    intoBench.x > 1.9,
    `đích=(${intoBench.x.toFixed(3)}, ${intoBench.z.toFixed(3)})`,
  );
  // Kéo ra ngoài tường phải → kẹp trong giới hạn sàn (x ≤ 6,62 m).
  const pastWall = computeSkeletonDragTarget(8.0, -3.3, 0, 0, 6.6, -3.3);
  check(
    'B4. Kéo quá tường phải → kẹp trong giới hạn sàn (x ≤ 6,62 m)',
    pastWall.x <= 6.62,
    `đích x=${pastWall.x.toFixed(3)}`,
  );
}

function testBasePartNames(): void {
  console.log('C. Nhận diện bộ phận chân đế:');
  check(
    'C1. skeleton_stand_group là chân đế',
    isSkeletonBasePartName('skeleton_stand_group') === true,
  );
  check(
    'C2. skeleton_wheel_2 / skeleton_wheel_spinner_0 là bánh xe chân đế',
    isSkeletonBasePartName('skeleton_wheel_2') === true &&
      isSkeletonBasePartName('skeleton_wheel_spinner_0') === true,
  );
  check(
    'C3. Tên rỗng / tên xương (không phải chân đế) → không phải chân đế',
    isSkeletonBasePartName(undefined) === false &&
      isSkeletonBasePartName('skeleton_spin_group') === false &&
      isSkeletonBasePartName('skull_mesh') === false,
  );
}

async function main(): Promise<void> {
  testGrabOffset();
  testDragTarget();
  testBasePartNames();
  console.log(`\nkeo-lan-xuong-nguoi: ${checks - failures}/${checks} kiểm tra đạt.`);
  if (failures > 0) {
    console.log(`THẤT BẠI: ${failures} kiểm tra.`);
    process.exitCode = 1;
  } else {
    console.log('Tất cả kiểm tra đều đạt.');
  }
}

void main();
