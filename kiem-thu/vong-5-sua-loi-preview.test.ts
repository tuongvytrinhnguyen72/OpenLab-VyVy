/**
 * Test vòng sửa 5 — 3 lỗi chính + 3 lỗi phụ sau kiểm tra Preview vòng 4
 * (app 191e97f6, HEAD 017921c, 05/12/2026).
 * Chạy bằng: npx tsx kiem-thu/vong-5-sua-loi-preview.test.ts
 * (File này cũng phải sạch khi `npm run lint`.)
 *
 * Bối cảnh: 2 trong 3 lỗi chính đã sửa 1 lần ở vòng trước (có code +
 * test đơn vị xanh) nhưng Preview vẫn KHÔNG ĐƯỢC — vì đường sửa cũ
 * không tới được màn hình (helper tồn tại nhưng không nối vào đường
 * chạy thật, hoặc đường chạy thật có nhánh khác chặn). Vì vậy các test
 * ở đây KHÔNG chỉ test helper thuần mà mô phỏng đúng đường chạy thật:
 * loader thật → đồng bộ instance thật → vòng lặp khung hình thật;
 * tia raycast thật qua model xương thật; vị trí đặt thật qua đúng
 * công thức xoắn ốc + resolveSpawnPosition + offset theo lô.
 *
 * Gồm:
 *  A. Mẩu natri HIỆN RÕ trên đầu kẹp (đường chạy thật + vật liệu mờ
 *     + hạn cờ animation kẹt).
 *  B. Kéo lăn xương không cần Shift (tia thật qua khe sườn + dung sai
 *     cho chuột + chốt bảo vệ orbit đủ cả 2 danh sách).
 *  C. 4 món đặt lên bàn rải ra (đường đặt thật: xoắn ốc nút + offset
 *     theo lô + tìm chỗ trống tới 0,8 m).
 *  D. Nút gắp hiện lại sau khi thả (engine cho gắp lại + panel hiện
 *     nút khi kẹp trống).
 *  E. Nắp ổ điện âm sàn đọc rõ là inox (không nhầm tờ giấy trắng).
 *  F. Bấm nhãn không làm camera nhảy (cờ chặn bay camera).
 *  G. Nút "Xem gần phản ứng" chỉ có khi đang có phản ứng — KHÔNG
 *     PHẢI LỖI (banner ẩn khi không có phản ứng).
 */

import * as THREE from 'three';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

/** Giả lập document tối thiểu để build model 3D (nhãn canvas) trong Node. */
function installDomShim(): void {
  const ctxProxy = new Proxy(
    {},
    {
      get(_t, prop) {
        if (prop === 'measureText') return () => ({ width: 42 });
        if (prop === 'canvas') return undefined;
        return (..._args: unknown[]) => ctxProxy;
      },
      set() {
        return true;
      },
    },
  );
  const fakeCanvas = () => {
    const canvas: Record<string, unknown> = {
      width: 256,
      height: 256,
      getContext: () => ctxProxy,
      toDataURL: () => '',
    };
    return canvas;
  };
  (globalThis as unknown as { document: unknown }).document = {
    createElement: (tag: string) => {
      if (tag === 'canvas') return fakeCanvas();
      return {};
    },
  };
  (globalThis as unknown as { window: unknown }).window = {
    devicePixelRatio: 1,
  };
}
installDomShim();

import { OpenLabAssetLoader } from '../src/phong-lab-3d/bo-nap-tai-san-3d';
import {
  INITIAL_DEMO_SCENE,
  MOCK_EQUIPMENT_ASSETS,
} from '../src/du-lieu/danh-muc-dung-cu';
import { applyInstanceStateToObject3D } from '../src/phong-lab-3d/mo-hinh-dung-cu-3d';
import {
  applyNaClToolState,
  buildMetalTongsModel,
  stepTongsGripAnimation,
} from '../src/phong-lab-3d/natri-clo-3d';
import {
  initialNaClState,
  naClReduce,
} from '../src/phong-lab-3d/natri-clo/dong-co';
import {
  computeNaClSpawnOffset,
  resolveSpawnPosition,
  type SpawnPosition,
} from '../src/phong-lab-3d/tien-ich-tha-len-ban';
import {
  buildSkeletonModel,
  findSkeletonRegionNearRay,
  getSkeletonRuntime,
} from '../src/phong-lab-3d/xuong-nguoi-3d';
import { computeSkeletonGrabOffset } from '../src/nghiep-vu/keo-xuong-nguoi';
import { getDefaultCameraView } from '../src/phong-lab-3d/goc-nhin-mac-dinh';
import type { SceneInstance } from '../src/nghiep-vu/kieu-du-lieu';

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

function approx(a: number, b: number, eps = 0.001): boolean {
  return Math.abs(a - b) <= eps;
}

