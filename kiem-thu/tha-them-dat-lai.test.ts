/**
 * Test luồng kéo-thả đưa dụng cụ lên bàn + đặt lại bàn trống + ẩn mẩu giấy pH.
 * Chạy bằng: npx tsx kiem-thu/tha-them-dat-lai.test.ts
 * (File này cũng phải sạch khi `npm run lint`.)
 *
 * BỐI CẢNH (lỗi người dùng báo 2026-12-03): kéo 5 món (cổng quang điện,
 * thanh chắn sáng, chậu thủy tinh lớn, đĩa Petri, lọ phenolphthalein) từ
 * thanh dụng cụ vào màn hình 3D nhưng KHÔNG có gì xảy ra — mọi bước thất
 * bại đều im lặng. Sửa ở benchDropUtils.ts + App.tsx + sidebar/explorer
 * + LabViewport3D.tsx; test này khóa lại hành vi đã sửa ở tầng logic
 * thuần (handleAddAssetToScene sống trong App.tsx nên không import trực
 * tiếp được — test các helper thuần mà nó dùng + model thật dựng được).
 *
 * Gồm 4 nhóm:
 *  A. Đọc assetId từ DataTransfer khi drop (MIME chính + text/plain dự phòng).
 *  B. 5 món kéo lỗi: có trong catalog đúng archetype, dựng được model thật
 *     (buildProceduralEquipmentGroup), thêm trùng vẫn tạo instance thứ 2
 *     ở vị trí nhìn thấy được (resolveSpawnPosition đẩy nhẹ ra chỗ trống).
 *  C. Đặt lại bàn thí nghiệm: bàn TRỐNG (0 món trên bàn) nhưng bộ xương
 *     đứng sàn phòng ở lại (emptyBenchScene giữ instance room-floor),
 *     các thuộc tính khác của scene giữ nguyên.
 *  D. Ẩn mẩu giấy pH (OL3D-EQP-PHP-0002) khỏi danh sách chọn nhưng entry +
 *     node nơ-ron + model sinh mẩu khi xé giấy vẫn còn nguyên.
 *  E. Rải vị trí đặt khi thả nhiều món khác loại về cùng 1 điểm (sửa lỗi
 *     phụ Preview vòng 3, 05/12/2026: 4 món khác loại thả về tâm bàn
 *     chồng đúng 1 chỗ vì trước đây chỉ tránh trùng CÙNG LOẠI — giờ
 *     App.tsx truyền tất cả món trên bàn với khoảng cách tối thiểu
 *     0,16 m nên 4 món rải ra 4 chỗ khác nhau, nhãn không chồng chéo).
 */

// --- Shim DOM tối thiểu cho builder (texture canvas) — chỉ dùng trong test Node. ---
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
}
installDomShim();

import { INITIAL_DEMO_SCENE, MOCK_EQUIPMENT_ASSETS } from '../src/du-lieu/danh-muc-dung-cu';
import { NEURAL_DEVICE_NODES } from '../src/nghiep-vu/mang-no-ron';
import { buildProceduralEquipmentGroup } from '../src/phong-lab-3d/mo-hinh-dung-cu-3d';
import {
  DROP_ASSET_MIME,
  computeBenchGridCell,
  emptyBenchScene,
  isListableCatalogAsset,
  readDroppedAssetId,
  resolveSpawnPosition,
  type SpawnPosition,
} from '../src/phong-lab-3d/tien-ich-tha-len-ban';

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

function distXZ(a: SpawnPosition, b: SpawnPosition): number {
  return Math.hypot(a[0] - b[0], a[2] - b[2]);
}

/** 5 món người dùng báo kéo không vào màn hình (2026-12-03). */
const DRAG_FAIL_ITEMS: Array<{ assetId: string; archetype: string }> = [
  { assetId: 'OL3D-EQP-PHG-0001', archetype: 'photogate' },
  { assetId: 'OL3D-EQP-PHG-0002', archetype: 'photogate-flag-card' },
  { assetId: 'OL3D-EQP-GBS-0001', archetype: 'glass-basin' },
  { assetId: 'OL3D-EQP-PD-0001', archetype: 'petri-dish' },
  { assetId: 'OL3D-EQP-PP-0001', archetype: 'phenolphthalein-bottle' },
];

