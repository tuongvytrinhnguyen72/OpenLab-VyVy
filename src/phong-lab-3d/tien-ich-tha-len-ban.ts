/**
 * Helper thuần cho luồng đưa dụng cụ lên bàn thí nghiệm bằng kéo-thả
 * (sidebar → drop trên viewport 3D → handleAddAssetToScene) + tiện ích
 * đặt lại bàn trống + ẩn món khỏi danh sách dụng cụ.
 *
 * Tách ra file riêng để test được bằng `npx tsx` mà không cần render App.
 *
 * BỐI CẢNH (lỗi người dùng báo 2026-12-03): kéo 5 món (cổng quang điện,
 * thanh chắn sáng, chậu thủy tinh lớn, đĩa Petri, lọ phenolphthalein)
 * từ thanh dụng cụ vào màn hình 3D nhưng KHÔNG có gì xảy ra — và mọi
 * bước thất bại đều IM LẶNG (không toast, không lỗi). Truy vết cho thấy
 * đường kéo-thả đúng về cấu trúc nhưng mong manh ở 4 điểm, file này
 * khóa chặt 3 trong 4 điểm đó ở tầng logic thuần:
 *  1. `onDragStart` ghi dữ liệu SAU khi gọi âm thanh/ẩn panel → nếu
 *     2 lời gọi đó ném lỗi thì drag không mang assetId, drop bỏ qua
 *     im lặng. (Sửa ở sidebar/explorer: ghi dữ liệu TRƯỚC, try/catch
 *     phần còn lại; hàm `readDroppedAssetId` dưới đây đọc cả 2 kênh.)
 *  2. Chỉ dùng 1 MIME type tùy biến → thêm kênh dự phòng `text/plain`.
 *  3. `handleAddAssetToScene` return im lặng khi không tìm thấy asset
 *     → sửa ở App.tsx: báo toast lỗi (dùng `readDroppedAssetId` + kiểm
 *     tra ở đó).
 *  4. Instance trùng rơi đúng chỗ instance cũ đang đứng (đặc biệt khi
 *     raycast trượt → rơi về [0, 0, 0.08] giữa bàn đông) nên nhìn như
 *     "không thêm được" → `resolveSpawnPosition` đẩy nhẹ ra chỗ trống.
 */

/** MIME type chính của thao tác kéo dụng cụ. */
export const DROP_ASSET_MIME = 'application/openlab-asset-id';

/** Tiền tố mã dụng cụ — dùng để nhận biết text/plain có phải assetId không. */
export const ASSET_ID_PREFIX = 'OL3D-';

/** Giới hạn bàn trong handleAddAssetToScene (App.tsx) — dùng để kẹp vị trí sinh. */
export const SPAWN_LIMIT_X_M = 1.65;
export const SPAWN_LIMIT_Z_M = 0.675;

/** Khoảng cách tối thiểu (m) giữa 2 instance cùng loại để nhìn thấy được nhau. */
export const SAME_ASSET_MIN_GAP_M = 0.05;

/**
 * Đọc assetId từ DataTransfer của sự kiện drop.
 * Ưu tiên MIME chính, dự phòng `text/plain` (chỉ nhận khi giống mã
 * dụng cụ OL3D-... để tránh nhận nhầm chữ kéo từ chỗ khác).
 * Không bao giờ ném lỗi — trả null khi không đọc được gì.
 */
export function readDroppedAssetId(
  getData: (type: string) => string | null | undefined,
): string | null {
  try {
    const primary = getData(DROP_ASSET_MIME);
    if (typeof primary === 'string' && primary.trim() !== '') {
      return primary.trim();
    }
    const plain = getData('text/plain');
    if (typeof plain === 'string') {
      const trimmed = plain.trim();
      if (trimmed.startsWith(ASSET_ID_PREFIX)) return trimmed;
    }
  } catch {
    // DataTransfer có thể không cho đọc ngoài sự kiện drop — coi như không có.
  }
  return null;
}