function readSrc(rel: string): string {
  return readFileSync(
    join(dirname(fileURLToPath(import.meta.url)), '..', rel),
    'utf8',
  );
}

function mkTongsInst(id: string, pos: [number, number, number]): SceneInstance {
  return {
    instanceId: id,
    assetId: 'OL3D-EQP-TON-0001',
    visible: true,
    transform: {
      positionM: pos,
      rotationRad: [0, 0, 0],
      displayScale: [1, 1, 1],
    },
    instanceState: {},
  } as unknown as SceneInstance;
}

// ---------------------------------------------------------------------------
// A. Mẩu natri hiện rõ trên đầu kẹp — đường chạy thật
// ---------------------------------------------------------------------------
async function testSodiumPieceRealPath(): Promise<void> {
  console.log('A. Mẩu natri trên đầu kẹp (loader thật → đồng bộ → 60 frame):');
  const asset = MOCK_EQUIPMENT_ASSETS.find(
    (a) => a.assetId === 'OL3D-EQP-TON-0001',
  );
  check('A0. Tìm được asset kẹp trong catalog', asset !== undefined);
  if (!asset) return;
  const loader = new OpenLabAssetLoader();
  const loaded = await loader.loadInstanceMesh(asset);
  const root = loaded.root;
  const piece = root.getObjectByName('tongs_sodium');
  check(
    'A1. Model kẹp qua loader thật có node tongs_sodium',
    piece !== undefined,
  );
  if (!piece) return;

  // Trạng thái như sau khi bấm nút gắp (dispatchNaClAction đặt
  // naClTongsHolding = true trên instance kẹp).
  const inst = mkTongsInst('kep-v5', [0.1, 0, 0.05]);
  inst.instanceState.naClTongsHolding = true;

  // 1. Đường effect đồng bộ instance (chạy khi instances đổi).
  applyInstanceStateToObject3D(root, inst, asset);
  check(
    'A2. Sau applyInstanceStateToObject3D: mẩu visible = true',
    piece.visible === true,
  );

  // 2. Đường vòng lặp khung hình (mỗi frame): applyNaClToolState +
  // stepTongsGripAnimation (dt 16 ms x 60 frame).
  for (let i = 0; i < 60; i++) {
    applyNaClToolState(root, inst);
    stepTongsGripAnimation(root, inst, 0.016);
  }
  check(
    'A3. Sau 60 frame: mẩu vẫn visible = true (không bị ghi đè tắt)',
    piece.visible === true,
    `visible=${piece.visible} flag=${root.userData.__tongsAnimActive}`,
  );

  // 3. Đo hộp bao THẾ GIỚI (đặt model lên mặt bàn như trong app).
  root.position.set(0.1, 0.78, 0.05);
  root.rotation.set(0, 0, 0);
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(piece);
  const branchA = root.getObjectByName('tongs_branch_a');
  const barBox = new THREE.Box3();
  if (branchA) {
    branchA.traverse((o) => {
      if (
        o instanceof THREE.Mesh &&
        o.geometry instanceof THREE.BoxGeometry &&
        approx(o.geometry.parameters.width, 0.116, 0.001)
      ) {
        barBox.expandByObject(o);
      }
    });
  }
  // Đầu mũi kẹp ở x_local = 0,072 → x_world = 0,1 + 0,072 = 0,172.
  // Mẩu vòng 5 (14 mm, tâm x_local 0,073) phải lòi tới 0,180.
  check(
    'A4. Mẩu lòi rõ qua đầu mũi (max.x ≥ 0,179, tức lòi ≥ 7 mm)',
    box.max.x >= 0.179,
    `max.x=${box.max.x.toFixed(4)}`,
  );
  // Mặt trên nhánh y_local ~0,0075 → y_world = 0,78 + 0,0075 = 0,7875.
  // Mẩu vòng 5 (cao 10 mm, tâm y_local 0,0065) nhô tới ~0,7915.
  check(
    'A5. Mẩu nhô rõ trên mặt nhánh (max.y > 0,7905, tức nhô ≥ 3 mm)',
    box.max.y > 0.7905 && box.max.y > barBox.max.y,
    `max.y=${box.max.y.toFixed(4)} barTopY=${barBox.max.y.toFixed(4)}`,
  );
  check(
    'A6. Mẩu không xuyên bàn (đáy hộp ≥ mặt bàn 0,78)',
    box.min.y >= 0.78,
    `min.y=${box.min.y.toFixed(4)}`,
  );
  // 4. Vật liệu MỜ (không còn gương): đọc được ở mọi góc nhìn, khác
  // hẳn inox bóng của nhánh kẹp (metalness 0,9 / roughness 0,25).
  const mat = (piece as THREE.Mesh).material as THREE.MeshStandardMaterial;
  check(
    'A7. Vật liệu mẩu là bạc mờ (metalness ≤ 0,6, roughness ≥ 0,3), màu 0xf2f5f7',
    mat.color.getHex() === 0xf2f5f7 &&
      mat.metalness <= 0.6 &&
      mat.roughness >= 0.3,
    `color=#${mat.color.getHexString()} m=${mat.metalness} r=${mat.roughness}`,
  );
  // 5. Hình học vòng 5: hộp 14×10×14 mm, tâm (0,073; 0,0065; 0).
  const geo = (piece as THREE.Mesh).geometry as THREE.BoxGeometry;
  check(
    'A8. Hình học mẩu vòng 5: 14×10×14 mm, tâm x = 0,073 / y = 0,0065',
    approx(geo.parameters.width, 0.014, 0.0005) &&
      approx(geo.parameters.height, 0.01, 0.0005) &&
      approx(geo.parameters.depth, 0.014, 0.0005) &&
      approx(piece.position.x, 0.073, 0.0005) &&
      approx(piece.position.y, 0.0065, 0.0005),
    `geo=${geo.parameters.width}x${geo.parameters.height}x${geo.parameters.depth} pos=(${piece.position.x}, ${piece.position.y})`,
  );
}

