/**
 * Test góc nhìn camera MẶC ĐỊNH khi mở app (Tran yêu cầu 05/12/2026):
 * mở app lên phải thấy bộ xương đứng góc phải phòng NGAY.
 * Chạy bằng: npx tsx kiem-thu/camera-mac-dinh.test.ts
 * (File này cũng phải sạch khi `npm run lint`.)
 *
 * Chiếu các điểm mốc qua camera phối cảnh THẬT (THREE.PerspectiveCamera,
 * FOV dọc 54° màn ngang / 50° màn dọc — đúng giá trị LabViewport3D dùng):
 *  A. Desktop: xương (đầu/chân đế) + bàn + toàn bộ bảng đen + ổ điện âm
 *     sàn đều trong khung, cả 16:9 lẫn 4:3.
 *  B. Mobile dọc (tỉ lệ 0,50 → 0,43): xương (đầu/chân đế/mép đế phải) +
 *     bàn + ổ điện trong khung.
 *  C. Khoảng cách camera–điểm ngắm < OrbitControls maxDistance 8,5 m
 *     (không bị bóp lại khi mở app) và camera nằm trong phòng.
 */

import * as THREE from 'three';
import {
  getDefaultCameraView,
  ORBIT_ROTATE_SPEED,
  resolveCameraPreset,
} from '../src/phong-lab-3d/goc-nhin-mac-dinh';
import {
  computeSkeletonDefaultPosition,
  SKELETON_HEIGHT_M,
} from '../src/phong-lab-3d/xuong-nguoi/du-lieu';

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

/** Chiếu 1 điểm qua camera thật, trả về true nếu nằm trong khung (có biên 2%). */
function inFrame(
  cam: THREE.PerspectiveCamera,
  p: [number, number, number],
): boolean {
  const v = new THREE.Vector3(p[0], p[1], p[2]).project(cam);
  return Math.abs(v.x) <= 0.98 && Math.abs(v.y) <= 0.98 && v.z > -1 && v.z < 1;
}

function makeCam(
  view: { position: [number, number, number]; target: [number, number, number] },
  fovDeg: number,
  aspect: number,
): THREE.PerspectiveCamera {
  const cam = new THREE.PerspectiveCamera(fovDeg, aspect, 0.02, 40);
  cam.position.set(view.position[0], view.position[1], view.position[2]);
  cam.lookAt(view.target[0], view.target[1], view.target[2]);
  cam.updateMatrixWorld(true);
  return cam;
}

function testDesktop(): void {
  console.log('A. Desktop — mở app thấy xương + bàn + bảng đen + ổ điện:');
  const skel = computeSkeletonDefaultPosition();
  const points: Array<{ name: string; p: [number, number, number] }> = [
    { name: 'đầu xương', p: [skel.x, SKELETON_HEIGHT_M, skel.z] },
    { name: 'chân đế xương', p: [skel.x, 0.05, skel.z] },
    { name: 'mép đế phải', p: [skel.x + 0.35, 0, skel.z] },
    { name: 'tâm bàn', p: [0, 0.82, 0] },
    { name: 'mép trên bảng đen (giữa)', p: [0, 3.1, -3.73] },
    { name: 'mép trên bảng đen (trái)', p: [-2.4, 3.1, -3.73] },
    { name: 'mép trên bảng đen (phải)', p: [2.4, 3.1, -3.73] },
    { name: 'ổ điện âm sàn', p: [0.3, 0.02, 0.28] },
  ];
  const view = getDefaultCameraView(false);
  for (const aspect of [16 / 9, 4 / 3]) {
    const cam = makeCam(view, 54, aspect);
    const missing = points.filter((pt) => !inFrame(cam, pt.p)).map((pt) => pt.name);
    check(
      `A1. Màn ngang ${aspect.toFixed(2)}: đủ 8 điểm mốc trong khung`,
      missing.length === 0,
      missing.length > 0 ? `thiếu: ${missing.join(', ')}` : undefined,
    );
  }
  check(
    'A2. Vị trí xương mặc định đúng (6,6; −3,3) góc phải sát tường',
    Math.abs(skel.x - 6.6) < 0.01 && Math.abs(skel.z - -3.3) < 0.01,
    `got (${skel.x}, ${skel.z})`,
  );
}

