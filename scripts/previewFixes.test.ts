/**
 * Test khóa các lỗi Preview app 1521d7b4 (sửa đợt 04/12).
 * Chạy bằng: npx tsx scripts/previewFixes.test.ts
 * (File này cũng phải sạch khi `npm run lint`.)
 *
 * Lỗi 1 — số đếm mâu thuẫn: trang chủ 115, nút thư viện 114, chân modal
 *   nơ-ron "128 thiết bị, 177 khớp nối" + số khớp nối đổi theo lựa chọn.
 *   Sự thật: catalog 128 mục = 115 thiết bị + 13 mẫu vật; mạng nơ-ron
 *   128 node / 177 cạnh; chỉ 1 món ẩn khỏi danh sách (mẩu giấy pH).
 * Lỗi 2 — nhãn món mới chép sai "66.3 g · 24.5 cm³" (số mặc định của Vật
 *   rắn kim loại) — khóa bằng massVolumeBadge: chỉ hiện số liệu thật.
 * Lỗi 4 — phương trình trong bảng chi tiết nơ-ron hiện mã LaTeX thô
 *   ("$4\\text{Al} + 3\\text{O}_2 \\rightarrow ...$") — khóa bằng
 *   latexToUnicode (cùng dạng thẻ kết quả phản ứng vẫn hiện).
 * Lỗi 3 (panel không cuộn) + lỗi 6 (nút đặt đủ bộ) là sửa giao diện,
 *   không test được bằng unit test — kiểm chứng bằng Preview.
 */

import { MOCK_EQUIPMENT_ASSETS } from '../src/data/mockCatalog';
import permanentlyDeletedAssets from '../src/data/permanentlyDeletedAssets.json';
import {
  NEURAL_DEVICE_NODES,
  NEURAL_SYNAPSE_EDGES,
} from '../src/domain/neuralNetworkTopology';
import { isListableCatalogAsset } from '../src/three-runtime/benchDropUtils';
import { latexToUnicode } from '../src/utils/latexToUnicode';
import { massVolumeBadge } from '../src/utils/catalogBadge';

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

const byId = (id: string) =>
  MOCK_EQUIPMENT_ASSETS.find((a) => a.assetId === id);

console.log('A. Số đếm đồng nhất (lỗi 1)');
{
  const total = MOCK_EQUIPMENT_ASSETS.length;
  const equipment = MOCK_EQUIPMENT_ASSETS.filter((a) => a.kind === 'equipment').length;
  const specimen = MOCK_EQUIPMENT_ASSETS.filter((a) => a.kind === 'specimen').length;
  check('A1a Catalog 123 mục', total === 123, `got ${total}`);
  check('A1b 110 thiết bị', equipment === 110, `got ${equipment}`);
  check('A1c 13 mẫu vật', specimen === 13, `got ${specimen}`);
  check('A1d 110 + 13 = 123', equipment + specimen === total);
  const listable = MOCK_EQUIPMENT_ASSETS.filter(isListableCatalogAsset);
  check(
    'A1e Chỉ 1 món ẩn khỏi danh sách (mẩu giấy pH) → liệt kê 122',
    listable.length === 122,
    `got ${listable.length}`,
  );
  check(
    'A1f Món ẩn duy nhất là OL3D-EQP-PHP-0002',
    MOCK_EQUIPMENT_ASSETS.filter((a) => a.hiddenFromCatalog).length === 1 &&
      byId('OL3D-EQP-PHP-0002')?.hiddenFromCatalog === true,
  );
  check('A1g Mạng nơ-ron 123 node', NEURAL_DEVICE_NODES.length === 123, `got ${NEURAL_DEVICE_NODES.length}`);
  check('A1h Mạng nơ-ron 167 cạnh', NEURAL_SYNAPSE_EDGES.length === 167, `got ${NEURAL_SYNAPSE_EDGES.length}`);
  check(
    'A1i Mọi node nơ-ron khớp 1 mục catalog',
    NEURAL_DEVICE_NODES.every((n) => byId(n.assetId) !== undefined),
  );
  const removedAssets = [
    'OL3D-EQP-PWR-220V',
    'OL3D-EQP-DC-WIRE-0001',
    'OL3D-EQP-LTM-0003',
    'OL3D-EQP-LTM-0004',
    'OL3D-EQP-RSS-0001',
  ];
  check(
    'A1j 5 thiết bị bị xóa vĩnh viễn không còn trong catalog và có trong permanentlyDeletedAssets',
    removedAssets.every(
      (id) => byId(id) === undefined && permanentlyDeletedAssets.includes(id),
    ),
  );
}