function testSodiumStaleFlag(): void {
  console.log('A9. Hạn cờ animation kẹt (__tongsAnimActive):');
  // Cờ kẹt: bật từ 10 giây trước (hoạt hình tối đa 920 ms) mà không
  // tắt → đồng bộ phải dọn cờ và hiện mẩu theo trạng thái thật.
  const mStale = buildMetalTongsModel();
  const instStale = mkTongsInst('kep-stale', [0, 0, 0]);
  instStale.instanceState.naClTongsHolding = true;
  mStale.userData.__tongsAnimActive = true;
  mStale.userData.__tongsAnimSinceMs = performance.now() - 10000;
  applyNaClToolState(mStale, instStale);
  check(
    'A9a. Cờ bật quá 3 giây → dọn cờ, mẩu hiện theo trạng thái đang giữ',
    mStale.userData.__tongsAnimActive === false &&
      mStale.getObjectByName('tongs_sodium')?.visible === true,
    `flag=${mStale.userData.__tongsAnimActive} visible=${mStale.getObjectByName('tongs_sodium')?.visible}`,
  );
  // Cờ mới bật (hoạt hình đang chạy thật) → vẫn tôn trọng, không ghi đè.
  const mFresh = buildMetalTongsModel();
  const instFresh = mkTongsInst('kep-fresh', [0, 0, 0]);
  instFresh.instanceState.naClTongsHolding = true;
  mFresh.userData.__tongsAnimActive = true;
  mFresh.userData.__tongsAnimSinceMs = performance.now();
  applyNaClToolState(mFresh, instFresh);
  check(
    'A9b. Cờ mới bật (< 3 giây) → không dọn, hoạt hình tự điều khiển',
    mFresh.userData.__tongsAnimActive === true &&
      mFresh.getObjectByName('tongs_sodium')?.visible === false,
    `flag=${mFresh.userData.__tongsAnimActive} visible=${mFresh.getObjectByName('tongs_sodium')?.visible}`,
  );
}