// ---------------------------------------------------------------------------
// A. Đọc assetId từ DataTransfer khi drop
// ---------------------------------------------------------------------------
function testReadDroppedAssetId(): void {
  console.log('A. Đọc assetId từ DataTransfer khi drop:');
  const store = new Map<string, string>([
    [DROP_ASSET_MIME, 'OL3D-EQP-PHG-0001'],
    ['text/plain', 'OL3D-EQP-PHG-0001'],
  ]);
  const getData = (type: string): string | undefined => store.get(type);

  check(
    'A1. MIME chính có dữ liệu → đọc đúng assetId',
    readDroppedAssetId(getData) === 'OL3D-EQP-PHG-0001',
  );

  const plainOnly = new Map<string, string>([['text/plain', 'OL3D-EQP-PD-0001']]);
  check(
    'A2. MIME chính trống → dự phòng text/plain đọc được (kênh mới)',
    readDroppedAssetId((t) => plainOnly.get(t)) === 'OL3D-EQP-PD-0001',
  );

  const garbage = new Map<string, string>([['text/plain', 'hello world']]);
  check(
    'A3. text/plain không phải mã dụng cụ → null (không nhận nhầm chữ kéo từ chỗ khác)',
    readDroppedAssetId((t) => garbage.get(t)) === null,
  );

  check(
    'A4. Không có dữ liệu gì → null',
    readDroppedAssetId(() => undefined) === null,
  );

  check(
    'A5. getData ném lỗi → null, không throw ra ngoài',
    readDroppedAssetId(() => {
      throw new Error('no access');
    }) === null,
  );
}

// ---------------------------------------------------------------------------
// B. 5 món kéo lỗi: catalog + model thật + thêm trùng vẫn thấy được
// ---------------------------------------------------------------------------
function testDragFailItems(): void {
  console.log('B. 5 món kéo lỗi: catalog + model + thêm trùng:');
  for (const item of DRAG_FAIL_ITEMS) {
    const asset = MOCK_EQUIPMENT_ASSETS.find((a) => a.assetId === item.assetId);
    check(
      `B1. ${item.assetId} có trong catalog`,
      asset !== undefined,
    );
    check(
      `B2. ${item.assetId} đúng archetype ${item.archetype}`,
      asset?.geometry.proceduralArchetype === item.archetype,
      `archetype=${asset?.geometry.proceduralArchetype ?? '?'}`,
    );
    if (asset) {
      const group = buildProceduralEquipmentGroup(asset, false);
      check(
        `B3. ${item.assetId} dựng được model thật (có node con, visible)`,
        group.children.length > 0 && group.visible !== false,
        `children=${group.children.length}`,
      );
    }

    // Mô phỏng 2 lần thả liên tiếp cùng 1 vị trí (món đã có trên bàn):
    // lần 1 giữ nguyên vị trí thả; lần 2 phải đẩy ra chỗ trống gần nhất
    // để món thứ 2 không chui hẳn dưới món thứ 1.
    const drop: SpawnPosition = [0, 0, 0.08];
    const first = resolveSpawnPosition(drop, []);
    check(
      `B4. ${item.assetId} thả lần 1: giữ đúng vị trí thả`,
      first[0] === 0 && first[2] === 0.08,
      `got=(${first[0]}, ${first[2]})`,
    );
    const second = resolveSpawnPosition(drop, [first]);
    check(
      `B5. ${item.assetId} thả lần 2 (trùng món): tạo instance thứ 2 ở chỗ trống gần đó`,
      distXZ(second, first) >= 0.05 &&
        Math.abs(second[0]) <= 1.65 &&
        Math.abs(second[2]) <= 0.675,
      `got=(${second[0]}, ${second[2]}) cách món 1 ${distXZ(second, first).toFixed(3)} m`,
    );
  }

  const far: SpawnPosition = [5, 0, 5];
  const clamped = resolveSpawnPosition(far, []);
  check(
    'B6. Vị trí thả ngoài bàn được kẹp trong giới hạn bàn',
    clamped[0] === 1.65 && clamped[2] === 0.675,
    `got=(${clamped[0]}, ${clamped[2]})`,
  );
}

