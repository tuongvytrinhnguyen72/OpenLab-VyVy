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
 *  D. Phân biệt bấm nhẹ với kéo (vòng 6 — mô phỏng chuỗi pointerdown →
 *     pointermove → pointerup: bấm nhẹ = chọn thẻ; kéo = lăn; không
 *     cần Shift; Shift + kéo / chế độ Xoay = xoay).
 *  E. Dải sau bàn bị cấm (vòng 6 — xương không lăn vào sau tủ kính).
 *  F. Đường kéo CHUNG ds (đợt sửa 7 — bỏ đường kéo riêng, xương lăn
 *     như dụng cụ thường): kéo tốc độ thường bám tay; kéo chậm mượt,
 *     thả dừng đúng chỗ, y không đổi; vòng xanh chỉ xoay (mặt phẳng
 *     sàn y = 0, không phải mặt bàn); chạm nhẹ vẫn mở thẻ, đang kéo
 *     thì không mở thẻ nhầm.
 */

import * as THREE from 'three';
import {
  computeSkeletonDragTarget,
  computeSkeletonGrabOffset,
  isSkeletonBasePartName,
} from '../src/nghiep-vu/keo-xuong-nguoi';
import {
  classifySkeletonPointerEnd,
  isSkeletonRollDragGesture,
  skeletonPointerDown,
  skeletonPointerMove,
  skeletonPointerUp,
} from '../src/nghiep-vu/cham-keo-xuong';
import {
  computeSkeletonDefaultPosition,
  isSkeletonFloorPositionClearOfBench,
  SKELETON_POSITION_Y_M,
} from '../src/phong-lab-3d/xuong-nguoi/du-lieu';
import { BENCH_SURFACE_Y } from '../src/phong-lab-3d/dong-co-moi-truong-phong-lab';
import { getDefaultCameraView } from '../src/phong-lab-3d/goc-nhin-mac-dinh';
import {
  analyticRingHitM,
  shouldGrabRotateRing,
} from '../src/phong-lab-3d/hoan-tat-keo';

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

function testTapVsDragMachine(): void {
  console.log(
    'D. Phân biệt bấm nhẹ với kéo (vòng 6 — mô phỏng chuỗi pointerdown → pointermove → pointerup):',
  );
  // D1. Bấm nhẹ vào xương đòn (không di chuyển): chọn thẻ, không lăn.
  let state = skeletonPointerDown({
    instanceId: 'inst-xuong',
    regionId: 'xuong-don',
    pointerId: 1,
    clientX: 600,
    clientY: 300,
  });
  let up = skeletonPointerUp(state, { pointerId: 1, clientX: 601, clientY: 301 });
  check(
    'D1. Bấm nhẹ (di chuyển 1 px) → chọn thẻ tên/chức năng (tap-select)',
    up.outcome === 'tap-select',
    `outcome=${up.outcome}`,
  );
  // D2. Kéo 120 px sang trái (không Shift): bắt đầu lăn, nhả ra là drag-end.
  state = skeletonPointerDown({
    instanceId: 'inst-xuong',
    regionId: 'xuong-suon',
    pointerId: 1,
    clientX: 600,
    clientY: 300,
  });
  const moved = skeletonPointerMove(state, {
    pointerId: 1,
    clientX: 480,
    clientY: 300,
  });
  check(
    'D2. Kéo 120 px → bắt đầu lăn (startedRoll = true)',
    moved.startedRoll === true && moved.state.phase === 'rolling',
    `startedRoll=${moved.startedRoll} phase=${moved.state.phase}`,
  );
  up = skeletonPointerUp(moved.state, {
    pointerId: 1,
    clientX: 480,
    clientY: 300,
  });
  check(
    'D3. Nhả tay sau khi kéo → kết thúc kéo (drag-end), KHÔNG chọn thẻ',
    up.outcome === 'drag-end',
    `outcome=${up.outcome}`,
  );
  // D4. Di chuyển 5 px (dưới ngưỡng 6 px) vẫn là chạm nhẹ.
  state = skeletonPointerDown({
    instanceId: 'inst-xuong',
    regionId: 'xuong-chay',
    pointerId: 1,
    clientX: 600,
    clientY: 300,
  });
  const small = skeletonPointerMove(state, {
    pointerId: 1,
    clientX: 605,
    clientY: 300,
  });
  check(
    'D4. Di chuyển 5 px (< 6 px) → chưa lăn, vẫn là chạm chờ',
    small.startedRoll === false && small.state.phase === 'pending',
    `startedRoll=${small.startedRoll}`,
  );
  up = skeletonPointerUp(small.state, {
    pointerId: 1,
    clientX: 605,
    clientY: 300,
  });
  check(
    'D5. Nhả tay sau khi di chuyển 5 px → chọn thẻ (tap-select)',
    up.outcome === 'tap-select',
    `outcome=${up.outcome}`,
  );
  // D6. pointerup của ngón/chuột khác thì không làm gì.
  state = skeletonPointerDown({
    instanceId: 'inst-xuong',
    regionId: 'xuong-don',
    pointerId: 1,
    clientX: 600,
    clientY: 300,
  });
  up = skeletonPointerUp(state, { pointerId: 2, clientX: 600, clientY: 300 });
  check(
    'D6. Nhả tay bằng pointerId khác → không chọn, không kết thúc (none)',
    up.outcome === 'none' && up.state.phase === 'pending',
    `outcome=${up.outcome}`,
  );
  // D7. Điều kiện giương đường kéo: chuột không Shift, không ở chế độ Xoay.
  check(
    'D7. Chuột không Shift + chế độ di chuyển → giương đường kéo lăn',
    isSkeletonRollDragGesture({
      archetype: 'skeleton',
      shiftKey: false,
      pointerType: 'mouse',
      toolMode: 'translate',
    }) === true,
  );
  check(
    'D8. Giữ Shift + kéo → KHÔNG giương đường kéo lăn (đi đường xoay)',
    isSkeletonRollDragGesture({
      archetype: 'skeleton',
      shiftKey: true,
      pointerType: 'mouse',
      toolMode: 'translate',
    }) === false,
  );
  check(
    'D9. Chế độ Xoay bằng chuột → KHÔNG giương đường kéo lăn',
    isSkeletonRollDragGesture({
      archetype: 'skeleton',
      shiftKey: false,
      pointerType: 'mouse',
      toolMode: 'rotate',
    }) === false,
  );
  check(
    'D10. Cảm ứng kéo xương → giương đường kéo lăn (không cần Shift)',
    isSkeletonRollDragGesture({
      archetype: 'skeleton',
      shiftKey: false,
      pointerType: 'touch',
      toolMode: 'translate',
    }) === true,
  );
  check(
    'D11. Món khác (không phải xương) → không giương đường kéo xương',
    isSkeletonRollDragGesture({
      archetype: 'metal-tongs',
      shiftKey: false,
      pointerType: 'mouse',
      toolMode: 'translate',
    }) === false,
  );
}