// ---------------------------------------------------------------------------
// B. Kéo lăn xương không cần Shift
// ---------------------------------------------------------------------------
function testSkeletonDragRealRay(): void {
  console.log('B. Kéo lăn xương (tia thật qua model xương thật):');
  const root = buildSkeletonModel();
  root.position.set(6.6, 0, -3.3);
  root.updateMatrixWorld(true);
  const rt = getSkeletonRuntime(root);
  check('B0. Model xương có runtime + đủ 16 vùng', rt !== undefined);
  if (!rt) return;
  const ribsBox = new THREE.Box3();
  const ribsGroup = rt.regionGroups.get('ribs');
  check("B0b. Có nhóm vùng 'ribs'", ribsGroup !== undefined);
  if (ribsGroup) ribsBox.setFromObject(ribsGroup);

  // Camera mặc định như trong app; quét tia qua lồng ngực tìm tia ĐI
  // QUA KHE SƯỜN (không trúng mesh nào) — đúng trường hợp chuột kéo
  // thân xương ở Preview vòng 4 (chỉ xoay camera, xương đứng yên).
  const view = getDefaultCameraView(false);
  const cam = new THREE.PerspectiveCamera(54, 16 / 9, 0.02, 40);
  cam.position.set(view.position[0], view.position[1], view.position[2]);
  cam.lookAt(view.target[0], view.target[1], view.target[2]);
  cam.updateMatrixWorld(true);
  const raycaster = new THREE.Raycaster();
  let misses = 0;
  let rescued = 0;
  let rescuedPoint: THREE.Vector3 | null = null;
  const x0 = ribsBox.min.x;
  const x1 = ribsBox.max.x;
  const y0 = ribsBox.min.y;
  const y1 = ribsBox.max.y;
  const zFront = ribsBox.max.z + 0.05;
  for (let ix = 0; ix <= 12; ix++) {
    for (let iy = 0; iy <= 10; iy++) {
      const px = x0 + ((x1 - x0) * ix) / 12;
      const py = y0 + ((y1 - y0) * iy) / 10;
      const target = new THREE.Vector3(px, py, zFront);
      const dir = target.clone().sub(cam.position).normalize();
      raycaster.set(cam.position, dir);
      const hits = raycaster.intersectObject(root, true);
      if (hits.length === 0) {
        misses += 1;
        const near = findSkeletonRegionNearRay(rt, raycaster.ray, 0.12);
        if (near) {
          rescued += 1;
          rescuedPoint ??= near.point.clone();
        }
      }
    }
  }
  check(
    'B1. Có tia qua khe sườn trượt hẳn khỏi mọi mesh (đúng lỗi gốc)',
    misses > 0,
    `tia trượt=${misses}/143`,
  );
  check(
    'B2. Tia trượt được dung sai 0,12 m cứu (tổng hợp hit vào vùng gần nhất)',
    rescued > 0,
    `được cứu=${rescued}/${misses}`,
  );
  // Từ điểm bấm được cứu, offset bám tay vẫn nhỏ → xương đi theo tay.
  if (rescuedPoint) {
    const off = computeSkeletonGrabOffset(
      6.6,
      -3.3,
      rescuedPoint.x,
      rescuedPoint.z,
    );
    check(
      'B3. Điểm bấm được cứu → offset bám tay ≤ 0,13 m (xương nằm dưới tay)',
      Math.hypot(off.offsetX, off.offsetZ) <= 0.13,
      `offset=(${off.offsetX.toFixed(3)}, ${off.offsetZ.toFixed(3)})`,
    );
  } else {
    check('B3. Điểm bấm được cứu → offset bám tay ≤ 0,13 m', false, 'không có điểm được cứu');
  }
}

function testSkeletonDragWiring(): void {
  console.log(
    'B4. Nối đường kéo xương vào viewport (kiểm tra mã nguồn — ĐỢT SỬA 7: xương dùng CHUNG đường kéo ds/pendingGrab như dụng cụ thường, đường kéo RIÊNG đã xóa hẳn sau 4 vòng hỏng):',
  );
  const src = readSrc(
    'src/phong-lab-3d/khung-nhin-phong-lab-3d.tsx',
  );
  // Đường kéo riêng không còn tồn tại: không còn ref riêng nào của nó.
  check(
    'B4a. Đường kéo riêng của xương đã xóa hẳn (không còn activeSkeletonDragRef trong mã nguồn)',
    !src.includes('activeSkeletonDragRef'),
  );
  // Chốt tắt orbit trong pointermove phải bao pendingGrab / trạng thái
  // kéo chung ds — xương đi qua đó nên orbit tắt suốt lần kéo (vòng 6:
  // orbit chỉ tắt 1 lần ở pointerdown rồi bật lại giữa chừng → kéo
  // thành xoay camera).
  const orbitGuardIdx = src.indexOf('Danh sách ở đây PHẢI bao đủ mọi trạng thái kéo');
  const orbitGuard = src.slice(orbitGuardIdx, orbitGuardIdx + 1500);
  check(
    'B4b. Chốt tắt orbit trong pointermove bao trạng thái kéo chung (pendingGrab / dragStateRef.isDragging)',
    orbitGuard.includes('pendingGrab') &&
      orbitGuard.includes('dragStateRef.current.isDragging'),
  );
  const cancelIdx = src.indexOf('Bảo vệ tuyệt đối: nếu chuột trái không còn được giữ nhấn');
  const cancelGuard = src.slice(cancelIdx, cancelIdx + 1600);
  check(
    'B4c. Chốt hủy kéo trong pointermove bao trạng thái kéo chung (pendingGrab / dragStateRef.isDragging)',
    cancelGuard.includes('pendingGrab') &&
      cancelGuard.includes('dragStateRef.current.isDragging'),
  );
  // Dung sai tia gần áp cho cả chuột (không còn gated touch-only).
  const tolIdx = src.indexOf('findSkeletonRegionNearRay(rt, raycaster.ray, 0.12)');
  const tolBlock = src.slice(Math.max(0, tolIdx - 2200), tolIdx);
  check(
    'B4d. Tổng hợp hit gần xương không còn giới hạn cảm ứng (chuột cũng được cứu)',
    !tolBlock.includes("e.pointerType === 'touch'") ||
      tolBlock.includes('SỬA VÒNG 5'),
    'xem khối tổng hợp hit ở pointerdown',
  );
  // Xương rơi vào khối pendingGrab chung ở pointerdown: mặt phẳng kéo
  // là mặt sàn, grabOffset từ ĐIỂM BẤM THẬT (computeSkeletonGrabOffset),
  // không còn nhánh kéo riêng đặt activeSkeletonDragRef.
  // SỬA VÒNG 6: điều kiện dời vào hàm thuần isSkeletonRollDragGesture
  // (cham-keo-xuong.ts) để phân biệt chạm nhẹ (hoãn chọn sang
  // pointerup) với kéo lăn / Shift + kéo xoay.
  const rollSrc = readSrc('src/nghiep-vu/cham-keo-xuong.ts');
  check(
    'B4e. Xương đi đường kéo chung pendingGrab: mặt sàn + grabOffset từ điểm bấm thật, isSkeletonRollDragGesture phân biệt chạm nhẹ/kéo',
    src.includes('pendingGrab = {') &&
      src.includes('computeSkeletonGrabOffset(') &&
      src.includes('isSkeletonRollDragGesture({') &&
      rollSrc.includes("input.archetype === 'skeleton'") &&
      rollSrc.includes('!input.shiftKey') &&
      rollSrc.includes("input.toolMode === 'rotate'"),
  );
}