// ---------------------------------------------------------------------------
// C. Đặt lại bàn thí nghiệm → bàn TRỐNG (nhưng bộ xương đứng sàn phòng ở lại)
// ---------------------------------------------------------------------------
function testEmptyBenchReset(): void {
  console.log('C. Đặt lại bàn thí nghiệm phải trống hoàn toàn:');
  const demo = JSON.parse(JSON.stringify(INITIAL_DEMO_SCENE)) as typeof INITIAL_DEMO_SCENE;
  check(
    'C1. Demo scene ban đầu có 8 món (7 trên bàn + 1 bộ xương người đặt sàn bên phải, đối chứng trước khi reset)',
    demo.instances.length === 8 &&
      demo.instances.filter((i) => i.parentZone !== 'room-floor').length === 7 &&
      demo.instances.some(
        (i) => i.assetId === 'OL3D-EQP-SKL-0001' && i.parentZone === 'room-floor',
      ),
    `instances=${demo.instances.length}`,
  );
  const emptied = emptyBenchScene(demo);
  check(
    'C2. Sau đặt lại: bàn trống (0 món trên bàn) nhưng bộ xương đứng sàn phòng VẪN Ở LẠI góc phải (Tran yêu cầu 05/12/2026 — mở app là thấy xương ngay)',
    emptied.instances.length === 1 &&
      emptied.instances[0].assetId === 'OL3D-EQP-SKL-0001' &&
      emptied.instances[0].parentZone === 'room-floor' &&
      emptied.instances.filter((i) => i.parentZone !== 'room-floor').length === 0,
    `instances=${emptied.instances.length} (${emptied.instances.map((i) => i.assetId).join(', ')})`,
  );
  check(
    'C2b. Xương ở lại đúng vị trí góc phải phòng (6,6; −0,82; −3,3)',
    emptied.instances.length === 1 &&
      Math.abs(emptied.instances[0].transform.positionM[0] - 6.6) < 0.01 &&
      Math.abs(emptied.instances[0].transform.positionM[1] - -0.82) < 0.01 &&
      Math.abs(emptied.instances[0].transform.positionM[2] - -3.3) < 0.01,
    `pos=${emptied.instances[0]?.transform.positionM.join(', ')}`,
  );
  check(
    'C3. sceneRevision tăng 1 để viewport đồng bộ lại',
    emptied.sceneRevision === demo.sceneRevision + 1,
    `rev ${demo.sceneRevision} → ${emptied.sceneRevision}`,
  );
  check(
    'C4. Giữ nguyên môi trường / tên scene (chỉ trống bàn, không đổi cảnh)',
    emptied.environmentId === demo.environmentId && emptied.name === demo.name,
  );
  check(
    'C5. Scene gốc không bị thay đổi (hàm thuần, trả bản sao)',
    demo.instances.length === 8,
  );
}

// ---------------------------------------------------------------------------
// D. Ẩn mẩu giấy pH khỏi danh sách — KHÔNG xóa entry
// ---------------------------------------------------------------------------
function testHidePhStrip(): void {
  console.log('D. Ẩn mẩu giấy pH khỏi danh sách (không xóa entry):');
  const strip = MOCK_EQUIPMENT_ASSETS.find((a) => a.assetId === 'OL3D-EQP-PHP-0002');
  const booklet = MOCK_EQUIPMENT_ASSETS.find((a) => a.assetId === 'OL3D-EQP-PHP-0001');

  check(
    'D1. Entry mẩu giấy pH vẫn còn trong catalog (không xóa)',
    strip !== undefined,
  );
  check(
    'D2. Entry mẩu giấy pH được gắn cờ hiddenFromCatalog',
    strip?.hiddenFromCatalog === true,
  );
  check(
    'D3. Mẩu giấy pH KHÔNG liệt kê được (không hiện ở thanh dụng cụ / tìm kiếm)',
    strip !== undefined && !isListableCatalogAsset(strip),
  );
  check(
    'D4. Tập giấy pH vẫn liệt kê bình thường',
    booklet !== undefined && isListableCatalogAsset(booklet),
  );
  const listable = MOCK_EQUIPMENT_ASSETS.filter(isListableCatalogAsset);
  check(
    'D5. Danh sách liệt kê: còn 129/130 món, không còn mẩu giấy pH',
    listable.length === MOCK_EQUIPMENT_ASSETS.length - 1 &&
      !listable.some((a) => a.assetId === 'OL3D-EQP-PHP-0002'),
    `listable=${listable.length}/${MOCK_EQUIPMENT_ASSETS.length}`,
  );
  check(
    'D6. 5 món kéo lỗi vẫn liệt kê bình thường (không bị ẩn nhầm)',
    DRAG_FAIL_ITEMS.every((item) => {
      const asset = MOCK_EQUIPMENT_ASSETS.find((a) => a.assetId === item.assetId);
      return asset !== undefined && isListableCatalogAsset(asset);
    }),
  );
  check(
    'D7. Node nơ-ron ph-paper-strip vẫn còn (mạng nơ-ron không đổi)',
    NEURAL_DEVICE_NODES.some((n) => n.assetId === 'OL3D-EQP-PHP-0002'),
  );
  if (strip) {
    const group = buildProceduralEquipmentGroup(strip, false);
    check(
      'D8. Mẩu giấy pH vẫn dựng được model thật → xé giấy từ tập vẫn sinh mẩu được',
      group.getObjectByName('ph-paper-strip') !== undefined,
    );
  }
}

