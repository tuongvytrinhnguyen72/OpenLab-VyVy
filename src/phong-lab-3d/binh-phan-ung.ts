/**
 * Các archetype bình chứa dùng cho phản ứng hóa học (cùng danh sách với
 * thẻ kết quả phản ứng ReactionResultCard): cốc, bình tam giác, ống
 * đong, bình đun, chén sứ, bình tràn, bình cầu, mặt kính đồng hồ. Dùng
 * để xác định bình chứa đang chọn cho chế độ "Xem gần phản ứng"
 * (handleToggleReactionCloseup trong khung-nhin-phong-lab-3d.tsx).
 *
 * Tách ra file thuần để test được bằng `npx tsx` mà không cần render
 * viewport: nút "Xem gần phản ứng" chỉ cần đang chọn một bình chứa
 * trong danh sách này là hoạt động — KHÔNG yêu cầu phản ứng đang diễn
 * ra (xem test trong kiem-thu/xem-gan-phan-ung.test.ts).
 */
export const REACTION_VESSEL_ARCHETYPES: ReadonlySet<string> = new Set([
  'beaker-250',
  'beaker-bomex-100',
  'graduated-cylinder',
  'erlenmeyer-flask',
  'thermal-heating-vessel',
  'porcelain-dish',
  'evaporating-porcelain-dish',
  'overflow-can',
  'distillation-flask',
  'watch-glass-dish',
]);

/** Archetype này có phải bình chứa xem được gần phản ứng không? */
export function isReactionVesselArchetype(
  archetype: string | undefined | null,
): boolean {
  return archetype !== undefined && archetype !== null
    ? REACTION_VESSEL_ARCHETYPES.has(archetype)
    : false;
}