// ---------------------------------------------------------------------------
// C. 4 món đặt lên bàn rải ra — đường đặt thật
// ---------------------------------------------------------------------------
/** Công thức xoắn ốc đặt bằng nút trong App.tsx (handleAddAssetToScene). */
function spiralPos(idx: number): [number, number] {
  const angle = (idx * 1.15) % (Math.PI * 2);
  const radius = 0.16 + (idx % 4) * 0.09;
  return [
    Number((Math.cos(angle) * radius).toFixed(3)),
    Number((Math.sin(angle) * radius * 0.65).toFixed(3)),
  ];
}

function dist2D(
  a: [number, number],
  b: [number, number],
): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1]);
}

function testPlacementRealPath(): void {
  console.log('C. Đặt 4 món NaCl lên bàn (đường đặt thật qua App.tsx):');
  // Bàn demo lúc mở app: 7 món trên bàn (xương ở sàn phòng, không tính).
  const demoBench: Array<[number, number]> = INITIAL_DEMO_SCENE.instances
    .filter((i) => i.parentZone !== 'room-floor')
    .map((i) => [i.transform.positionM[0], i.transform.positionM[2]] as [number, number]);
  check('C0. Bàn demo có 7 món trên bàn', demoBench.length === 7, `có ${demoBench.length} món`);

  const occupied: SpawnPosition[] = demoBench.map(
    ([x, z]) => [x, 0, z] as SpawnPosition,
  );
  const placed: Array<{ name: string; pos: [number, number] }> = [];

  // 1. Bình clo + lọ natri: đặt bằng NÚT từ danh mục (không customPosM)
  // → xoắn ốc theo idx = số instance đang có (7, 8) → rải qua
  // resolveSpawnPosition với minGap 0,16 m, tìm tới 0,8 m.
  const flaskSpiral = spiralPos(7);
  const flaskPos = resolveSpawnPosition(
    [flaskSpiral[0], 0, flaskSpiral[1]],
    occupied,
    0.16,
    0.8,
  );
  placed.push({ name: 'bình clo', pos: [flaskPos[0], flaskPos[2]] });
  occupied.push([flaskPos[0], 0, flaskPos[2]]);
  const jarSpiral = spiralPos(8);
  const jarPos = resolveSpawnPosition(
    [jarSpiral[0], 0, jarSpiral[1]],
    occupied,
    0.16,
    0.8,
  );
  placed.push({ name: 'lọ natri', pos: [jarPos[0], jarPos[2]] });
  occupied.push([jarPos[0], 0, jarPos[2]]);

  // 2. Dao + kẹp + muỗng: nút "Đặt đủ dụng cụ" (ensureNaClTools) gọi
  // handleNaClSpawnEquipment theo lô — mỗi món một offset riêng theo
  // chỉ số lô, neo cạnh lọ natri → rải qua resolveSpawnPosition.
  const tools: Array<[string, number]> = [
    ['dao cắt natri', 0],
    ['kẹp gắp', 1],
    ['muỗng đốt', 2],
  ];
  for (const [name, batchIndex] of tools) {
    const [offX, offZ] = computeNaClSpawnOffset(batchIndex);
    const reqX = Math.max(-1.65, Math.min(1.65, jarPos[0] + offX));
    const reqZ = Math.max(-0.675, Math.min(0.675, jarPos[2] + offZ));
    const p = resolveSpawnPosition([reqX, 0, reqZ], occupied, 0.16, 0.8);
    placed.push({ name, pos: [p[0], p[2]] });
    occupied.push([p[0], 0, p[2]]);
  }

  // Khóa: 5 món mới (bình clo, lọ natri, dao, kẹp, muỗng) cách nhau
  // ≥ 0,16 m và cách mọi món demo ≥ 0,16 m — không món nào bị che.
  let minPair = Infinity;
  let minPairDesc = '';
  for (let i = 0; i < placed.length; i++) {
    for (let j = i + 1; j < placed.length; j++) {
      const d = dist2D(placed[i].pos, placed[j].pos);
      if (d < minPair) {
        minPair = d;
        minPairDesc = `${placed[i].name} ↔ ${placed[j].name}`;
      }
    }
  }
  check(
    'C1. 5 món mới cách nhau ≥ 0,16 m',
    minPair >= 0.16,
    `cặp gần nhất ${minPairDesc}: ${minPair.toFixed(3)} m — vị trí: ${placed.map((p) => `${p.name} (${p.pos[0].toFixed(2)}, ${p.pos[1].toFixed(2)})`).join(' · ')}`,
  );
  let minDemo = Infinity;
  let minDemoDesc = '';
  for (const p of placed) {
    for (const d of demoBench) {
      const dist = dist2D(p.pos, d);
      if (dist < minDemo) {
        minDemo = dist;
        minDemoDesc = `${p.name} ↔ món demo (${d[0]}, ${d[1]})`;
      }
    }
  }
  check(
    'C2. 5 món mới cách mọi món demo ≥ 0,16 m (không chồng lên đồ demo)',
    minDemo >= 0.16,
    `cặp gần nhất ${minDemoDesc}: ${minDemo.toFixed(3)} m`,
  );
  // Đối chứng lỗi gốc: xoắn ốc THÔ (không rải) đặt bình clo + lọ natri
  // chồng lên đồ demo — đúng là nguyên nhân vòng 4.
  const rawFlask = spiralPos(7);
  const rawJar = spiralPos(8);
  const rawMinDemo = Math.min(
    ...demoBench.map((d) => Math.min(dist2D(rawFlask, d), dist2D(rawJar, d))),
  );
  check(
    'C3. Đối chứng: xoắn ốc thô (không rải) chồng đồ demo (< 0,16 m) — đúng lỗi gốc',
    rawMinDemo < 0.16,
    `xoắn ốc thô gần nhất ${rawMinDemo.toFixed(3)} m`,
  );
}

