/**
 * Test bay camera tới dụng cụ khi chọn + cờ chặn bay của cú bấm nhãn.
 * Chạy bằng: npx tsx kiem-thu/bay-camera-khi-chon.test.ts
 * (File này cũng phải sạch khi `npm run lint`.)
 *
 * BỐI CẢNH (lỗi Preview vòng 5, 05/12/2026): bấm nhãn thì camera đứng
 * yên (đạt), nhưng chọn bằng chip bàn / tìm kiếm thì camera CŨNG đứng
 * yên, không bay tới dụng cụ đó.
 *
 * Truy vết đường chạy thật cho thấy HAI vấn đề riêng biệt:
 *  1. Cờ chặn bay bị kẹt: cờ boolean — bấm nhãn vào món ĐANG được chọn
 *     thì activeInstance không đổi nên effect không chạy, cờ còn true;
 *     lần chọn sau (bằng chip/tìm kiếm) tiêu thụ cờ cũ và chặn luôn cú
 *     bay của nó. Sửa: cờ gắn theo instanceId + chỉ đặt khi lựa chọn
 *     thực sự đổi; effect luôn dọn cờ sau khi đọc.
 *  2. Với dụng cụ THƯỜNG thì trước đây CHƯA TỪNG có cơ chế bay tới khi
 *     chọn — cú bay duy nhất khi chọn là vào/ra chế độ xem xương.
 *     Sửa (vòng 6): thêm bay tới dụng cụ thường khi chọn qua chip /
 *     tìm kiếm / bấm trực tiếp; bấm nhãn vẫn đứng yên; đặt món mới lên
 *     bàn thì không bay; commit vị trí sau khi kéo không bay lại.
 *
 * Gồm:
 *  A. Cờ chặn chỉ đặt khi lựa chọn thực sự đổi (bấm nhãn vào món đang
 *     chọn thì không đặt — không có cú bay nào để chặn).
 *  B. Cờ chỉ chặn đúng món được bấm nhãn (không kẹt sang lần chọn khác).
 *  C. Mô phỏng đúng trình tự vòng 5: bấm nhãn → chọn bằng chip → chọn
 *     bằng tìm kiếm → bấm nhãn lần 2 (cờ không kẹt).
 *  D. Quyết định bay tới dụng cụ thường (chip/tìm kiếm/bấm trực tiếp
 *     bay; nhãn không bay; vừa đặt món mới không bay; kéo không bay).
 *  E. Đích bay: ngắm tâm món, giữ hướng nhìn hiện tại, khoảng cách
 *     theo kích thước món, kẹp trong phòng.
 */

import {
  computeFlyToInstanceGoal,
  isCameraFlySuppressed,
  shouldFlyToSelectedInstance,
  shouldSetCameraFlySuppress,
  type CameraFlySuppress,
} from '../src/phong-lab-3d/bay-camera-toi-dung-cu';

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

function approx(a: number, b: number, eps = 1e-6): boolean {
  return Math.abs(a - b) <= eps;
}

function testSuppressFlagSet(): void {
  console.log('A. Cờ chặn chỉ đặt khi lựa chọn thực sự đổi:');
  check(
    'A1. Bấm nhãn món khác món đang chọn → đặt cờ',
    shouldSetCameraFlySuppress({
      labelInstanceId: 'inst-kep',
      selectedInstanceId: 'inst-xuong',
    }) === true,
  );
  check(
    'A2. Bấm nhãn vào món ĐANG được chọn → KHÔNG đặt cờ (không có cú bay nào để chặn)',
    shouldSetCameraFlySuppress({
      labelInstanceId: 'inst-kep',
      selectedInstanceId: 'inst-kep',
    }) === false,
  );
  check(
    'A3. Chưa chọn gì, bấm nhãn món đầu tiên → đặt cờ',
    shouldSetCameraFlySuppress({
      labelInstanceId: 'inst-kep',
      selectedInstanceId: null,
    }) === true,
  );
}

function testSuppressFlagScope(): void {
  console.log('B. Cờ chỉ chặn đúng món được bấm nhãn:');
  const flag: CameraFlySuppress = { instanceId: 'inst-kep' };
  check(
    'B1. Cờ của món A + đang chọn A → chặn bay',
    isCameraFlySuppressed(flag, 'inst-kep') === true,
  );
  check(
    'B2. Cờ của món A + đang chọn B → KHÔNG chặn (cờ không kẹt sang món khác)',
    isCameraFlySuppressed(flag, 'inst-natri') === false,
  );
  check(
    'B3. Không có cờ → không chặn',
    isCameraFlySuppressed(null, 'inst-kep') === false,
  );
  check(
    'B4. Có cờ nhưng chưa chọn gì → không chặn',
    isCameraFlySuppressed(flag, null) === false,
  );
}