// ---------------------------------------------------------------------------
// E. Rải vị trí khi thả nhiều món KHÁC LOẠI về cùng 1 điểm (tâm bàn)
// ---------------------------------------------------------------------------
function testSpawnSpread(): void {
  console.log('E. Rải vị trí đặt — 4 món khác loại thả về cùng tâm bàn:');
  // Mô phỏng đúng App.tsx sau sửa: mỗi lần thả truyền TẤT CẢ món đã có
  // trên bàn vào `occupied` với khoảng cách tối thiểu 0,16 m.
  const drop: SpawnPosition = [0, 0, 0];
  const placed: SpawnPosition[] = [];
  for (let i = 0; i < 4; i++) {
    placed.push(resolveSpawnPosition(drop, placed, 0.16));
  }
  let minPair = Infinity;
  for (let i = 0; i < placed.length; i++) {
    for (let j = i + 1; j < placed.length; j++) {
      minPair = Math.min(minPair, distXZ(placed[i], placed[j]));
    }
  }
  check(
    'E1. 4 món khác loại thả về cùng điểm → 4 vị trí khác nhau, cách nhau ≥ 0,16 m',
    minPair >= 0.16,
    `vị trí: ${placed.map((p) => `(${p[0]}, ${p[2]})`).join(' ')} — cặp gần nhất ${minPair.toFixed(3)} m`,
  );
  check(
    'E2. Cả 4 vị trí đều trong giới hạn bàn (x ≤ 1,65 m, z ≤ 0,675 m)',
    placed.every((p) => Math.abs(p[0]) <= 1.65 && Math.abs(p[2]) <= 0.675),
  );
  // Cùng loại giữ hành vi cũ (mặc định 0,05 m): món thứ 2 cách món 1
  // 0,08 m là đủ, không bị đẩy xa 0,16 m.
  const firstSame = resolveSpawnPosition(drop, []);
  const secondSame = resolveSpawnPosition(drop, [firstSame]);
  check(
    'E3. Cùng loại giữ mặc định 0,05 m (món 2 cách món 1 đúng 0,08 m)',
    approx(distXZ(secondSame, firstSame), 0.08, 0.001),
    `cách ${distXZ(secondSame, firstSame).toFixed(3)} m`,
  );
}