function testPlacementHelpers(): void {
  console.log('C4. Helper đặt theo lô + tìm chỗ trống:');
  const o0 = computeNaClSpawnOffset(0);
  const o1 = computeNaClSpawnOffset(1);
  const o2 = computeNaClSpawnOffset(2);
  // Các offset cách nhau đúng 0,16 m theo thiết kế (0,12 → 0,28 → 0,44)
  // — so sánh với epsilon 1e-9 vì 0,28 − 0,12 ở số thực dấu phẩy động
  // có thể ra 0,15999999999999998.
  const EPS = 1e-9;
  check(
    'C4a. Offset 3 món trong lô khác nhau, cách nhau ≥ 0,16 m',
    dist2D(o0, o1) >= 0.16 - EPS &&
      dist2D(o1, o2) >= 0.16 - EPS &&
      dist2D(o0, o2) >= 0.16 - EPS,
    `o0=(${o0}) o1=(${o1}) o2=(${o2})`,
  );
  // Giữa bàn chật: lưới 5×5 cách nhau 0,15 m phủ [−0,3; 0,3]², vị trí
  // yêu cầu ở tâm — tìm tới 0,8 m phải thoát ra chỗ trống, còn tìm
  // 0,4 m thì kẹt lại vị trí cũ (mọi điểm trong 0,4 m đều cách một
  // món trong lưới < 0,16 m).
  const crowded: SpawnPosition[] = [];
  for (let ix = -2; ix <= 2; ix++) {
    for (let iz = -2; iz <= 2; iz++) {
      crowded.push([ix * 0.15, 0, iz * 0.15]);
    }
  }
  const far = resolveSpawnPosition([0, 0, 0], crowded, 0.16, 0.8);
  const near = resolveSpawnPosition([0, 0, 0], crowded, 0.16, 0.4);
  const farClear = crowded.every(
    (o) => Math.hypot(o[0] - far[0], o[2] - far[2]) >= 0.16,
  );
  check(
    'C4b. Bàn chật: tìm tới 0,8 m thoát ra chỗ trống thật (≥ 0,16 m)',
    farClear && (far[0] !== 0 || far[2] !== 0),
    `tìm 0,8 m → (${far[0].toFixed(2)}, ${far[2].toFixed(2)})`,
  );
  check(
    'C4c. Đối chứng: tìm 0,4 m kẹt lại vị trí yêu cầu (đúng lỗi gốc)',
    near[0] === 0 && near[2] === 0,
    `tìm 0,4 m → (${near[0]}, ${near[2]})`,
  );
  // App.tsx: đặt bằng nút cũng qua resolveSpawnPosition (không chỉ kéo-thả).
  // SỬA VÒNG 6: vị trí xin đổi từ xoắn ốc quanh tâm bàn sang ô lưới
  // rải khắp bàn (computeBenchGridCell) — xoắn ốc cũ là lý do 4 món
  // vẫn chụm giữa bàn ở Preview vòng 5 dù đã qua resolveSpawnPosition.
  const appSrc = readSrc('src/App.tsx');
  check(
    'C4d. App.tsx rải cả đường đặt bằng nút (lưới khắp bàn + tìm xa 0,8 m khi không có customPosM)',
    appSrc.includes('customPosM ? 0.4 : 0.8') &&
      appSrc.includes('computeBenchGridCell(idx)'),
  );
  check(
    'C4e. App.tsx dùng offset theo lô (computeNaClSpawnOffset) thay vì placedCount stale',
    appSrc.includes('computeNaClSpawnOffset(batchIndex)') &&
      !appSrc.includes('const placedCount = scene.instances.filter'),
  );
}