/**
 * Mô phỏng effect theo dõi activeInstance qua đúng trình tự vòng 5:
 * nhãn → chip → tìm kiếm → nhãn lần 2. Effect đọc cờ (chỉ chặn khi
 * đúng món) rồi dọn cờ ngay — cờ không bao giờ sống qua 2 lần chọn.
 */
function testRound5Sequence(): void {
  console.log('C. Mô phỏng trình tự vòng 5 (nhãn → chip → tìm kiếm → nhãn lần 2):');
  let flag: CameraFlySuppress = null;
  let selected: string | null = 'inst-xuong'; // sau các lần kéo xương ở mục 1
  const effectReadsFlag = (activeId: string | null): boolean => {
    const suppressed = isCameraFlySuppressed(flag, activeId);
    flag = null; // effect luôn dọn cờ sau khi đọc
    return suppressed;
  };
  // C1. Bấm nhãn "Kẹp gắp kim loại dài (Panh)": món khác món đang chọn
  // → đặt cờ {kep}; chọn đổi sang kep → effect chặn bay (đạt).
  if (
    shouldSetCameraFlySuppress({
      labelInstanceId: 'inst-kep',
      selectedInstanceId: selected,
    })
  ) {
    flag = { instanceId: 'inst-kep' };
  }
  selected = 'inst-kep';
  check(
    'C1. Bấm nhãn kẹp → camera đứng yên (cờ chặn đúng cú này)',
    effectReadsFlag(selected) === true,
  );
  // C2. Bấm chip "Kim loại Natri": chip không đặt cờ; chọn đổi sang
  // natri → effect không chặn → bay tới (trước đây cờ kẹt chặn mất).
  selected = 'inst-natri';
  check(
    'C2. Chọn bằng chip (món khác) → KHÔNG bị chặn, bay tới dụng cụ',
    effectReadsFlag(selected) === false,
  );
  // C3. Chọn "Dao cắt Natri" bằng tìm kiếm: cũng bay tới.
  selected = 'inst-dao';
  check(
    'C3. Chọn bằng tìm kiếm (món khác) → KHÔNG bị chặn, bay tới dụng cụ',
    effectReadsFlag(selected) === false,
  );
  // C4. Bấm nhãn "Dao cắt Natri" lần 2 (món ĐANG được chọn): không đặt
  // cờ (A2) nên không có cờ kẹt lại cho lần chọn sau.
  const setAgain = shouldSetCameraFlySuppress({
    labelInstanceId: 'inst-dao',
    selectedInstanceId: selected,
  });
  check(
    'C4. Bấm nhãn lần 2 vào món đang chọn → không đặt cờ mới (cờ không kẹt)',
    setAgain === false && flag === null,
  );
  // C5. Sau đó chọn bằng chip món khác nữa: vẫn bay bình thường.
  selected = 'inst-kep';
  check(
    'C5. Chọn bằng chip sau nhãn lần 2 → vẫn bay (không bị cờ cũ chặn)',
    effectReadsFlag(selected) === false,
  );
}

function testShouldFly(): void {
  console.log('D. Quyết định bay tới dụng cụ thường:');
  const base = {
    archetype: 'metal-tongs',
    suppressFly: false,
    instanceId: 'inst-natri',
    lastSelectedInstanceId: 'inst-kep',
    wasKnownInstance: true,
    isDragging: false,
  };
  check(
    'D1. Chọn bằng chip/tìm kiếm (món thường đã có, khác món trước) → bay',
    shouldFlyToSelectedInstance(base) === true,
  );
  check(
    'D2. Bấm nhãn (cờ chặn) → không bay',
    shouldFlyToSelectedInstance({ ...base, suppressFly: true }) === false,
  );
  check(
    'D3. Vừa đặt món mới lên bàn (chưa có ở lần render trước) → không bay',
    shouldFlyToSelectedInstance({ ...base, wasKnownInstance: false }) ===
      false,
  );
  check(
    'D4. Chỉ commit vị trí sau khi kéo (cùng instanceId) → không bay lại',
    shouldFlyToSelectedInstance({
      ...base,
      lastSelectedInstanceId: 'inst-natri',
    }) === false,
  );
  check(
    'D5. Đang kéo món → không bay',
    shouldFlyToSelectedInstance({ ...base, isDragging: true }) === false,
  );
  check(
    'D6. Bộ xương → không bay bằng đường này (xương có đường bay riêng)',
    shouldFlyToSelectedInstance({ ...base, archetype: 'skeleton' }) === false,
  );
  check(
    'D7. Bỏ chọn (không còn instance) → không bay',
    shouldFlyToSelectedInstance({ ...base, instanceId: null }) === false,
  );
}

