/**
 * Phân biệt BẤM NHẸ với KÉO trên bộ xương người (không cần Shift).
 *
 * BỐI CẢNH (lỗi Preview vòng 5, 05/12/2026 — đã sửa 3 lần vẫn lỗi):
 * kéo chuột không Shift vào thân/lồng sườn xương (5 lần) + chân đế thì
 * 4 lần xương KHÔNG nhúc nhích mà chỉ CHỌN từng xương con + mở bảng
 * chi tiết; 1 lần xương dịch tới giữa phòng rồi nằm sau tủ kính.
 *
 * Nguyên nhân gốc: pointerdown vào xương chạy NGAY đường chọn (gọi
 * onSelectInstance + enterSkeletonObserve + mở sheet điều khiển) rồi
 * mới tới khối kéo lăn — lần chọn đó đổi state React, vào chế độ quan
 * sát 360°, mở panel: mọi hiệu ứng phụ chạy ngay trong lúc tay đang
 * chuẩn bị kéo nên đường kéo không bao giờ khởi động sạch được. Dung
 * sai tia 0,12 m (vòng 5) chỉ cứu trường hợp tia KHÔNG trúng món nào,
 * còn kéo vào thân xương thì tia trúng xương nên vẫn đi đường chọn.
 *
 * Sửa đúng cơ chế (vòng 6): pointerdown vào xương thì CHƯA chọn gì
 * cả — chỉ ghi lại cú chạm đang chờ (pending) + giương đường kéo lăn.
 * Nếu con trỏ di chuyển quá ngưỡng thì bắt đầu kéo lăn (tắt orbit
 * ngay); nếu nhả tay mà chưa kéo quá ngưỡng thì mới chọn xương + mở
 * thẻ tên/chức năng (đường chạm nhẹ cũ). Nhấp đúp (2 chạm nhẹ cùng
 * vùng trong 400 ms) vẫn tháo rời vùng đó như cũ.
 *
 * Đợt sửa 7 (lỗi Preview vòng 6 — đường kéo RIÊNG hỏng 4 vòng): xương
 * KHÔNG còn đường kéo riêng nữa mà lăn qua đường kéo CHUNG pendingGrab
 * / ds như dụng cụ thường (cùng cơ chế phân biệt bấm/kéo, cùng cách
 * tắt orbit, cùng cách commit khi thả; phần riêng cho xương — mặt
 * phẳng sàn, grabOffset từ điểm bấm thật, kẹp sàn, y cố định — đã có
 * sẵn trong đường chung). Các hàm thuần dưới đây vẫn là luật phân biệt
 * bấm nhẹ/kéo và máy trạng thái chạm/kéo để test mô phỏng chuỗi
 * pointer của viewport.
 *
 * Các quy tắc dưới đây là hàm thuần để test được bằng
 * `npx tsx kiem-thu/keo-lan-xuong-nguoi.test.ts` (mô phỏng đúng chuỗi
 * pointerdown → pointermove → pointerup); khung-nhin-phong-lab-3d.tsx
 * cài đặt đúng các quy tắc này trong handler thật của nó.
 */

/** Ngưỡng di chuyển (px) phân biệt chạm nhẹ với kéo — khớp mọi đường kéo khác trong app. */
export const SKELETON_TAP_MOVE_THRESHOLD_PX = 6;

/** Khoảng thời gian (ms) giữa 2 chạm nhẹ cùng vùng thì tính là nhấp đúp tháo rời. */
export const SKELETON_DOUBLE_TAP_MS = 400;

/** Chế độ công cụ của viewport (khớp TransformToolMode trong App). */
export type SkeletonToolMode = 'translate' | 'rotate' | string;

/**
 * Cú bấm vào xương có giương đường kéo lăn không cần Shift không?
 * Kéo lăn khi: trúng bộ xương + không giữ Shift + không ở chế độ Xoay
 * bằng chuột. Shift + kéo (hoặc chế độ Xoay) vẫn đi đường vòng xoay
 * 360° bên dưới như cũ.
 */
export function isSkeletonRollDragGesture(input: {
  archetype: string | undefined;
  shiftKey: boolean;
  pointerType: string;
  toolMode: SkeletonToolMode;
}): boolean {
  return (
    input.archetype === 'skeleton' &&
    !input.shiftKey &&
    !(input.pointerType === 'mouse' && input.toolMode === 'rotate')
  );
}