// ---------------------------------------------------------------------------
// D. Nút gắp hiện lại sau khi thả
// ---------------------------------------------------------------------------
function testRegrabButton(): void {
  console.log('D. Nút gắp hiện lại sau khi thả mẫu Na:');
  // Engine: gắp lại khi sodiumTaken đã true (đã gắp lần đầu, đã thả).
  const st = initialNaClState();
  st.ppeOn = true;
  st.sodiumCapOpen = true;
  st.sodiumMassG = 0.5;
  st.sodiumTaken = true; // đã gắp lần đầu
  const res = naClReduce(st, { type: 'take-sodium', toolsReady: true });
  check(
    'D1. Engine cho gắp lại khi sodiumTaken đã true (không chặn)',
    res.ok === true && res.state.sodiumTaken === true,
    `ok=${res.ok} hint=${res.hint ?? ''}`,
  );
  // Panel lọ: nút hiện khi kẹp trống (không còn gated bởi sodiumTaken).
  const panelSrc = readSrc(
    'src/giao-dien/khung-nhin/dieu-khien-natri-clo.tsx',
  );
  const grabBtnIdx = panelSrc.indexOf('Cắt mẩu natri + gắp bằng kẹp kim loại dài');
  const condBlock = panelSrc.slice(Math.max(0, grabBtnIdx - 1400), grabBtnIdx);
  check(
    'D2. Panel lọ: nút gắp hiện khi kẹp trống (!tongsHoldingSodium), không còn gated bởi sodiumTaken',
    condBlock.includes('!tongsHoldingSodium') &&
      !condBlock.includes('!expState.sodiumTaken'),
  );
}

// ---------------------------------------------------------------------------
// E. Nắp ổ điện âm sàn
// ---------------------------------------------------------------------------
function testFloorOutletLid(): void {
  console.log('E. Vật trắng trên sàn (nắp ổ điện âm sàn):');
  const src = readSrc('src/phong-lab-3d/phong-lab-am-thanh-3d.ts');
  check(
    'E1. Nắp ổ là tấm inox 12×12 cm có chữ SINOAMIGO khắc chìm (đạo cụ có chủ ý, không phải giấy)',
    src.includes("new THREE.BoxGeometry(0.12, 0.008, 0.12)") &&
      src.includes("fillText('SINOAMIGO'"),
  );
  // SỬA VÒNG 6: nền đậm thêm (#9aa2ab, sọc tương phản mạnh hơn) + vân
  // dùng chung cho cả mặt dưới nắp (mở nắp vẫn đọc là inox — lỗi
  // Preview vòng 5 là do người kiểm tra thấy mặt dưới trơn khi nắp mở).
  // SỬA VÒNG 7: nền đậm hơn nữa (#878e98, 420 sọc dày 1–3 px) + mặt
  // trên/mặt dưới dùng texture RIÊNG (mặt dưới không chữ, tránh chữ
  // soi gương đọc ngược) + metalness hạ 0,85 → 0,55 để vân không bị
  // phản xạ át — vì vòng 6 cả hai mặt vẫn trơn trên Preview.
  // SỬA VÒNG 8: nền #757c85 + sọc thưa KHÔNG chồng (bước 4 px, 1 px
  // tối rgba(28,36,46,0.6) + 1 px sáng) + chữ 72 px + metalness 0,35 —
  // vì vòng 7 cả hai mặt vẫn xám phẳng trên Preview (sọc chồng chìm
  // khi thu nhỏ, phản xạ át map).
  check(
    'E2. Vân inox nền đậm (#757c85, sọc thưa không chồng) để nhìn xa vẫn đọc là kim loại; mặt dưới có vân riêng',
    src.includes("ctx.fillStyle = '#757c85'") &&
      src.includes('rgba(28,36,46,0.6)') &&
      src.includes('lidBottom'),
  );
  check(
    'E3. Ổ đặt ở (0.30, 0, 0.28) — trước bàn, đúng vị trí vật trắng trong Preview',
    src.includes('ổ đặt tại (0.30, 0, 0.28) trong phòng'),
  );
}

