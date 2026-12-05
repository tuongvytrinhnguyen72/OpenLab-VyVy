/**
 * Bay camera tới dụng cụ khi chọn + cờ chặn bay của cú bấm nhãn.
 *
 * BỐI CẢNH (lỗi Preview vòng 5, 05/12/2026): bấm nhãn thì camera đứng
 * yên (đạt), nhưng chọn bằng chip bàn / tìm kiếm thì camera CŨNG đứng
 * yên, không bay tới dụng cụ đó.
 *
 * Truy vết đường chạy thật cho thấy HAI vấn đề riêng biệt:
 *  1. Cờ chặn bay bị kẹt (đúng như nghi ngờ): cờ suppressCameraFlyRef
 *     là boolean — bấm nhãn vào món ĐANG được chọn thì activeInstance
 *     không đổi nên effect không chạy, cờ còn true; lần chọn sau (bằng
 *     chip/tìm kiếm) tiêu thụ cờ cũ và chặn luôn cú bay của nó. Sửa:
 *     cờ gắn theo instanceId + chỉ đặt khi lựa chọn thực sự đổi, và
 *     effect luôn dọn cờ sau khi đọc (dù có bay hay không).
 *  2. Với dụng cụ THƯỜNG thì trước đây CHƯA TỪNG có cơ chế bay tới khi
 *     chọn — cú bay duy nhất khi chọn là vào/ra chế độ xem xương
 *     (effect activeInstance) và soi thị kính kính hiển vi. Nên dù cờ
 *     không kẹt, chọn Dao cắt Natri / Kim loại Natri bằng chip/tìm
 *     kiếm cũng không bay. Sửa (vòng 6): thêm bay tới dụng cụ thường
 *     khi chọn qua chip/tìm kiếm/bấm trực tiếp; bấm nhãn vẫn đứng yên
 *     (cờ chặn); đặt món mới lên bàn thì không bay (món vừa đặt chưa
 *     có ở lần render trước — người dùng vừa đặt nên đã biết nó ở
 *     đâu); commit vị trí sau khi kéo không bay lại.
 *
 * Các quy tắc dưới đây là hàm thuần để test được bằng
 * `npx tsx kiem-thu/bay-camera-khi-chon.test.ts`; khung-nhin-phong-lab-3d.tsx
 * cài đặt đúng các quy tắc này trong effect theo dõi activeInstance.
 */

/** Cờ chặn bay do bấm nhãn đặt — gắn theo instanceId để không kẹt sang lần chọn khác. */
export type CameraFlySuppress = { instanceId: string } | null;

/**
 * Cú bấm nhãn có nên đặt cờ chặn bay không? Chỉ đặt khi lựa chọn thực
 * sự đổi (nhãn của món khác món đang chọn) — bấm nhãn vào món ĐANG
 * chọn thì activeInstance không đổi, effect không chạy, cờ đặt ra sẽ
 * kẹt lại và chặn nhầm cú bay của lần chọn sau.
 */
export function shouldSetCameraFlySuppress(input: {
  labelInstanceId: string;
  selectedInstanceId: string | null;
}): boolean {
  return input.labelInstanceId !== input.selectedInstanceId;
}

/** Cờ chặn có áp dụng cho lựa chọn hiện tại không (đúng món + còn hiệu lực)? */
export function isCameraFlySuppressed(
  suppress: CameraFlySuppress,
  activeInstanceId: string | null,
): boolean {
  return (
    suppress !== null &&
    activeInstanceId !== null &&
    suppress.instanceId === activeInstanceId
  );
}

/**
 * Có bay camera tới dụng cụ vừa chọn không?
 * Bay khi: là dụng cụ thường (không phải xương — xương có đường bay
 * riêng vào/ra chế độ xem 360°) + không bị cờ nhãn chặn + lựa chọn
 * đổi sang món khác + món đã có từ trước (không phải vừa đặt lên bàn)
 * + không đang kéo.
 */
export function shouldFlyToSelectedInstance(input: {
  archetype: string | undefined;
  suppressFly: boolean;
  instanceId: string | null;
  lastSelectedInstanceId: string | null;
  wasKnownInstance: boolean;
  isDragging: boolean;
}): boolean {
  if (input.archetype === 'skeleton') return false;
  if (input.suppressFly) return false;
  if (input.instanceId === null) return false;
  if (input.instanceId === input.lastSelectedInstanceId) return false;
  if (!input.wasKnownInstance) return false;
  if (input.isDragging) return false;
  return true;
}

/**
 * Đích bay tới dụng cụ: ngắm vào tâm hộp bao, camera đứng trên hướng
 * nhìn hiện tại (chỉ tiến lại gần, không xoay vòng quanh) ở khoảng
 * cách theo kích thước món — món nhỏ (15 cm) thì lại gần 0,85 m, món
 * lớn (1 m) thì đứng xa tới 2,6 m. Kẹp đích trong giới hạn phòng như
 * focusSkeletonCamera.
 */
export function computeFlyToInstanceGoal(input: {
  center: { x: number; y: number; z: number };
  sizeM: number;
  viewDir: { x: number; y: number; z: number };
}): {
  position: { x: number; y: number; z: number };
  target: { x: number; y: number; z: number };
} {
  const dist = Math.min(Math.max(input.sizeM * 2.2, 0.85), 2.6);
  const dirLen = Math.hypot(input.viewDir.x, input.viewDir.y, input.viewDir.z);
  const dx = dirLen > 1e-6 ? input.viewDir.x / dirLen : 0;
  const dy = dirLen > 1e-6 ? input.viewDir.y / dirLen : 0;
  const dz = dirLen > 1e-6 ? input.viewDir.z / dirLen : -1;
  const clamp = (v: number, min: number, max: number) =>
    Math.min(max, Math.max(min, v));
  return {
    position: {
      x: clamp(input.center.x - dx * dist, -6.6, 6.6),
      y: clamp(input.center.y - dy * dist, 0.3, 3.0),
      z: clamp(input.center.z - dz * dist, -3.5, 5.8),
    },
    target: { x: input.center.x, y: input.center.y, z: input.center.z },
  };
}
