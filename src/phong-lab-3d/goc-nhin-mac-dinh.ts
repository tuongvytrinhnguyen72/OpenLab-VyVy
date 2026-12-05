/**
 * Góc nhìn camera MẶC ĐỊNH khi mở app (Tran yêu cầu 05/12/2026): mở app
 * lên phải thấy bộ xương đứng góc phải phòng (6,6; 0; −3,3) NGAY.
 *
 * Giá trị đã kiểm chứng bằng phép chiếu camera thật (phép chiếu phối cảnh,
 * FOV dọc 54° màn ngang / 50° màn dọc) với các điểm mốc: đầu xương
 * (6,6; 1,78; −3,3), chân đế (6,6; 0; −3,3), tâm bàn (0; 0,82; 0),
 * ổ điện âm sàn (0,3; 0; 0,28), mép trên bảng đen (y = 3,10):
 * - Màn ngang (16:9, 4:3): thấy đủ xương + bàn + toàn bộ bảng đen + ổ điện.
 * - Màn dọc điện thoại (tỉ lệ tới 0,43): thấy đủ xương + bàn + ổ điện
 *   (mép trên bảng đen không thể lọt khung hẹp cùng lúc với xương — giới
 *   hạn hình học, bảng đen vốn đã ngoài khung ở góc dọc cũ).
 * Góc dọc dùng chéo trái-trước để xương lẫn bàn cùng lọt khung hẹp; khoảng
 * cách camera–điểm ngắm 7,62 m < OrbitControls maxDistance 8,5 m nên không
 * bị bóp lại khi mở app.
 */
import { BENCH_SURFACE_Y } from './dong-co-moi-truong-phong-lab';

export interface DefaultCameraView {
  position: [number, number, number];
  target: [number, number, number];
}

export function getDefaultCameraView(isPortraitMobile: boolean): DefaultCameraView {
  if (isPortraitMobile) {
    return { position: [-2.5, 2.2, 4.2], target: [2.5, 0.9, -1.4] };
  }
  return { position: [0.0, 3.0, 4.8], target: [0.8, 0.7, -0.5] };
}

/**
 * Độ nhạy kéo xoay camera của OrbitControls (mặc định của three.js là
 * 1,0). SỬA VÒNG 6 (lỗi phụ Preview vòng 5 — kéo xoay camera rất nhạy/
 * khó lường: một lần kéo lật camera thành góc nhìn từ trên xuống rồi
 * chui xuống dưới lọ natri): giảm còn 0,55 để một lần kéo chỉ xoay
 * vừa phải, dễ đoán; nút "Đặt lại góc nhìn" khôi phục góc mặc định khi
 * lỡ xoay quá đà (xem handleFocusCameraPreset 'default').
 *
 * SỬA VÒNG 7 (lỗi Preview vòng 6 — 0,55 VẪN quá nhạy: kéo ngang ~250 px
 * xoay ~90°): truy vết thấy hằng này ĐÃ tới đúng OrbitControls thật
 * (gán ở khung-nhin-phong-lab-3d.tsx, orbit.rotateSpeed) — vấn đề là
 * GIÁ TRỊ. Công thức three.js r186: góc xoay = 2π × Δx / chiều cao
 * canvas × rotateSpeed. Với canvas cao 450–550 px (khung Preview):
 * 0,55 cho 250 px → 1,57–1,92 rad ≈ 90–110°. Giảm còn 0,22: 250 px →
 * 0,63–0,77 rad ≈ 36–44° (≤ ~45°), vẫn đủ xoay hết vòng khi kéo dài;
 * giới hạn cực (min/maxPolarAngle) giữ nguyên nên camera không lật
 * ngược hay chui xuống dưới bàn.
 * SỬA VÒNG 8 (lỗi phụ Preview vòng 7 — kéo 250 px chỉ xoay ~10–20°,
 * hơi chậm): người kiểm tra đo trên khung Preview cao ~1400 px nên
 * 0,22 chỉ cho 250 px → 2π×250/1400×0,22 ≈ 0,25 rad ≈ 14° (khớp đo
 * ~10–20°). Tăng lên 0,35: canvas cao 700 px → ~45°, canvas cao
 * 1400 px → ~22°, canvas cao 450 px → ~70° (kéo ngắn không vọt quá
 * ~70°). Mức giữa an toàn cho mọi cỡ khung.
 */
export const ORBIT_ROTATE_SPEED = 0.35;

/** Các preset góc nhìn của handleFocusCameraPreset (khung-nhin-phong-lab-3d.tsx). */
export type CameraPreset = 'bench-close' | 'room-overview' | 'default';

/**
 * Vị trí + điểm ngắm của một preset góc nhìn (hàm thuần để test được
 * bằng `npx tsx kiem-thu/camera-mac-dinh.test.ts`).
 *  - 'default': góc MẶC ĐỊNH khi mở app (getDefaultCameraView) — nút
 *    "Đặt lại góc nhìn" khôi phục đúng góc này.
 *  - 'room-overview': camera cao + lùi xa để thấy cả bộ xương đứng ở
 *    góc phải phòng (6,6; −3,3) lẫn bàn giữa.
 *  - 'bench-close': góc nhìn chuẩn sát bàn cho ai muốn làm việc gần.
 */
export function resolveCameraPreset(
  preset: CameraPreset,
  isPortraitMobile: boolean,
): DefaultCameraView {
  if (preset === 'default') return getDefaultCameraView(isPortraitMobile);
  if (preset === 'room-overview') {
    return {
      position: [0.0, isPortraitMobile ? 2.35 : 3.0, isPortraitMobile ? 3.35 : 4.8],
      target: [
        isPortraitMobile ? 0.0 : 0.8,
        isPortraitMobile ? 0.88 : 0.7,
        isPortraitMobile ? -0.1 : -0.5,
      ],
    };
  }
  return {
    position: [
      0.0,
      BENCH_SURFACE_Y + (isPortraitMobile ? 0.88 : 1.28),
      isPortraitMobile ? 1.62 : 2.9,
    ],
    target: [
      0.0,
      BENCH_SURFACE_Y + (isPortraitMobile ? -0.3 : 0.26),
      isPortraitMobile ? 0.1 : -0.55,
    ],
  };
}