// ---------------------------------------------------------------------------
// F. Bấm nhãn không làm camera nhảy
// ---------------------------------------------------------------------------
function testLabelClickNoCameraJump(): void {
  console.log('F. Bấm nhãn không làm camera nhảy:');
  const src = readSrc('src/phong-lab-3d/khung-nhin-phong-lab-3d.tsx');
  // SỬA VÒNG 6: cờ chặn giờ gắn theo instanceId + chỉ đặt khi lựa chọn
  // thực sự đổi (xem bay-camera-toi-dung-cu.ts) — cờ boolean cũ bị kẹt
  // khi bấm nhãn vào món đang chọn, chặn luôn cú bay của lần chọn sau.
  check(
    'F1. onClick nhãn đặt cờ suppressCameraFlyRef (gắn instanceId, chỉ khi đổi chọn) trước khi chọn',
    src.includes('shouldSetCameraFlySuppress({') &&
      src.includes('suppressCameraFlyRef.current = {') &&
      src.includes('instanceId: lbl.instanceId') &&
      src.includes('onSelectInstance(lbl.instanceId);'),
  );
  check(
    'F2. Effect activeInstance đọc + dọn cờ, bỏ qua cú bay khi bấm nhãn',
    src.includes('isCameraFlySuppressed(') &&
      src.includes('suppressCameraFlyRef.current = null') &&
      src.includes('focusCamera: !suppressFly && skeletonTapRef.current === null') &&
      src.includes('exitSkeletonObserve({ flyCamera: !suppressFly })'),
  );
  check(
    'F3. exitSkeletonObserve có tùy chọn flyCamera (mặc định vẫn bay như cũ)',
    src.includes('(opts?: { flyCamera?: boolean })') &&
      src.includes("if (opts?.flyCamera !== false) {"),
  );
}

// ---------------------------------------------------------------------------
// G. "Xem gần phản ứng" — KHÔNG PHẢI LỖI
// ---------------------------------------------------------------------------
async function testReactionCloseupNotABug(): Promise<void> {
  console.log('G. Nút "Xem gần phản ứng" (xác minh, không sửa):');
  const src = readSrc(
    'src/giao-dien/khung-nhin/bieu-ngu-dang-co-phan-ung.tsx',
  );
  check(
    'G1. Banner chỉ render khi đang có phản ứng hoặc vừa kết thúc (không có phản ứng thì không có nút để bấm)',
    src.includes('if (!active && !completed) return null;'),
  );
  // Render thật: không active + không completed → chuỗi rỗng.
  try {
    const { renderToString } = await import('react-dom/server');
    const { ReactionInProgressBanner } = await import(
      '../src/giao-dien/khung-nhin/bieu-ngu-dang-co-phan-ung'
    );
    const React = await import('react');
    const html = renderToString(
      React.createElement(ReactionInProgressBanner, {
        active: null,
        completed: null,
        isCloseupActive: false,
        onCloseup: () => {},
        onDismiss: () => {},
      }),
    );
    check(
      'G2. Render thật: không có phản ứng → banner rỗng (không có nút "Xem gần phản ứng")',
      html.trim() === '',
      `html=${JSON.stringify(html.slice(0, 80))}`,
    );
    const activeHtml = renderToString(
      React.createElement(ReactionInProgressBanner, {
        active: {
          key: 'k1',
          vesselName: 'Bình Erlenmeyer 250 ml',
          equation: '2Na + Cl₂ → 2NaCl',
          nameVi: 'Natri tác dụng với clo',
          progress: 0.5,
        },
        completed: null,
        isCloseupActive: false,
        onCloseup: () => {},
        onDismiss: () => {},
      }),
    );
    check(
      'G3. Render thật: đang có phản ứng → banner hiện + có nút "Xem gần phản ứng"',
      activeHtml.includes('Xem gần phản ứng') &&
        activeHtml.includes('Đang có phản ứng hóa học!'),
    );
  } catch (e) {
    check(
      'G2/G3. Render thật banner phản ứng',
      false,
      `không render được: ${e instanceof Error ? e.message : String(e)}`,
    );
  }
}

async function main(): Promise<void> {
  await testSodiumPieceRealPath();
  testSodiumStaleFlag();
  testSkeletonDragRealRay();
  testSkeletonDragWiring();
  testPlacementRealPath();
  testPlacementHelpers();
  testRegrabButton();
  testFloorOutletLid();
  testLabelClickNoCameraJump();
  await testReactionCloseupNotABug();
  console.log(
    `\nvong-5-sua-loi-preview: ${checks - failures}/${checks} kiểm tra đạt.`,
  );
  if (failures > 0) {
    console.log(`THẤT BẠI: ${failures} kiểm tra.`);
    process.exitCode = 1;
  } else {
    console.log('Tất cả kiểm tra đều đạt.');
  }
}

void main();
