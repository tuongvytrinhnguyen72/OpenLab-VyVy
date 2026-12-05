/**
 * Test nút "Xem gần phản ứng" (KHÔNG PHẢI LỖI — chỉ kiểm tra lại bằng
 * test, vòng 6). Chạy bằng: npx tsx kiem-thu/xem-gan-phan-ung.test.ts
 * (File này cũng phải sạch khi `npm run lint`.)
 *
 * BỐI CẢNH: nút "Xem gần phản ứng" nằm trong thanh công cụ dọc phải
 * khung 3D (item 7, luôn thấy được) + nút nổi trên mobile; bấm vào thì
 * handleToggleReactionCloseup đưa camera lại sát bình chứa đang chọn
 * để nhìn rõ bọt khí / đổi màu / kết tủa, bấm lại thì về góc toàn cảnh.
 * Nút KHÔNG yêu cầu phản ứng đang diễn ra — chỉ cần đang chọn một bình
 * chứa trong danh sách (cốc, bình tam giác, ống đong, bình đun, chén
 * sứ, bình tràn, bình cầu, mặt kính đồng hồ). Vì phản ứng luôn diễn ra
 * TRONG một bình chứa thuộc danh sách này nên nút hoạt động được ngay
 * cả khi phản ứng đang chạy.
 */

import {
  isReactionVesselArchetype,
  REACTION_VESSEL_ARCHETYPES,
} from '../src/phong-lab-3d/binh-phan-ung';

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

function testVesselArchetypes(): void {
  console.log('A. Bình chứa xem được gần phản ứng:');
  const reactingVessels = [
    'beaker-250', // cốc 250 mL — Na + H₂O, Al + O₂ dùng cốc/đĩa
    'beaker-bomex-100',
    'erlenmeyer-flask', // bình tam giác — Fe + Cl₂, CaCO₃ + H₂SO₄
    'graduated-cylinder',
    'thermal-heating-vessel',
    'porcelain-dish', // chén sứ — P + O₂ đốt trên chén
    'evaporating-porcelain-dish',
    'overflow-can',
    'distillation-flask',
    'watch-glass-dish',
  ];
  for (const arch of reactingVessels) {
    check(
      `A1. ${arch} là bình chứa xem được gần phản ứng`,
      isReactionVesselArchetype(arch) === true,
    );
  }
  check(
    'A2. Danh sách có đúng 10 archetype bình chứa',
    REACTION_VESSEL_ARCHETYPES.size === 10,
    `got ${REACTION_VESSEL_ARCHETYPES.size}`,
  );
  check(
    'A3. Kẹp gắp (không phải bình chứa) → nút báo chọn bình trước, không bay nhầm',
    isReactionVesselArchetype('metal-tongs') === false,
  );
  check(
    'A4. Bộ xương (không phải bình chứa) → không phải bình phản ứng',
    isReactionVesselArchetype('skeleton') === false,
  );
  check(
    'A5. Không chọn gì (undefined) → không phải bình phản ứng',
    isReactionVesselArchetype(undefined) === false,
  );
  check(
    'A6. Lọ hóa chất (không phải bình chứa phản ứng) → không bay nhầm',
    isReactionVesselArchetype('chemical-bottle-na-metal') === false,
  );
}

testVesselArchetypes();

console.log(`\nxem-gan-phan-ung: ${checks - failures}/${checks} kiểm tra đạt.`);
if (failures > 0) {
  console.log(`THẤT BẠI: ${failures} kiểm tra.`);
  process.exitCode = 1;
} else {
  console.log('Tất cả kiểm tra đều đạt.');
}