function testPortrait(): void {
  console.log('B. Mobile dọc — mở app thấy xương + bàn + ổ điện:');
  const skel = computeSkeletonDefaultPosition();
  const points: Array<{ name: string; p: [number, number, number] }> = [
    { name: 'đầu xương', p: [skel.x, SKELETON_HEIGHT_M, skel.z] },
    { name: 'chân đế xương', p: [skel.x, 0.05, skel.z] },
    { name: 'mép đế phải', p: [skel.x + 0.35, 0, skel.z] },
    { name: 'tâm bàn', p: [0, 0.82, 0] },
    { name: 'ổ điện âm sàn', p: [0.3, 0.02, 0.28] },
  ];
  const view = getDefaultCameraView(true);
  for (const aspect of [0.5, 9 / 19.5, 0.45, 0.43]) {
    const cam = makeCam(view, 50, aspect);
    const missing = points.filter((pt) => !inFrame(cam, pt.p)).map((pt) => pt.name);
    check(
      `B1. Màn dọc tỉ lệ ${aspect.toFixed(2)}: đủ 5 điểm mốc trong khung`,
      missing.length === 0,
      missing.length > 0 ? `thiếu: ${missing.join(', ')}` : undefined,
    );
  }
}

function testDistanceAndRoom(): void {
  console.log('C. Khoảng cách + camera trong phòng:');
  for (const portrait of [false, true]) {
    const view = getDefaultCameraView(portrait);
    const dx = view.position[0] - view.target[0];
    const dy = view.position[1] - view.target[1];
    const dz = view.position[2] - view.target[2];
    const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
    check(
      `C1. ${portrait ? 'Dọc' : 'Ngang'}: khoảng cách camera–điểm ngắm ${dist.toFixed(2)} m < maxDistance 8,5 m`,
      dist < 8.5,
      `got ${dist.toFixed(2)}`,
    );
    check(
      `C2. ${portrait ? 'Dọc' : 'Ngang'}: camera trong phòng (x ±6,6; y 0,15–3,95; z −3,5–5,8)`,
      Math.abs(view.position[0]) <= 6.6 &&
        view.position[1] >= 0.15 &&
        view.position[1] <= 3.95 &&
        view.position[2] >= -3.5 &&
        view.position[2] <= 5.8,
      `got (${view.position.join(', ')})`,
    );
  }
}