function testStripBehindBenchBlocked(): void {
  console.log(
    'E. Dải sau bàn bị cấm (vòng 6 — xương không lăn vào sau tủ kính):',
  );
  // E1. Kéo từ góc phải (6,6; −3,3) về phía giữa phòng, đích (0; −2):
  // dải sau bàn bị cấm nên xương dừng ở mép phải dải (x ≈ 2,23), không
  // vào giữa phòng sau tủ.
  const toMiddle = computeSkeletonDragTarget(0, -2, 0, 0, 6.6, -3.3);
  check(
    'E1. Kéo về giữa phòng sau bàn → dừng ở mép phải dải sau bàn (x ≈ 2,23)',
    Math.abs(toMiddle.x - 2.23) < 0.01,
    `đích=(${toMiddle.x.toFixed(3)}, ${toMiddle.z.toFixed(3)})`,
  );
  // E2. Kéo dọc vách sau từ phải sang trái: không vượt qua mép dải.
  const alongWall = computeSkeletonDragTarget(0, -3.3, 0, 0, 6.6, -3.3);
  check(
    'E2. Kéo dọc vách sau sang trái → dừng ở mép phải dải (x ≈ 2,23)',
    Math.abs(alongWall.x - 2.23) < 0.01 &&
      Math.abs(alongWall.z - -3.3) < 0.01,
    `đích=(${alongWall.x.toFixed(3)}, ${alongWall.z.toFixed(3)})`,
  );
  // E3. Đích ngay sau tủ kính (0; −0,68) cũng bị đẩy ra ngoài dải.
  const behindCabinet = computeSkeletonDragTarget(0, -0.68, 0, 0, 6.6, -3.3);
  check(
    'E3. Đích sau tủ kính (0; −0,68) → bị đẩy ra khỏi dải sau bàn',
    behindCabinet.x >= 2.23 || behindCabinet.x <= -2.23,
    `đích=(${behindCabinet.x.toFixed(3)}, ${behindCabinet.z.toFixed(3)})`,
  );
  // E4. Sàn trống bên phải phòng vẫn lăn tự do (không bị cấm oan).
  const openFloor = computeSkeletonDragTarget(5.0, -2.0, 0, 0, 6.6, -3.3);
  check(
    'E4. Sàn trống bên phải → lăn đúng đích (5,0; −2,0)',
    Math.abs(openFloor.x - 5.0) < 0.01 &&
      Math.abs(openFloor.z - -2.0) < 0.01,
    `đích=(${openFloor.x.toFixed(3)}, ${openFloor.z.toFixed(3)})`,
  );
  // E5. Vị trí mặc định (6,6; −3,3) vẫn hợp lệ (ngoài dải cấm).
  const def = computeSkeletonDefaultPosition();
  check(
    'E5. Vị trí mặc định của xương vẫn ngoài dải cấm',
    isSkeletonFloorPositionClearOfBench(def.x, def.z) === true,
    `mặc định=(${def.x}, ${def.z})`,
  );
}