console.log('B. Nhãn chỉ hiện số liệu thật (lỗi 2)');
{
  // Các món mới từng hiện sai "66.3 g · 24.5 cm³" — giờ không hiện dòng số liệu.
  for (const id of [
    'OL3D-EQP-ALP-0001', // lọ bột nhôm
    'OL3D-EQP-CRD-0001', // đĩa kết tinh
    'OL3D-EQP-WHP-0001', // tờ giấy trắng
    'OL3D-EQP-O2F-0001', // bình O₂
    'OL3D-EQP-PRP-0001', // lọ phosphor đỏ
    'OL3D-EQP-PP-0001', // lọ phenolphthalein
    'OL3D-EQP-GBS-0001', // chậu thủy tinh
  ]) {
    const asset = byId(id);
    check(`B1 ${id}: không hiện dòng số liệu`, asset !== undefined && massVolumeBadge(asset) === '', `got "${asset ? massVolumeBadge(asset) : 'NOT FOUND'}"`);
  }
  // Món có số liệu thật thì hiện đúng số đó (không kèm số giả).
  check(
    'B2a Vật rắn kim loại: 66.3 g · 24.5 cm³ (số thật của nó)',
    massVolumeBadge(byId('OL3D-EQP-SLD-0001')!) === '66.3 g · 24.5 cm³',
    `got "${massVolumeBadge(byId('OL3D-EQP-SLD-0001')!)}"`,
  );
  check(
    'B2b Muỗng đốt (CSP-0001): chỉ 45.0 g, không kèm thể tích giả',
    massVolumeBadge(byId('OL3D-EQP-CSP-0001')!) === '45.0 g',
    `got "${massVolumeBadge(byId('OL3D-EQP-CSP-0001')!)}"`,
  );
  check(
    'B2c Kẹp gắp (TON-0001): chỉ 80.0 g, không kèm thể tích giả',
    massVolumeBadge(byId('OL3D-EQP-TON-0001')!) === '80.0 g',
    `got "${massVolumeBadge(byId('OL3D-EQP-TON-0001')!)}"`,
  );
  check(
    'B2d Muỗng đốt (SPOON-0001): chỉ 24.0 g',
    massVolumeBadge(byId('OL3D-EQP-SPOON-0001')!) === '24.0 g',
    `got "${massVolumeBadge(byId('OL3D-EQP-SPOON-0001')!)}"`,
  );
  // Quét toàn catalog: nhãn không bao giờ chứa số liệu món đó không có.
  let bad: string[] = [];
  for (const asset of MOCK_EQUIPMENT_ASSETS) {
    const badge = massVolumeBadge(asset);
    const mass = asset.scientificProperties?.referenceMass?.value;
    const vol = asset.scientificProperties?.referenceVolume?.value;
    const expectedParts: string[] = [];
    if (mass !== undefined) expectedParts.push(`${mass.toFixed(1)} g`);
    if (vol !== undefined) expectedParts.push(`${vol.toFixed(1)} cm³`);
    if (badge !== expectedParts.join(' · ')) bad.push(asset.assetId);
  }
  check('B3 Quét toàn catalog: nhãn = đúng số liệu thật của từng món', bad.length === 0, `sai ở: ${bad.join(', ')}`);
  // Không món nào (trừ chính Vật rắn kim loại) được hiện "66.3 g · 24.5 cm³".
  const fakeCopies = MOCK_EQUIPMENT_ASSETS.filter(
    (a) => a.assetId !== 'OL3D-EQP-SLD-0001' && massVolumeBadge(a) === '66.3 g · 24.5 cm³',
  );
  check('B4 Không món nào khác hiện "66.3 g · 24.5 cm³"', fakeCopies.length === 0, `got ${fakeCopies.map((a) => a.assetId).join(', ')}`);
}

console.log('C. Công thức LaTeX → Unicode (lỗi 4)');
{
  check(
    'C1a 4Al + 3O₂ → 2Al₂O₃',
    latexToUnicode('4\\text{Al} + 3\\text{O}_2 \\rightarrow 2\\text{Al}_2\\text{O}_3') === '4Al + 3O₂ → 2Al₂O₃',
    `got "${latexToUnicode('4\\text{Al} + 3\\text{O}_2 \\rightarrow 2\\text{Al}_2\\text{O}_3')}"`,
  );
  check(
    'C1b 4P + 5O₂ → 2P₂O₅',
    latexToUnicode('4\\text{P} + 5\\text{O}_2 \\rightarrow 2\\text{P}_2\\text{O}_5') === '4P + 5O₂ → 2P₂O₅',
  );
  check(
    'C1c 2Na + 2H₂O → 2NaOH + H₂↑',
    latexToUnicode('2\\text{Na} + 2\\text{H}_2\\text{O} \\rightarrow 2\\text{NaOH} + \\text{H}_2\\uparrow') ===
      '2Na + 2H₂O → 2NaOH + H₂↑',
  );
  check(
    'C1d 2Fe + 3Cl₂ → 2FeCl₃',
    latexToUnicode('2\\text{Fe} + 3\\text{Cl}_2 \\rightarrow 2\\text{FeCl}_3') === '2Fe + 3Cl₂ → 2FeCl₃',
  );
  check(
    'C1e C₁V₁ = C₂V₂ (chỉ số 1 ký tự)',
    latexToUnicode('C_1 V_1 = C_2 V_2') === 'C₁ V₁ = C₂ V₂',
  );
  check(
    'C1f 1 ≤ pH ≤ 14',
    latexToUnicode('1 \\leq \\text{pH} \\leq 14') === '1 ≤ pH ≤ 14',
  );
  check(
    'C1g Chữ thường không LaTeX giữ nguyên',
    latexToUnicode('A + G = T + C') === 'A + G = T + C',
  );
  check(
    'C1h Không còn dấu $ hay lệnh LaTeX trong kết quả',
    !latexToUnicode('4\\text{Al} + 3\\text{O}_2 \\rightarrow 2\\text{Al}_2\\text{O}_3').includes('$') &&
      !latexToUnicode('4\\text{Al} + 3\\text{O}_2 \\rightarrow 2\\text{Al}_2\\text{O}_3').includes('\\'),
  );
}

console.log(`\nPreviewFixes: ${checks - failures}/${checks} checks passed, ${failures} failed.`);
if (failures > 0) process.exit(1);