export type SpawnPosition = [number, number, number];

function clampSpawn(value: number, limit: number): number {
  return Math.max(-limit, Math.min(limit, value));
}

function isOccupied(
  x: number,
  z: number,
  occupied: ReadonlyArray<SpawnPosition>,
  minGapM: number = SAME_ASSET_MIN_GAP_M,
): boolean {
  return occupied.some((o) => {
    const dx = o[0] - x;
    const dz = o[2] - z;
    return dx * dx + dz * dz < minGapM * minGapM;
  });
}

/**
 * Tính vị trí sinh instance khi thả dụng cụ xuống bàn.
 * Giữ đúng vị trí thả khi còn trống; nếu đã có instance đang đứng
 * trong vòng `minGapM` (đặc biệt khi raycast trượt → rơi về tâm bàn)
 * thì đẩy nhẹ sang chỗ trống gần nhất (8 hướng, các vòng bán kính
 * tới `maxSearchRadiusM`) để món mới không chui hẳn dưới món cũ
 * khiến người dùng tưởng "không thêm được". Luôn kẹp trong giới hạn
 * bàn.
 *
 * SỬA (lỗi phụ Preview vòng 3, 05/12/2026): trước đây App.tsx chỉ
 * truyền các instance CÙNG LOẠI vào `occupied` nên 4 món KHÁC LOẠI
 * thả về cùng tâm bàn vẫn chồng đúng 1 chỗ, nhãn chồng chéo. Giờ
 * App.tsx truyền TẤT CẢ món đang có trên bàn với `minGapM` = 0,16 m
 * (món thí nghiệm rộng 10–25 cm nên 5 cm vẫn chồng nhau); cùng loại
 * giữ mặc định 0,05 m. Bán kính tìm mở rộng tới 0,40 m để bàn đông
 * vẫn tìm được chỗ trống.
 *
 * SỬA VÒNG 5 (lỗi Preview vòng 4 — 4 món đặt lên bàn vẫn chồng cụm):
 * giữa bàn đã chật (7 món demo + bình clo + lọ natri chen nhau trong
 * vòng 0,5 m) nên tìm tới 0,4 m vẫn không có chỗ trống → hàm lặng lẽ
 * giữ nguyên vị trí yêu cầu (chồng nhau). Đặt bằng nút được tìm xa
 * hơn (maxSearchRadiusM = 0,8 m, gần nửa chiều rộng bàn) để luôn
 * thoát ra chỗ trống thật; kéo-thả giữ 0,4 m như cũ (người dùng thả
 * đâu thì món ở gần đó, không nhảy xa bất ngờ).
 */
export function resolveSpawnPosition(
  requested: SpawnPosition,
  occupied: ReadonlyArray<SpawnPosition>,
  minGapM: number = SAME_ASSET_MIN_GAP_M,
  maxSearchRadiusM: number = 0.4,
): SpawnPosition {
  const x0 = clampSpawn(requested[0], SPAWN_LIMIT_X_M);
  const z0 = clampSpawn(requested[2], SPAWN_LIMIT_Z_M);
  if (!isOccupied(x0, z0, occupied, minGapM)) {
    return [x0, requested[1], z0];
  }
  const directions: Array<[number, number]> = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
    [1, 1],
    [1, -1],
    [-1, 1],
    [-1, -1],
  ];
  const radii = [0.08, 0.16, 0.24, 0.32, 0.4, 0.48, 0.56, 0.64, 0.72, 0.8].filter(
    (r) => r <= maxSearchRadiusM + 1e-9,
  );
  for (const radius of radii) {
    for (const [dx, dz] of directions) {
      const x = clampSpawn(x0 + dx * radius, SPAWN_LIMIT_X_M);
      const z = clampSpawn(z0 + dz * radius, SPAWN_LIMIT_Z_M);
      if (!isOccupied(x, z, occupied, minGapM)) {
        return [x, requested[1], z];
      }
    }
  }
  // Bàn quá chật: giữ vị trí yêu cầu (món vẫn được thêm, chỉ chồng nhau).
  return [x0, requested[1], z0];
}