function testFlyGoal(): void {
  console.log('E. Đích bay tới dụng cụ:');
  const goal = computeFlyToInstanceGoal({
    center: { x: 0.3, y: 0.9, z: 0.1 },
    sizeM: 0.25,
    viewDir: { x: 0, y: -0.2, z: -1 },
  });
  check(
    'E1. Đích ngắm đúng tâm món',
    approx(goal.target.x, 0.3) &&
      approx(goal.target.y, 0.9) &&
      approx(goal.target.z, 0.1),
    `target=(${goal.target.x}, ${goal.target.y}, ${goal.target.z})`,
  );
  const dist = Math.hypot(
    goal.position.x - goal.target.x,
    goal.position.y - goal.target.y,
    goal.position.z - goal.target.z,
  );
  check(
    'E2. Khoảng cách bay theo kích thước món (0,25 m → 0,85 m tối thiểu)',
    approx(dist, 0.85, 0.01),
    `dist=${dist.toFixed(3)} m`,
  );
  const bigGoal = computeFlyToInstanceGoal({
    center: { x: 0, y: 1.0, z: 0 },
    sizeM: 1.5,
    viewDir: { x: 0, y: 0, z: -1 },
  });
  const bigDist = Math.hypot(
    bigGoal.position.x - bigGoal.target.x,
    bigGoal.position.y - bigGoal.target.y,
    bigGoal.position.z - bigGoal.target.z,
  );
  check(
    'E3. Món lớn (1,5 m) → khoảng cách bay tối đa 2,6 m',
    approx(bigDist, 2.6, 0.01),
    `dist=${bigDist.toFixed(3)} m`,
  );
  // Camera đứng trên hướng nhìn hiện tại (chỉ tiến lại gần, không xoay
  // vòng): vị trí bay nằm sau tâm món theo hướng nhìn (z lớn hơn tâm
  // vì viewDir z = −1).
  check(
    'E4. Vị trí bay nằm trên hướng nhìn hiện tại (sau tâm món, không xoay vòng)',
    goal.position.z > goal.target.z && approx(goal.position.x, 0.3, 0.01),
    `pos=(${goal.position.x.toFixed(2)}, ${goal.position.y.toFixed(2)}, ${goal.position.z.toFixed(2)})`,
  );
  // Đích kẹp trong phòng: tâm món sát tường sau thì vị trí bay không
  // vượt vách (z ≤ 5,8; y ∈ [0,3; 3,0]).
  const edgeGoal = computeFlyToInstanceGoal({
    center: { x: 6.6, y: 1.7, z: -3.3 },
    sizeM: 0.5,
    viewDir: { x: 0.7, y: -0.2, z: -0.7 },
  });
  check(
    'E5. Đích bay kẹp trong giới hạn phòng (x ≤ 6,6; y ∈ [0,3; 3,0]; z ≥ −3,5)',
    edgeGoal.position.x <= 6.6 &&
      edgeGoal.position.y >= 0.3 &&
      edgeGoal.position.y <= 3.0 &&
      edgeGoal.position.z >= -3.5,
    `pos=(${edgeGoal.position.x.toFixed(2)}, ${edgeGoal.position.y.toFixed(2)}, ${edgeGoal.position.z.toFixed(2)})`,
  );
}

testSuppressFlagSet();
testSuppressFlagScope();
testRound5Sequence();
testShouldFly();
testFlyGoal();

console.log(`\nbay-camera-khi-chon: ${checks - failures}/${checks} kiểm tra đạt.`);
if (failures > 0) {
  console.log(`THẤT BẠI: ${failures} kiểm tra.`);
  process.exitCode = 1;
} else {
  console.log('Tất cả kiểm tra đều đạt.');
}
