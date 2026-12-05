/**
 * Định tuyến gắp natri bằng kẹp gắp kim loại dài ra khỏi lọ natri.
 *
 * Bối cảnh (Tran báo 23:55 +07 ngày 2026-12-05): kéo kẹp gắp tới lọ
 * natri rồi thả ra thì không gắp được gì — hệ slot kéo-thả chỉ có
 * nhánh kẹp-gắp-giấy ('tongs-grab-strip') nên kéo kẹp tới lọ natri
 * không có slot nào, kẹp chỉ nằm xuống bàn. Sửa: thêm slot
 * 'tongs-grab-sodium' — thả kẹp lên lọ đang MỞ nắp thì gắp mẩu natri
 * ra, chạy đúng action như nút bấm trong panel (NaCl: 'take-sodium',
 * NaH2O: 'place-block-on-dish').
 *
 * Hàm thuần (không phụ thuộc React/Three) để test được bằng tsx:
 * bình clo (Na + Cl₂) được ưu tiên khi chưa lấy natri; nếu không thì
 * đĩa Petri (Na + H₂O) khi chưa lấy khối natri; cả hai đều đã lấy rồi
 * (hoặc chưa mở thí nghiệm nào) thì không còn gì để gắp.
 */
export type TongsSodiumGrabTarget = 'na-cl' | 'na-h2o';

export function resolveTongsSodiumGrabTarget(
  naClFlaskPresent: boolean,
  naClSodiumTaken: boolean,
  naH2ODishPresent: boolean,
  naH2OBlockOnDish: boolean,
): TongsSodiumGrabTarget | null {
  if (naClFlaskPresent && !naClSodiumTaken) return 'na-cl';
  if (naH2ODishPresent && !naH2OBlockOnDish) return 'na-h2o';
  return null;
}