/**
 * Lưới ô đặt dụng cụ khi bấm nút "Đặt lên bàn" trong danh mục (15 ô rải
 * khắp mặt bàn, KHÔNG phải xoắn ốc quanh tâm).
 *
 * BỐI CẢNH (lỗi Preview vòng 5, 05/12/2026 — đã sửa 1 lần vẫn lỗi):
 * 4 món đặt bằng nút trong danh mục chụm lại 1 điểm giữa bàn, 4 nhãn
 * xếp thành cột dọc, mặt bàn xung quanh trống trơn. Truy vết đường chạy
 * thật: nút "Đặt lên bàn" gọi handleAddAssetToScene (App.tsx) với vị trí
 * xoắn ốc quanh tâm bàn — góc (idx*1.15) % 2π, bán kính tối đa 0,43 m —
 * rồi mới qua resolveSpawnPosition (tìm tối đa 0,8 m). Mô phỏng bằng
 * scene demo thật cho thấy 4 món ra cách nhau 0,176–0,601 m (đúng ≥
 * 0,16 m) nhưng TẤT CẢ vẫn nằm trong một mảng tròn đường kính 0,86 m
 * ở giữa bàn dài 3,3 m — nhìn từ góc rộng mặc định thì chỉ là một cụm
 * chấm nhỏ, nhãn 2D chồng nhau nên hệ chống đè nhãn xếp chúng thành
 * cột dọc. Sửa đúng gốc: vị trí xin ban đầu phải rải KHẮP bàn ngay từ
 * đầu (x từ −0,85 tới 0,85; z từ −0,38 tới 0,38), resolveSpawnPosition
 * chỉ còn là lưới an toàn tránh chồng món đã có.
 *
 * SỬA VÒNG 7 (lỗi Preview vòng 6 — 2 món đặt bằng nút rơi lên nóc
 * 2 tủ vật phẩm hai bên): ô lưới cũ trải x tới ±1,35 — VƯỢT mặt bàn
 * chính (bàn gỗ 2,00 × 1,00 m, giới hạn đặt X ∈ [−0,94; 0,94],
 * Z ∈ [−0,46; 0,46], xem BENCH_LIMIT_X/Z trong
 * khung-nhin-phong-lab-3d.tsx) nên ô x = ±1,05/±1,35 nằm trên Kệ gỗ
 * 2 tầng Trái/Phải (X ∈ [−1,94; −1,10] & [1,10; 1,94]) — món đặt
 * vào đó đứng trên nóc tủ thay vì mặt bàn. Ô mới chỉ lấy trong mặt
 * bàn giữa (|x| ≤ 0,85, |z| ≤ 0,38, chừa biên cho món rộng 10–25 cm),
 * không bao giờ chạm tới kệ/tủ hai bên.
 *
 * Thứ tự 15 ô cố định: 2 ô liên tiếp luôn cách nhau ≥ 0,5 m nên 4 món
 * đặt liên tiếp không bao giờ rơi vào cùng một góc bàn; ô lấy theo
 * `idx % 15` (idx = tổng số instance) nên đặt thêm món thứ 16 lại quay
 * về ô đầu (lúc đó resolveSpawnPosition sẽ đẩy ra chỗ trống).
 */
const BENCH_GRID_CELLS: ReadonlyArray<readonly [number, number]> = [
  [-0.85, 0.0],
  [0.85, 0.0],
  [0.0, 0.38],
  [-0.45, -0.38],
  [0.45, 0.38],
  [-0.85, 0.38],
  [0.85, -0.38],
  [0.0, -0.38],
  [-0.45, 0.38],
  [0.45, -0.38],
  [-0.85, -0.38],
  [0.85, 0.38],
  [0.0, 0.0],
  [-0.85, 0.0],
  [0.45, 0.0],
];

