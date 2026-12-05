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