function testCameraPresets(): void {
  console.log(
    'D. Preset góc nhìn + nút "Đặt lại góc nhìn" (vòng 6 — lỗi phụ Preview vòng 5):',
  );
  const defLandscape = getDefaultCameraView(false);
  const presetDefault = resolveCameraPreset('default', false);
  check(
    'D1. Preset \'default\' (ngang) = đúng góc mặc định khi mở app',
    approx(presetDefault.position[0], defLandscape.position[0]) &&
      approx(presetDefault.position[1], defLandscape.position[1]) &&
      approx(presetDefault.position[2], defLandscape.position[2]) &&
      approx(presetDefault.target[0], defLandscape.target[0]) &&
      approx(presetDefault.target[1], defLandscape.target[1]) &&
      approx(presetDefault.target[2], defLandscape.target[2]),
    `preset=(${presetDefault.position.join(', ')}) ngắm (${presetDefault.target.join(', ')})`,
  );
  const defPortrait = getDefaultCameraView(true);
  const presetDefaultPortrait = resolveCameraPreset('default', true);
  check(
    'D2. Preset \'default\' (dọc) = đúng góc mặc định màn dọc',
    approx(presetDefaultPortrait.position[0], defPortrait.position[0]) &&
      approx(presetDefaultPortrait.target[0], defPortrait.target[0]),
    `preset=(${presetDefaultPortrait.position.join(', ')})`,
  );
  // 'room-overview' và 'bench-close' giữ đúng giá trị cũ (chỉ dời từ
  // handler vào resolveCameraPreset, không đổi số).
  const room = resolveCameraPreset('room-overview', false);
  check(
    'D3. Preset \'room-overview\' (ngang) giữ giá trị cũ (0; 3,0; 4,8) ngắm (0,8; 0,7; −0,5)',
    approx(room.position[0], 0) &&
      approx(room.position[1], 3.0) &&
      approx(room.position[2], 4.8) &&
      approx(room.target[0], 0.8) &&
      approx(room.target[1], 0.7) &&
      approx(room.target[2], -0.5),
    `preset=(${room.position.join(', ')}) ngắm (${room.target.join(', ')})`,
  );
  const bench = resolveCameraPreset('bench-close', false);
  check(
    'D4. Preset \'bench-close\' (ngang) giữ giá trị cũ (0; 2,10; 2,9) ngắm (0; 1,08; −0,55)',
    approx(bench.position[0], 0) &&
      approx(bench.position[1], 2.1, 0.001) &&
      approx(bench.position[2], 2.9) &&
      approx(bench.target[0], 0) &&
      approx(bench.target[1], 1.08, 0.001) &&
      approx(bench.target[2], -0.55),
    `preset=(${bench.position.join(', ')}) ngắm (${bench.target.join(', ')})`,
  );
  check(
    'D5. Preset \'default\' khác hẳn \'bench-close\' (reset về góc mặc định, không phải góc sát bàn)',
    Math.hypot(
      presetDefault.position[0] - bench.position[0],
      presetDefault.position[1] - bench.position[1],
      presetDefault.position[2] - bench.position[2],
    ) > 1.0,
    `default z=${presetDefault.position[2]} — bench-close z=${bench.position[2]}`,
  );
  check(
    'D6. Độ nhạy kéo xoay camera tăng lên 0,35 (mặc định three.js là 1,0) — vòng 8 sửa lỗi phụ vòng 7 (0,22 quá chậm trên khung Preview cao ~1400 px)',
    approx(ORBIT_ROTATE_SPEED, 0.35) && ORBIT_ROTATE_SPEED < 1.0,
    `ORBIT_ROTATE_SPEED=${ORBIT_ROTATE_SPEED}`,
  );
  // Đợt sửa 8: công thức three.js r186 — góc xoay = 2π × Δx / chiều
  // cao canvas × rotateSpeed. 0,35 cho 250 px: khung cao 450 px →
  // ~70° (dưới mức ~90–110° của 0,55 cũ), khung cao 900 px → ~35°,
  // khung cao 1400 px (khung Preview thực tế của người kiểm tra, 0,22
  // chỉ cho ~14°) → ~22° — vừa tay, không chậm.
  const dragPx = 250;
  const angleAt450 = (2 * Math.PI * dragPx) / 450 * ORBIT_ROTATE_SPEED;
  const angleAt900 = (2 * Math.PI * dragPx) / 900 * ORBIT_ROTATE_SPEED;
  const angleAt1400 = (2 * Math.PI * dragPx) / 1400 * ORBIT_ROTATE_SPEED;
  check(
    'D7. Kéo ngang 250 px xoay ≤ ~70° trên canvas cao 450 px (khung Preview ngắn — không vọt như 0,55 cũ)',
    angleAt450 <= (70 * Math.PI) / 180 + 0.01,
    `góc=${((angleAt450 * 180) / Math.PI).toFixed(1)}°`,
  );
  check(
    'D8. Kéo ngang 250 px vẫn xoay đủ cảm nhận (> 15°) trên canvas cao 900 px',
    angleAt900 > (15 * Math.PI) / 180,
    `góc=${((angleAt900 * 180) / Math.PI).toFixed(1)}°`,
  );
  check(
    'D9. Kéo ngang 250 px trên canvas cao 1400 px (khung Preview thực tế) xoay 15–45° — vừa tay, không chậm như 0,22 (~14°)',
    angleAt1400 > (15 * Math.PI) / 180 &&
      angleAt1400 < (45 * Math.PI) / 180,
    `góc=${((angleAt1400 * 180) / Math.PI).toFixed(1)}°`,
  );
}

function approx(a: number, b: number, eps = 1e-9): boolean {
  return Math.abs(a - b) <= eps;
}

async function main(): Promise<void> {
  testDesktop();
  testPortrait();
  testDistanceAndRoom();
  testCameraPresets();
  console.log(`\ndefaultCamera: ${checks - failures}/${checks} kiểm tra đạt.`);
  if (failures > 0) {
    console.log(`THẤT BẠI: ${failures} kiểm tra.`);
    process.exitCode = 1;
  } else {
    console.log('Tất cả kiểm tra đều đạt.');
  }
}

void main();