/** Kết quả khi nhả tay sau một cú chạm/kéo vào xương. */
export type SkeletonPointerEndOutcome =
  | 'tap-select' // Chạm nhẹ: chọn xương + mở thẻ tên/chức năng (+ bay camera).
  | 'drag-end' // Đã kéo lăn: dừng đúng chỗ tay thả, commit vị trí chân đế.
  | 'none'; // Không phải chạm vào xương (hoặc đã bị hủy giữa chừng).

/**
 * Phân loại lúc nhả tay: chạm nhẹ (< ngưỡng, chưa từng lăn) thì chọn;
 * đã lăn (di chuyển ≥ ngưỡng hoặc cờ hasMoved) thì kết thúc kéo.
 */
export function classifySkeletonPointerEnd(input: {
  movedPx: number;
  dragHasMoved: boolean;
  isDragging: boolean;
}): SkeletonPointerEndOutcome {
  if (input.isDragging) return 'none';
  if (input.dragHasMoved || input.movedPx >= SKELETON_TAP_MOVE_THRESHOLD_PX) {
    return 'drag-end';
  }
  return 'tap-select';
}

/** Trạng thái của máy trạng thái chạm/kéo xương (dùng cho test mô phỏng). */
export type SkeletonPointerMachineState =
  | { phase: 'idle' }
  | {
      phase: 'pending';
      instanceId: string;
      regionId: string | null;
      pointerId: number;
      startClientX: number;
      startClientY: number;
    }
  | {
      phase: 'rolling';
      instanceId: string;
      pointerId: number;
      startClientX: number;
      startClientY: number;
    };

/**
 * pointerdown vào xương (đã qua điều kiện isSkeletonRollDragGesture):
 * CHƯA chọn gì — chỉ ghi cú chạm đang chờ. Trả về state mới.
 */
export function skeletonPointerDown(
  input: {
    instanceId: string;
    regionId: string | null;
    pointerId: number;
    clientX: number;
    clientY: number;
  },
): SkeletonPointerMachineState {
  return {
    phase: 'pending',
    instanceId: input.instanceId,
    regionId: input.regionId,
    pointerId: input.pointerId,
    startClientX: input.clientX,
    startClientY: input.clientY,
  };
}

/**
 * pointermove trong lúc chạm đang chờ: di chuyển ≥ ngưỡng thì chuyển
 * sang trạng thái đang lăn (startedRoll = true, viewport tắt orbit +
 * lăn chân đế theo tia chuột). Dưới ngưỡng thì vẫn là chạm chờ.
 */
export function skeletonPointerMove(
  state: SkeletonPointerMachineState,
  input: { pointerId: number; clientX: number; clientY: number },
): { state: SkeletonPointerMachineState; startedRoll: boolean } {
  if (state.phase !== 'pending' || state.pointerId !== input.pointerId) {
    return { state, startedRoll: false };
  }
  const movedPx = Math.hypot(
    input.clientX - state.startClientX,
    input.clientY - state.startClientY,
  );
  if (movedPx < SKELETON_TAP_MOVE_THRESHOLD_PX) {
    return { state, startedRoll: false };
  }
  return {
    state: {
      phase: 'rolling',
      instanceId: state.instanceId,
      pointerId: state.pointerId,
      startClientX: state.startClientX,
      startClientY: state.startClientY,
    },
    startedRoll: true,
  };
}

/**
 * pointerup: chạm nhẹ đang chờ thì 'tap-select' (viewport chọn xương +
 * mở thẻ + bay camera); đang lăn thì 'drag-end' (viewport commit vị
 * trí chân đế); không đúng pointerId hoặc không có chạm chờ thì 'none'.
 */
export function skeletonPointerUp(
  state: SkeletonPointerMachineState,
  input: { pointerId: number; clientX: number; clientY: number },
): { state: SkeletonPointerMachineState; outcome: SkeletonPointerEndOutcome } {
  if (state.phase === 'pending' && state.pointerId === input.pointerId) {
    const movedPx = Math.hypot(
      input.clientX - state.startClientX,
      input.clientY - state.startClientY,
    );
    const outcome = classifySkeletonPointerEnd({
      movedPx,
      dragHasMoved: false,
      isDragging: false,
    });
    return { state: { phase: 'idle' }, outcome };
  }
  if (state.phase === 'rolling' && state.pointerId === input.pointerId) {
    return { state: { phase: 'idle' }, outcome: 'drag-end' };
  }
  return { state, outcome: 'none' };
}