// F. Rải vị trí khi đặt bằng nút "Đặt lên bàn" TRONG DANH MỤC
// (vòng 6 — lỗi Preview vòng 5: 4 món đặt bằng nút chụm 1 điểm giữa
// bàn, 4 nhãn xếp thành cột dọc, mặt bàn xung quanh trống trơn).
// Mô phỏng đúng handleAddAssetToScene (App.tsx) sau sửa: vị trí xin
// là ô lưới rải khắp bàn (computeBenchGridCell theo idx = tổng số
// instance), rồi resolveSpawnPosition tránh chồng món đã có (0,16 m,
// tìm tới 0,8 m) — KHÔNG còn xoắn ốc quanh tâm bàn (bán kính tối đa
// 0,43 m) như vòng 5.
// ---------------------------------------------------------------------------
function testCatalogButtonSpread(): void {
  console.log('F. Rải vị trí đặt — 4 món đặt bằng nút trong danh mục:');
  const demoBench: SpawnPosition[] = INITIAL_DEMO_SCENE.instances
    .filter((i) => i.visible && i.parentZone !== 'room-floor')
    .map(
      (i) =>
        [
          i.transform.positionM[0],
          0,
          i.transform.positionM[2],
        ] as SpawnPosition,
    );
  check(
    'F0. Scene demo có đúng 7 món trên bàn (điểm xuất phát của test)',
    demoBench.length === 7,
    `got ${demoBench.length} món`,
  );
  // Đặt 4 món liên tiếp như người kiểm tra đã làm: idx tăng theo tổng
  // số instance (demo + món vừa đặt).
  const occupied: SpawnPosition[] = [...demoBench];
  const placed: SpawnPosition[] = [];
  for (let k = 0; k < 4; k++) {
    const idx = INITIAL_DEMO_SCENE.instances.length + k;
    const cell = computeBenchGridCell(idx);
    const pos = resolveSpawnPosition(cell, occupied, 0.16, 0.8);
    placed.push(pos);
    occupied.push(pos);
  }
  let minPair = Infinity;
  for (let i = 0; i < placed.length; i++) {
    for (let j = i + 1; j < placed.length; j++) {
      minPair = Math.min(minPair, distXZ(placed[i], placed[j]));
    }
  }
  check(
    'F1. 4 món đặt bằng nút → cách nhau ≥ 0,16 m (không chồng nhau)',
    minPair >= 0.16,
    `vị trí: ${placed.map((p) => `(${p[0]}, ${p[2]})`).join(' ')} — cặp gần nhất ${minPair.toFixed(3)} m`,
  );
  let minToDemo = Infinity;
  for (const p of placed) {
    for (const d of demoBench) {
      minToDemo = Math.min(minToDemo, distXZ(p, d));
    }
  }
  check(
    'F2. Không món nào chồng lên 7 món demo (cách ≥ 0,16 m)',
    minToDemo >= 0.16,
    `gần demo nhất ${minToDemo.toFixed(3)} m`,
  );
  const xs = placed.map((p) => p[0]);
  const spanX = Math.max(...xs) - Math.min(...xs);
  check(
    'F3. 4 món RẢI KHẮP bàn (bề rộng theo X ≥ 1,2 m — không chụm giữa bàn)',
    spanX >= 1.2,
    `x từ ${Math.min(...xs)} tới ${Math.max(...xs)} — bề rộng ${spanX.toFixed(2)} m`,
  );
  check(
    'F4. Cả 4 vị trí đều trong giới hạn bàn (x ≤ 1,65 m, z ≤ 0,675 m)',
    placed.every((p) => Math.abs(p[0]) <= 1.65 && Math.abs(p[2]) <= 0.675),
  );
  // Lưới ô: 2 ô liên tiếp luôn cách nhau ≥ 0,5 m (không có 2 lần đặt
  // liên tiếp nào rơi vào cùng một góc bàn).
  let minCellStep = Infinity;
  for (let i = 0; i < 15; i++) {
    const a = computeBenchGridCell(i);
    const b = computeBenchGridCell(i + 1);
    minCellStep = Math.min(minCellStep, distXZ(a, b));
  }
  check(
    'F5. 2 ô lưới liên tiếp cách nhau ≥ 0,5 m (kể cả ô cuối → ô đầu)',
    minCellStep >= 0.5,
    `bước lưới nhỏ nhất ${minCellStep.toFixed(3)} m`,
  );
  // Đợt sửa 7 (lỗi Preview vòng 6 — 2 món đặt bằng nút rơi lên nóc
  // 2 tủ vật phẩm hai bên): mọi ô lưới phải nằm trong MẶT BÀN GIỮA
  // (bàn gỗ 2,00 × 1,00 m: |x| ≤ 0,94, |z| ≤ 0,46), không chạm tới
  // Kệ gỗ 2 tầng Trái/Phải (|x| ≥ 1,10).
  const allCells = Array.from({ length: 15 }, (_, i) =>
    computeBenchGridCell(i),
  );
  check(
    'F6. Cả 15 ô lưới đều trong mặt bàn giữa (|x| ≤ 0,94, |z| ≤ 0,46)',
    allCells.every((c) => Math.abs(c[0]) <= 0.94 && Math.abs(c[2]) <= 0.46),
    `ô xa nhất: x=${Math.max(...allCells.map((c) => Math.abs(c[0])))} z=${Math.max(...allCells.map((c) => Math.abs(c[2])))}`,
  );
  check(
    'F7. Không ô lưới nào chạm Kệ gỗ/tủ hai bên (|x| < 1,10)',
    allCells.every((c) => Math.abs(c[0]) < 1.1),
  );
  check(
    'F8. Cả 4 món đặt bằng nút đều dừng trên MẶT BÀN GIỮA (không lên nóc tủ)',
    placed.every((p) => Math.abs(p[0]) <= 0.94 && Math.abs(p[2]) <= 0.46),
    `vị trí: ${placed.map((p) => `(${p[0]}, ${p[2]})`).join(' ')}`,
  );
}

function approx(a: number, b: number, eps = 1e-6): boolean {
  return Math.abs(a - b) <= eps;
}

testReadDroppedAssetId();
testDragFailItems();
testEmptyBenchReset();
testHidePhStrip();
testSpawnSpread();
testCatalogButtonSpread();

console.log(`\n${checks - failures}/${checks} checks passed, ${failures} failed.`);
if (failures > 0) {
  process.exit(1);
}