function testSharedDragPath(): void {
  console.log(
    'F. Đường kéo CHUNG ds (đợt sửa 7 — bỏ đường kéo riêng):',
  );
  // F1. Kéo tốc độ thường vào thân xương: xương bám đúng tay — mỗi
  // bước đích = điểm sàn dưới tay + offset bấm (sai số < 5 cm), y
  // luôn là cao độ sàn (SKELETON_POSITION_Y_M, world y = 0).
  const startX = 6.6;
  const startZ = -3.3;
  const grab = computeSkeletonGrabOffset(startX, startZ, 6.6, -3.25);
  const floorSteps: Array<[number, number]> = [
    [6.3, -2.9],
    [6.0, -2.5],
    [5.7, -2.1],
    [5.4, -1.7],
  ];
  let prevX = startX;
  let prevZ = startZ;
  let followsPointer = true;
  let maxStepJump = 0;
  for (const [fx, fz] of floorSteps) {
    const target = computeSkeletonDragTarget(
      fx,
      fz,
      grab.offsetX,
      grab.offsetZ,
      prevX,
      prevZ,
    );
    const err = Math.hypot(
      target.x - (fx + grab.offsetX),
      target.z - (fz + grab.offsetZ),
    );
    const stepJump = Math.hypot(target.x - prevX, target.z - prevZ);
    maxStepJump = Math.max(maxStepJump, stepJump);
    if (err >= 0.05) followsPointer = false;
    prevX = target.x;
    prevZ = target.z;
  }
  check(
    'F1. Kéo tốc độ thường: xương bám tay từng bước (sai số < 5 cm)',
    followsPointer,
    `đích cuối=(${prevX.toFixed(3)}, ${prevZ.toFixed(3)})`,
  );
  check(
    'F2. Kéo tốc độ thường: không nhảy vọt giữa các bước (< 0,6 m/bước)',
    maxStepJump < 0.6,
    `nhảy lớn nhất=${maxStepJump.toFixed(3)} m`,
  );
  check(
    'F3. Y xương LUÔN cố định ở mặt sàn (không lên nóc tủ)',
    SKELETON_POSITION_Y_M === -0.82 &&
      BENCH_SURFACE_Y + SKELETON_POSITION_Y_M === 0,
    `state y=${SKELETON_POSITION_Y_M}, world y=${BENCH_SURFACE_Y + SKELETON_POSITION_Y_M}`,
  );
  // F4. Kéo chậm từng bước nhỏ (5 cm/bước): lăn mượt, thả dừng đúng
  // chỗ — đích cuối = điểm thả đã kẹp (sai số < 1 cm).
  let slowX = startX;
  let slowZ = startZ;
  let smooth = true;
  let prevSlowX = startX;
  let prevSlowZ = startZ;
  for (let i = 1; i <= 10; i++) {
    const fx = startX - i * 0.05;
    const fz = startZ + i * 0.05;
    const target = computeSkeletonDragTarget(
      fx,
      fz,
      grab.offsetX,
      grab.offsetZ,
      prevSlowX,
      prevSlowZ,
    );
    const stepJump = Math.hypot(
      target.x - prevSlowX,
      target.z - prevSlowZ,
    );
    if (stepJump > 0.1) smooth = false;
    prevSlowX = target.x;
    prevSlowZ = target.z;
    slowX = target.x;
    slowZ = target.z;
  }
  check(
    'F4. Kéo chậm 10 bước × 5 cm: lăn mượt, không giật (mỗi bước ≤ 10 cm)',
    smooth,
    `đích cuối=(${slowX.toFixed(3)}, ${slowZ.toFixed(3)})`,
  );
  check(
    'F5. Thả sau kéo chậm: dừng đúng chỗ thả đã kẹp (sai số < 1 cm)',
    Math.abs(slowX - (startX - 0.5 + grab.offsetX)) < 0.01 &&
      Math.abs(slowZ - (startZ + 0.5 + grab.offsetZ)) < 0.01,
    `đích=(${slowX.toFixed(3)}, ${slowZ.toFixed(3)})`,
  );
  // F6. Vòng xanh: tia ngắm cung xa của vòng (qua chân đế) — kiểm tra
  // giải tích TRÊN MẶT SÀN (y = 0) cho radial trong dải hẹp
  // 0,7–1,3 lần bán kính; kiểm tra cũ trên mặt bàn (y = 0,82) cho
  // radial SAI hẳn (đây là lỗi vòng 6: vòng không bắt được).
  const ringRadiusM = 0.29;
  const centerX = 6.6;
  const centerZ = -3.3;
  const camPos = new THREE.Vector3(6.6, 2.0, 0.5);
  const farArc = new THREE.Vector3(centerX, 0, centerZ - ringRadiusM);
  const ringRay = new THREE.Ray();
  ringRay.origin.copy(camPos);
  ringRay.direction.copy(farArc).sub(camPos).normalize();
  const onFloor = analyticRingHitM(ringRay, centerX, centerZ, 0);
  const onBench = analyticRingHitM(ringRay, centerX, centerZ, 0.82);
  check(
    'F6. Tia ngắm cung xa vòng: mặt sàn y = 0 cho radial đúng trong dải 0,7–1,3× bán kính',
    onFloor !== null &&
      onFloor.radialM >= 0.7 * ringRadiusM &&
      onFloor.radialM <= 1.3 * ringRadiusM,
    `radial sàn=${onFloor?.radialM.toFixed(3)} m`,
  );
  check(
    'F7. Cùng tia đó trên mặt bàn y = 0,82: radial SAI ngoài dải (lỗi cũ)',
    onBench === null ||
      onBench.radialM < 0.7 * ringRadiusM ||
      onBench.radialM > 1.3 * ringRadiusM,
    `radial bàn=${onBench?.radialM.toFixed(3)} m`,
  );
  // F8. Ưu tiên vòng cho xương: tia tới cung xa chạm chân đế TRƯỚC
  // (bodyHit 4,22 m < ringHit 4,55 m) nhưng vòng vẫn thắng khi đã xác
  // nhận nằm trong dải vành sàn; không ưu tiên thì thân thắng (lỗi cũ).
  const ringHitDistance = ringRay.origin.distanceTo(farArc);
  const bodyHitDistance = 4.22;
  check(
    'F8. Xương + tia trong dải vành sàn → kéo vòng = XOAY (thắng cả khi thân gần hơn)',
    shouldGrabRotateRing(ringHitDistance, bodyHitDistance, 'translate', true) ===
      true &&
      shouldGrabRotateRing(ringHitDistance, bodyHitDistance, 'translate', false) ===
        false,
    `vòng=${ringHitDistance.toFixed(2)} m, thân=${bodyHitDistance} m`,
  );
  // F9. Phân loại lúc nhả tay trong thế giới đường chung ds: đang kéo
  // (ds.isDragging còn true lúc pointerup chạy trước khối ds) thì
  // KHÔNG mở thẻ nhầm; chạm nhẹ chưa kéo thì mở thẻ như cũ.
  check(
    'F9. Đang kéo qua ds lúc nhả tay → không mở thẻ (none)',
    classifySkeletonPointerEnd({
      movedPx: 3,
      dragHasMoved: false,
      isDragging: true,
    }) === 'none',
  );
  check(
    'F10. Chạm nhẹ < 6 px, không kéo → mở thẻ tên + chức năng',
    classifySkeletonPointerEnd({
      movedPx: 3,
      dragHasMoved: false,
      isDragging: false,
    }) === 'tap-select',
  );
}

async function main(): Promise<void> {
  testGrabOffset();
  testDragTarget();
  testBasePartNames();
  testTapVsDragMachine();
  testStripBehindBenchBlocked();
  testSharedDragPath();
  console.log(`\nkeo-lan-xuong-nguoi: ${checks - failures}/${checks} kiểm tra đạt.`);
  if (failures > 0) {
    console.log(`THẤT BẠI: ${failures} kiểm tra.`);
    process.exitCode = 1;
  } else {
    console.log('Tất cả kiểm tra đều đạt.');
  }
}

void main();