/** Ô lưới bàn cho lần đặt thứ `instanceIndex` (đặt bằng nút danh mục). */
export function computeBenchGridCell(instanceIndex: number): SpawnPosition {
  const cell =
    BENCH_GRID_CELLS[
      ((instanceIndex % BENCH_GRID_CELLS.length) +
        BENCH_GRID_CELLS.length) %
        BENCH_GRID_CELLS.length
    ];
  return [cell[0], 0, cell[1]];
}

/**
 * Độ lệch đặt dụng cụ "cạnh" một món neo (lọ natri / bình clo) khi nút
 * "Đặt đủ dụng cụ" đặt nhiều món cùng lúc (handleNaClSpawnEquipment,
 * App.tsx).
 *
 * SỬA VÒNG 5 (lỗi Preview vòng 4 — 4 món đặt lên bàn vẫn chồng cụm):
 * trước đây độ lệch tính từ `placedCount` (tổng số món đang có trên
 * bàn) — nhưng nút đặt 3 món trong MỘT vòng lặp đồng bộ, state React
 * chưa kịp cập nhật nên cả 3 lần gọi thấy cùng một `placedCount` →
 * cùng một độ lệch → cùng một vị trí yêu cầu. Độ lệch giờ tính từ
 * CHỈ SỐ CỦA MÓN TRONG LÔ (batchIndex: 0, 1, 2, ...) nên mỗi món xin
 * một vị trí khác nhau ngay từ đầu: lệch sang phải từng bậc 0,16 m
 * (đủ khoảng cách tối thiểu), mỗi 3 món xuống một hàng mới. Vị trí
 * cuối vẫn qua resolveSpawnPosition để tránh đồ đã có trên bàn.
 */
export function computeNaClSpawnOffset(batchIndex: number): [number, number] {
  const i = Math.max(0, Math.floor(batchIndex));
  return [0.12 + (i % 3) * 0.16, 0.08 + Math.floor(i / 3) * 0.16];
}

/**
 * Món có được liệt kê cho người dùng chọn trong danh sách dụng cụ không.
 * Món `hiddenFromCatalog` (VD: mẩu giấy pH) chỉ sinh ra nội bộ (xé từ
 * tập giấy) nên không hiện ở thanh dụng cụ / tìm kiếm / AssetExplorer —
 * nhưng entry trong catalog vẫn tồn tại để logic sinh instance chạy được.
 */
export function isListableCatalogAsset(asset: {
  hiddenFromCatalog?: boolean;
}): boolean {
  return !asset.hiddenFromCatalog;
}

/**
 * Trả về bản sao của scene với bàn TRỐNG (dùng cho nút
 * "Đặt lại bàn thí nghiệm" — quyết định của người dùng: đặt lại thì
 * bàn phải trống, không khôi phục 8 món demo của INITIAL_DEMO_SCENE).
 * Giữ nguyên mọi thuộc tính khác của scene (môi trường, tên, camera...),
 * chỉ tăng sceneRevision để viewport đồng bộ lại.
 *
 * NGOẠI LỆ (Tran yêu cầu 05/12/2026 — xương phải thấy ngay khi mở app):
 * các instance đứng TRÊN SÀN PHÒNG (parentZone 'room-floor', hiện chỉ có
 * bộ xương người ở góc phải phòng) KHÔNG phải đồ trên bàn nên được GIỮ
 * LẠI — bàn trống nhưng bộ xương vẫn đứng đó. Chỉ dọn các instance trên
 * bàn (parentZone khác 'room-floor'). Trước đây hàm này xóa cả xương nên
 * mở app bằng nút "Thêm dự án (Bàn thí nghiệm trống)" thì phòng không
 * còn xương (lỗi Preview vòng cuối 05/12/2026).
 */
export function emptyBenchScene<T extends { instances: Array<{ parentZone?: string }>; sceneRevision: number }>(
  scene: T,
): T {
  return {
    ...scene,
    sceneRevision: scene.sceneRevision + 1,
    instances: scene.instances.filter(
      (inst) => inst.parentZone === 'room-floor',
    ),
  };
}
