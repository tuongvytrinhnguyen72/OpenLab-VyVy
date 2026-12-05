/**
 * Test sửa "Tự thiết kế Dụng cụ AI" — FIX 1–5 (2026-12-04).
 * Chạy bằng: npx tsx kiem-thu/thiet-ke-dung-cu-ai-sua-loi.test.ts
 * (File này cũng phải sạch khi `npm run lint`.)
 *
 * Gồm:
 *  A. Làm tròn số đo (FIX 1): không còn số float dài kiểu 1.2000000476837158.
 *  B. Phác thảo 2D (FIX 1 + bổ sung sửa trực tiếp): tổng chiều cao các khối
 *     = chiều cao đã nhập; Ø khối chính = Ø đã nhập; sửa bằng ô nhập / kéo /
 *     thêm / xóa đều chia lại tổng đúng.
 *  C. Mẫu tự điền + nhãn/hình học hình trụ + kiểm tra dữ liệu + trùng tên (FIX 2).
 *  D. Một nguồn đếm + ảnh Fallback SVG đúng hình (FIX 3).
 *  E. Ngôn ngữ học sinh + gợi ý hỏi đáp theo loại dụng cụ (FIX 4).
 *  F. Bước chọn nguyên lý hoạt động (FIX 5).
 *  H. Nối mạch thật (D1): dụng cụ AI chọn "Nối mạch được" / "Đồng hồ đo"
 *     được đổi archetype sang mạch DC có sẵn (dc-ammeter / dc-voltmeter /
 *     dc-rheostat-20), cọc cắm đặt tên terminal_<id> để bắt dính dây,
 *     kim chỉ theo dòng/áp bộ giải mạch; đèn cồn không còn "Dụng cụ chứa"
 *     (ép thành chứa sẽ phá điều khiển nhiệt độ).
 *  I. Phác thảo 2D → mô hình 3D họ thủy tinh (D3): ống đong / ống nghiệm
 *     lấy tỉ lệ chân đế + thân chính từ khối phác thảo (Ø thân = Ø nhập).
 *
 * LEFTOVER ĐÃ SỬA XONG (parent, sau khi agent xương hoàn thành): 2 chỗ
 * `equipmentCount={filteredAssets.length}` (dòng 8596, 8769) đã đổi thành
 * `equipmentCount={allAssets.length}` — mọi bộ đếm giờ cùng một nguồn.
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  addSketchPart,
  applyPrincipleToModuleControls,
  buildShapeIllustrationSvg,
  findDuplicateEquipmentName,
  formatCm1,
  getCompatiblePrinciples,
  getOperatingPrincipleLabelVi,
  getPrincipleBehaviorFlags,
  getQaSuggestions,
  getTemplateDefaults,
  isCylindricalTemplateId,
  normalizeSketchParts,
  OPERATING_PRINCIPLES,
  redistributeBlockHeight,
  removeSketchPart,
  resolveOperatingPrinciple,
  round1,
  setBlockWidthCm,
  sketchBlockHeightsCm,
  sketchHeightMismatchCm,
  sketchTotalHeightCm,
  STATIC_MODEL_WARNING_VI,
  TEMPLATE_DEFAULT_DIMENSIONS,
  validateBeforeSave,
  validateDesignerInput,
} from '../src/nghiep-vu/tien-ich-thiet-ke-dung-cu-ai';
import {
  resolveAiMeterCircuitValue,
  resolveAiRheostatSliderRatio,
} from '../src/nghiep-vu/dong-co-giai-mach-dien';
import type {
  AiEquipmentInputSpec,
  AiGeneratedPartSpec,
} from '../src/dich-vu/tao-dung-cu-ai';
import {
  buildHtmlModuleFromBlueprint,
  circuitTerminalsForDcArchetype,
  resolveDcCircuitArchetypeForPrinciple,
  resolveGlasswareSketchDrivers,
  synthesizeSmartBlueprint,
} from '../src/dich-vu/tao-dung-cu-ai';

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
const readSource = (rel: string): string =>
  readFileSync(join(repoRoot, rel), 'utf8');
const stripComments = (source: string): string =>
  source
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|\s)\/\/.*$/gm, '$1');

let checks = 0;
let failures = 0;
function check(name: string, cond: boolean): void {
  checks += 1;
  if (!cond) {
    failures += 1;
    console.log(`  ✗ ${name}`);
  } else {
    console.log(`  ✓ ${name}`);
  }
}

function makePart(
  partName: string,
  scaleH: number,
  scaleW: number,
  posY = 0.5,
): AiGeneratedPartSpec {
  return {
    partName,
    shape: 'cylinder',
    colorHex: '#38BDF8',
    metalness: 0.2,
    roughness: 0.5,
    opacity: 0.9,
    relativeScale: [scaleW, scaleH, scaleW],
    relativePos: [0, posY, 0],
  };
}

/* ---------------- A. Làm tròn số đo (FIX 1) ---------------- */
function testRounding(): void {
  console.log('\nA. Làm tròn số đo (FIX 1)');
  check('1.2000000476837158 → 1.2', round1(1.2000000476837158) === 1.2);
  check('7.199999809265137 → 7.2', round1(7.199999809265137) === 7.2);
  check('11.699999809265137 → 11.7', round1(11.699999809265137) === 11.7);
  check('3.0999999046325684 → 3.1', round1(3.0999999046325684) === 3.1);
  check('15 → 15 (không đổi)', round1(15) === 15);
  check('formatCm1(15) = "15.0"', formatCm1(15) === '15.0');
  check('formatCm1(1.2000000476837158) = "1.2"', formatCm1(1.2000000476837158) === '1.2');
}

/* ---------------- B. Phác thảo 2D (FIX 1 + sửa trực tiếp) ---------------- */
function testSketchNormalization(): void {
  console.log('\nB. Phác thảo 2D — chuẩn hóa + sửa trực tiếp');
  // Ví dụ lỗi Tran gặp: 4 khối, tổng chiều cao 21.3 cm trong khi nhập 15 cm.
  const broken = [
    makePart('Thân chính', 0.5, 0.75),
    makePart('Cổ', 0.4, 0.6),
    makePart('Miệng', 0.3, 0.8),
    makePart('Chân đế', 0.22, 0.9),
  ];
  const normalized = normalizeSketchParts(broken, true);
  const scaleSum = normalized.reduce((acc, p) => acc + p.relativeScale[1], 0);
  check('tổng tỉ lệ chiều cao sau chuẩn hóa = 1.000', Math.abs(scaleSum - 1) < 0.001);
  const heights = sketchBlockHeightsCm(normalized, 15);
  check(
    'tổng chiều cao các khối = 15.0 cm khi nhập 15 cm',
    sketchTotalHeightCm(normalized, 15) === 15,
  );
  check(
    'mọi khối đều làm tròn tối đa 1 dp',
    heights.every((h) => Number(h.toFixed(1)) === h),
  );
  check('không còn chênh lệch tổng chiều cao', sketchHeightMismatchCm(normalized, 15) === 0);
  const mainIdx = normalized.reduce(
    (best, p, idx) => (p.relativeScale[1] > normalized[best].relativeScale[1] ? idx : best),
    0,
  );
  check(
    'Ø khối chính = Ø đã nhập (relativeScale[0] = 1 → 4.0 cm khi nhập Ø 4 cm)',
    normalized[mainIdx].relativeScale[0] === 1 &&
      round1(normalized[mainIdx].relativeScale[0] * 4) === 4,
  );
  check(
    'khối rỗng vẫn chuẩn hóa được (không vỡ)',
    normalizeSketchParts([], true).length === 0,
  );

  // Sửa trực tiếp bằng ô nhập: đổi khối 0 từ 6 cm → 9 cm, tổng vẫn 15 cm.
  const four = normalizeSketchParts(
    [makePart('A', 0.4, 1), makePart('B', 0.3, 0.8), makePart('C', 0.2, 0.7), makePart('D', 0.1, 0.6)],
    true,
  );
  const afterInput = redistributeBlockHeight(four, 0, 9, 15);
  const inputHeights = sketchBlockHeightsCm(afterInput, 15);
  check(
    'sửa chiều cao bằng ô nhập: khối 0 = 9.0 cm',
    inputHeights[0] === 9,
  );
  check(
    'sửa chiều cao bằng ô nhập: tổng vẫn = 15.0 cm (khối khác tự co lại)',
    sketchTotalHeightCm(afterInput, 15) === 15,
  );
  check(
    'sửa chiều cao quá lớn bị chặn để khối còn lại ≥ 0.4 cm',
    sketchBlockHeightsCm(redistributeBlockHeight(four, 0, 99, 15), 15)[0] <= 13.9,
  );

  // Kéo đổi kích thước: đổi rộng khối 1 → 3.0 cm trên tổng rộng 4 cm.
  const afterDrag = setBlockWidthCm(four, 1, 3, 4);
  check(
    'kéo đổi rộng: số liệu cập nhật theo (3.0 / 4.0)',
    round1(afterDrag[1].relativeScale[0] * 4) === 3,
  );

  // Thêm / xóa khối: tổng chia lại đúng.
  const added = addSketchPart(four, makePart('Mới', 0.14, 0.32), true);
  check('thêm khối: vẫn 5 khối', added.length === 5);
  check(
    'thêm khối: tổng chiều cao chia lại = 15.0 cm',
    sketchTotalHeightCm(added, 15) === 15,
  );
  const removed = removeSketchPart(added, 2, true);
  check('xóa khối: còn 4 khối', removed.length === 4);
  check(
    'xóa khối: tổng chiều cao chia lại = 15.0 cm',
    sketchTotalHeightCm(removed, 15) === 15,
  );
}

/* ---------------- C. Mẫu + kiểm tra dữ liệu (FIX 2) ---------------- */
function testTemplatesAndValidation(): void {
  console.log('\nC. Mẫu tự điền + kiểm tra dữ liệu (FIX 2)');
  const glassware = getTemplateDefaults('graduated-glassware');
  check('mẫu Ống đong tự điền cao 15 cm', glassware?.heightCm === 15);
  check('mẫu Ống đong tự điền Ø 4 cm', glassware?.widthCm === 4);
  check('mẫu Ống đong tự điền khối lượng 50 g', glassware?.massG === 50);
  check('mẫu Ống đong tự điền dung tích 100 ml', glassware?.capacityMl === 100);
  check('mẫu Ống nghiệm tự điền cao 15 cm, Ø 1.6 cm', getTemplateDefaults('test-tube')?.heightCm === 15 && getTemplateDefaults('test-tube')?.widthCm === 1.6);
  check('mẫu Bình nón tự điền dung tích 250 ml', getTemplateDefaults('conical-flask')?.capacityMl === 250);
  check('mẫu Đèn cồn tự điền cao 9 cm, Ø 7 cm', getTemplateDefaults('alcohol-burner')?.heightCm === 9 && getTemplateDefaults('alcohol-burner')?.widthCm === 7);
  check('không có mẫu mặc định nào = 0.0', Object.values(
    TEMPLATE_DEFAULT_DIMENSIONS,
  ).every((d) => d && d.heightCm > 0 && d.widthCm > 0 && d.massG > 0));

  check('ống đong là hình trụ', isCylindricalTemplateId('graduated-glassware'));
  check('ống nghiệm là hình trụ', isCylindricalTemplateId('test-tube'));
  check('bình nón là hình trụ', isCylindricalTemplateId('conical-flask'));
  check('ampe kế không phải hình trụ', !isCylindricalTemplateId('analog-ammeter-voltmeter'));
  check('mẫu tự do không phải hình trụ', !isCylindricalTemplateId('custom-apparatus'));

  const base = {
    nameVi: 'Ống đong 100 ml',
    category: 'volume-measurement',
    heightCm: 15,
    widthCm: 4,
    depthCm: 4,
    isCylinder: true,
  };
  check('dữ liệu đủ → không lỗi', validateDesignerInput(base).length === 0);
  check(
    'tên trống → chặn chạy AI',
    validateDesignerInput({ ...base, nameVi: '   ' }).some((e) => e.includes('tên dụng cụ')),
  );
  check(
    'chưa chọn nhóm → chặn chạy AI',
    validateDesignerInput({ ...base, category: '' }).some((e) => e.includes('nhóm dụng cụ')),
  );
  check(
    'chiều cao = 0 → chặn chạy AI',
    validateDesignerInput({ ...base, heightCm: 0 }).length > 0,
  );
  check(
    'Ø = 0 → lỗi ghi rõ "Đường kính Ø"',
    validateDesignerInput({ ...base, widthCm: 0 }).some((e) => e.includes('Đường kính Ø')),
  );

  const inventory = ['Ống đong 100 ml', 'Cốc thủy tinh 250 ml', 'Ampe kế'];
  check(
    'tên trùng hệt → cảnh báo trùng',
    findDuplicateEquipmentName('Ống đong 100 ml', inventory)?.kind === 'exact',
  );
  check(
    'tên gần trùng (bỏ dấu) → cảnh báo',
    findDuplicateEquipmentName('Ong dong 100 ml', inventory)?.kind === 'near',
  );
  check(
    'tên khác hẳn → không cảnh báo',
    findDuplicateEquipmentName('Nhiệt kế thủy tinh', inventory) === null,
  );

  // Nhãn + hình học hình trụ đã nối vào giao diện.
  const designer = readSource('src/giao-dien/hoc-sinh/khung-nhin-bo-thiet-ke-dung-cu-ai-hoc-sinh.tsx');
  check(
    'nhãn "Đường kính Ø (cm)" có trong form',
    designer.includes('Đường kính Ø (cm)'),
  );
  check(
    'chọn mẫu tự điền kích thước chuẩn (dùng getTemplateDefaults)',
    designer.includes('getTemplateDefaults'),
  );
  check(
    'nút chạy AI bị chặn khi dữ liệu chưa đủ (dùng validateDesignerInput)',
    designer.includes('validateDesignerInput'),
  );
  check(
    'cảnh báo trùng tên đã nối vào giao diện',
    designer.includes('findDuplicateEquipmentName'),
  );
}

/* ---------------- D. Một nguồn đếm + Fallback SVG (FIX 3) ---------------- */
function testSingleCountAndFallbackSvg(): void {
  console.log('\nD. Một nguồn đếm + Fallback SVG (FIX 3)');
  const app = readSource('src/App.tsx');
  const sidebar = readSource('src/giao-dien/hoc-sinh/thanh-ben-thiet-bi-hoc-sinh.tsx');
  const designer = readSource('src/giao-dien/hoc-sinh/khung-nhin-bo-thiet-ke-dung-cu-ai-hoc-sinh.tsx');

  check(
    'thẻ trang chủ đếm từ allAssets.length',
    app.includes('equipmentCount={allAssets.length}'),
  );
  check(
    'thanh bên trái đếm từ assets.length (cùng nguồn allAssets)',
    sidebar.includes('assets.length') && sidebar.includes('libraryCount'),
  );
  check(
    'tiêu đề "Kho dụng cụ" đếm từ assets.length',
    designer.includes('Kho dụng cụ ({assets.length})'),
  );
  check(
    'App truyền assets={allAssets} cho thanh bên + studio AI',
    (app.match(/assets=\{allAssets\}/g) ?? []).length >= 2,
  );
  // ĐÃ SỬA XONG (parent): không còn chỗ nào dùng filteredAssets.length
  // cho LabViewport3D — mọi bộ đếm đều về allAssets.length.
  const staleCount = (app.match(/equipmentCount=\{filteredAssets\.length\}/g) ?? []).length;
  check(
    'không còn equipmentCount={filteredAssets.length} trong App.tsx (đã đồng bộ về allAssets.length)',
    staleCount === 0,
  );

  // Fallback SVG: ống đong không được hiện ảnh đồng hồ đo nữa.
  const svg = buildShapeIllustrationSvg('graduated-glassware', '#38BDF8', '#0EA5E9');
  check('ảnh minh họa ống đong có nhãn "Ống đong"', svg.includes('Ống đong'));
  check(
    'ảnh minh họa ống đong không chứa cung mặt đồng hồ (A 20 20)',
    !svg.includes('A 20 20'),
  );
  check(
    'ảnh minh họa ống đong vẽ thân trụ + vạch chia độ',
    svg.includes('<rect') && svg.includes('line'),
  );
  const meterSvg = buildShapeIllustrationSvg('analog-ammeter-voltmeter', '#38BDF8', '#0EA5E9');
  check('ảnh minh họa đồng hồ vẫn là đồng hồ (không đổi nhầm)', meterSvg.includes('Đồng hồ đo'));
  const service = readSource('src/dich-vu/tao-dung-cu-ai.ts');
  check(
    'service dùng ảnh minh họa theo họ hình dáng cho template real-photo',
    service.includes('buildShapeIllustrationSvg'),
  );
  check(
    'service không còn gán icon đồng hồ cho template real-photo',
    !service.includes('<template id="ol3d-module-real-photo">\\n        ${iconSvg}'),
  );

  // Nút .HTML đã nới rộng (không còn px-1 hẹp gây cắt chữ).
  const panel = readSource('src/giao-dien/chung/bang-xem-truoc-thiet-bi.tsx');
  const htmlButtonBlock = panel.slice(
    panel.indexOf('onOpenHtmlUpdaterForAsset(asset)'),
    panel.indexOf('onOpenHtmlUpdaterForAsset(asset)') + 400,
  );
  check('nút .HTML đã nới padding (px-2.5)', htmlButtonBlock.includes('px-2.5'));
}

/* ---------------- E. Ngôn ngữ + hỏi đáp (FIX 4) ---------------- */
function testCleanLanguageAndQa(): void {
  console.log('\nE. Ngôn ngữ học sinh + hỏi đáp (FIX 4)');
  const designer = stripComments(
    readSource('src/giao-dien/hoc-sinh/khung-nhin-bo-thiet-ke-dung-cu-ai-hoc-sinh.tsx'),
  );
  const sidebar = stripComments(
    readSource('src/giao-dien/hoc-sinh/thanh-ben-thiet-bi-hoc-sinh.tsx'),
  );
  check(
    'không còn "openlab_global_equipment" trong giao diện studio AI',
    !designer.includes('openlab_global_equipment'),
  );
  check(
    'không còn "OPENLAB_GLOBAL_EQUIPMENT" trong giao diện studio AI',
    !designer.includes('OPENLAB_GLOBAL_EQUIPMENT'),
  );
  check(
    'không còn "Three.js" trong giao diện studio AI',
    !designer.includes('Three.js'),
  );
  check(
    'không còn "openlab_global_equipment" trong thanh bên',
    !sidebar.includes('openlab_global_equipment'),
  );
  check(
    'nút đặt lại mức chất lỏng đã đổi tên đúng',
    readSource('src/giao-dien/hoc-sinh/khung-nhin-bo-thiet-ke-dung-cu-ai-hoc-sinh.tsx').includes(
      'Đặt lại mức chất lỏng về 0 ml',
    ),
  );

  const panel = readSource('src/giao-dien/chung/bang-xem-truoc-thiet-bi.tsx');
  check(
    'bảng chi tiết dùng "Khối lượng" (không còn "Khối lượng chuẩn")',
    panel.includes('Khối lượng') && !panel.includes('Khối lượng chuẩn'),
  );

  // Gợi ý hỏi đáp theo loại dụng cụ.
  const glasswareHints = getQaSuggestions('graduated-glassware', 'Ống đong 100 ml');
  check(
    'gợi ý cho ống đong nhắc tới ml / vạch chia độ',
    glasswareHints.some((h) => h.includes('ml')),
  );
  check(
    'gợi ý cho ống đong không còn là 4 câu nam châm/đồng hồ cũ',
    !glasswareHints.some((h) => h.includes('nam châm')),
  );
  const meterHints = getQaSuggestions('analog-ammeter-voltmeter', 'Ampe kế');
  check(
    'gợi ý cho ampe kế nhắc tới kim chỉ / chốt cắm',
    meterHints.some((h) => h.includes('kim chỉ')),
  );
  const designerRaw = readSource('src/giao-dien/hoc-sinh/khung-nhin-bo-thiet-ke-dung-cu-ai-hoc-sinh.tsx');
  check(
    'giao diện dùng gợi ý theo loại dụng cụ (getQaSuggestions)',
    designerRaw.includes('getQaSuggestions'),
  );
  check(
    'giao diện hiện dòng "Đã bỏ qua bước hỏi đáp" khi bỏ qua',
    designerRaw.includes('QA_SKIPPED_STATUS_VI'),
  );
}

/* ---------------- F. Nguyên lý hoạt động (FIX 5) ---------------- */
function testOperatingPrinciples(): void {
  console.log('\nF. Nguyên lý hoạt động (FIX 5)');
  check('có đủ 5 mẫu nguyên lý', OPERATING_PRINCIPLES.length === 5);
  check(
    'ống đong gắn được: chứa + bình phản ứng + tĩnh',
    JSON.stringify(getCompatiblePrinciples('graduated-glassware')) ===
      JSON.stringify(['container', 'reaction-vessel', 'static-model']),
  );
  check(
    'ampe kế gắn được: đồng hồ đo + nối mạch + tĩnh',
    getCompatiblePrinciples('analog-ammeter-voltmeter').includes('meter') &&
      getCompatiblePrinciples('analog-ammeter-voltmeter').includes('circuit-connectable'),
  );
  check(
    'ống đong KHÔNG gắn được đồng hồ đo',
    !getCompatiblePrinciples('graduated-glassware').includes('meter'),
  );
  check(
    'mẫu tự do chỉ còn mô hình tĩnh',
    JSON.stringify(getCompatiblePrinciples('custom-apparatus')) ===
      JSON.stringify(['static-model']),
  );
  check(
    'chọn "Dụng cụ chứa" cho ống đong → giữ nguyên',
    resolveOperatingPrinciple('graduated-glassware', 'container') === 'container',
  );
  check(
    'chọn "Dụng cụ chứa" cho ampe kế → rơi về mô hình tĩnh',
    resolveOperatingPrinciple('analog-ammeter-voltmeter', 'container') === 'static-model',
  );
  check(
    'chọn "mô hình tĩnh" luôn hợp lệ',
    resolveOperatingPrinciple('graduated-glassware', 'static-model') === 'static-model',
  );
  check(
    'chưa chọn nguyên lý → không lưu được',
    validateBeforeSave(null).length > 0,
  );
  check(
    'đã chọn nguyên lý → lưu được',
    validateBeforeSave('container').length === 0,
  );

  const baseControls = {
    stateKey: 'multimeterValue',
    label: 'Thông số điện áp',
    unit: 'V',
    min: 0,
    max: 12,
    step: 0.5,
    defaultValue: 6,
    canHoldLiquid: false,
    canConnectCircuit: false,
    isStaticModel: false,
  };
  const containerControls = applyPrincipleToModuleControls(
    baseControls,
    'container',
    'graduated-glassware',
    100,
  );
  check(
    '"Dụng cụ chứa" → điều khiển mức chất lỏng (liquidLevelMl)',
    containerControls.stateKey === 'liquidLevelMl',
  );
  check(
    '"Dụng cụ chứa" → rót/đựng được thật (canHoldLiquid = true, max 100 ml)',
    containerControls.canHoldLiquid === true && containerControls.max === 100,
  );
  const staticControls = applyPrincipleToModuleControls(
    baseControls,
    'static-model',
    'custom-apparatus',
    null,
  );
  check(
    '"mô hình tĩnh" → tắt hành vi (isStaticModel, không đựng chất lỏng)',
    staticControls.isStaticModel === true && staticControls.canHoldLiquid === false,
  );
  const unchosenControls = applyPrincipleToModuleControls(
    { ...baseControls, canHoldLiquid: true },
    null,
    'graduated-glassware',
    100,
  );
  check(
    'chưa chọn nguyên lý → giữ nguyên hành vi cũ (không ép về tĩnh)',
    unchosenControls.canHoldLiquid === true &&
      unchosenControls.isStaticModel !== true &&
      unchosenControls.stateKey === 'multimeterValue',
  );
  const circuitControls = applyPrincipleToModuleControls(
    baseControls,
    'circuit-connectable',
    'analog-ammeter-voltmeter',
    null,
  );
  check(
    '"Nối mạch được" → có đầu nối (canConnectCircuit, terminalCount = 3)',
    circuitControls.canConnectCircuit === true && circuitControls.terminalCount === 3,
  );
  check(
    'cờ hành vi "Dụng cụ chứa" đúng',
    JSON.stringify(getPrincipleBehaviorFlags('container')) ===
      JSON.stringify({ canHoldLiquid: true, canConnectCircuit: false, isStaticModel: false, terminalCount: 0 }),
  );
  check(
    'nhãn cảnh báo mô hình tĩnh đúng câu Tran chốt',
    STATIC_MODEL_WARNING_VI === 'Chỉ để xem hình dáng — chưa dùng được như thật',
  );
  check(
    'nhãn "Dụng cụ chứa" tra được tiếng Việt',
    getOperatingPrincipleLabelVi('container') === 'Dụng cụ chứa',
  );

  // Nguyên lý đã nối vào giao diện: chọn trước khi lưu, lưu cùng dụng cụ,
  // hiện ở thư viện + bảng chi tiết.
  const designer = readSource('src/giao-dien/hoc-sinh/khung-nhin-bo-thiet-ke-dung-cu-ai-hoc-sinh.tsx');
  check(
    'studio AI có bước chọn nguyên lý (selectedOperatingPrinciple)',
    designer.includes('selectedOperatingPrinciple'),
  );
  check(
    'nút lưu bị chặn khi chưa chọn nguyên lý (validateBeforeSave)',
    designer.includes('validateBeforeSave'),
  );
  check(
    'nguyên lý được đưa vào blueprint trước khi lưu',
    designer.includes('operatingPrinciple'),
  );
  const sidebar = readSource('src/giao-dien/hoc-sinh/thanh-ben-thiet-bi-hoc-sinh.tsx');
  check(
    'thư viện hiện nhãn cảnh báo mô hình tĩnh',
    sidebar.includes('STATIC_MODEL_WARNING_VI'),
  );
  const panel = readSource('src/giao-dien/chung/bang-xem-truoc-thiet-bi.tsx');
  check(
    'bảng chi tiết hiện nhãn cảnh báo mô hình tĩnh',
    panel.includes('STATIC_MODEL_WARNING_VI'),
  );
  check(
    'bảng chi tiết hiện nguyên lý đã chọn',
    panel.includes('operatingPrinciple'),
  );
  const registry = readSource('src/phong-lab-3d/so-dang-ky-mo-dun-dung-cu.ts');
  check(
    'registry giữ nguyên lý trong asset đã parse',
    registry.includes('operatingPrinciple'),
  );
  const service = readSource('src/dich-vu/tao-dung-cu-ai.ts');
  check(
    'service đưa nguyên lý vào manifest module .HTML',
    service.includes('operatingPrinciple'),
  );
}

/**
 * G. Dựng tại máy khi AI hết hạn mức (lỗi Preview 05/12/2026): trang
 *    thiết kế hiện "Error: Quota exceeded" nhưng không có nút chọn nguyên
 *    lý vì bước đó chỉ hiện khi đã có blueprint (chỉ AI build mới tạo).
 *    Phải dựng được phác thảo + gói module NGAY TẠI MÁY từ thông tin đã
 *    nhập (không cần AI) để tới được bước duyệt phác thảo → chọn nguyên
 *    lý → lưu. Yêu cầu chọn nguyên lý trước khi lưu vẫn giữ nguyên.
 */
function testLocalBuildWithoutAi(): void {
  console.log('G. Dựng tại máy không cần AI (lỗi Preview 05/12)');
  const spec: AiEquipmentInputSpec = {
    templateId: 'graduated-glassware',
    nameVi: 'Ống đong chia độ',
    category: 'volume-measurement',
    subject: 'chemistry',
    heightCm: 16,
    widthCm: 12,
    depthCm: 10,
    massG: 200,
    focalLengthCm: null,
    capacityMl: 100,
    rangeMax: 100,
    leastCount: 0.1,
    unitLabel: 'ml',
    material: 'Thủy tinh Borosilicate',
    description: 'Ống đong chia độ 100 ml',
    appearancePrompt: 'Ống đong chia độ 100 ml',
    operationPrompt: 'Đo thể tích chất lỏng',
    clarificationMemory: [],
  };
  const blueprint = synthesizeSmartBlueprint(spec);
  check(
    'G1a Bộ tổng hợp tại máy dựng được blueprint (không cần gọi AI)',
    blueprint.nameVi === 'Ống đong chia độ' &&
      blueprint.assetId.startsWith('OL3D-AI-') &&
      blueprint.slug.length > 0,
  );
  check(
    'G1b Blueprint có khối phác thảo 2D để duyệt (customParts không rỗng)',
    Array.isArray(blueprint.customParts) &&
      blueprint.customParts.length > 0,
  );
  const html = buildHtmlModuleFromBlueprint(spec, blueprint);
  check(
    'G2a Bộ dựng module tại máy cho ra file HTML chứa assetId',
    html.length > 1000 && html.includes(blueprint.assetId),
  );
  const manifestMatch =
    html.match(
      /<script[^>]*id="ol3d-module-manifest"[^>]*>([\s\S]*?)<\/script>/,
    ) ?? html.match(/<script type="application\/json"[^>]*>([\s\S]*?)<\/script>/);
  let manifestAssetId = '';
  if (manifestMatch) {
    try {
      const parsed = JSON.parse(
        manifestMatch[1].trim().replace(/,\s*([\]}])/g, '$1'),
      ) as { asset?: { assetId?: string }; assetId?: string };
      manifestAssetId = parsed.asset?.assetId ?? parsed.assetId ?? '';
    } catch {
      manifestAssetId = '';
    }
  }
  check(
    'G2b Manifest trong HTML tự dựng parse được và đúng assetId (đủ để lưu vào kho)',
    manifestAssetId === blueprint.assetId,
  );

  const designer = readSource(
    'src/giao-dien/hoc-sinh/khung-nhin-bo-thiet-ke-dung-cu-ai-hoc-sinh.tsx',
  );
  check(
    'G3a Có nút dựng phác thảo tại máy (không cần AI) trên giao diện',
    designer.includes('Dựng phác thảo 2D ngay (không cần AI)') &&
      designer.includes('handleBuildLocallyFromForm'),
  );
  check(
    'G3b Nút tại máy dùng đúng bộ tổng hợp + bộ dựng module tại máy',
    designer.includes('synthesizeSmartBlueprint(localSpec)') &&
      designer.includes('buildHtmlModuleFromBlueprint('),
  );
  check(
    'G3c Dựng tại máy vẫn bắt duyệt phác thảo 2D trước (không bỏ bước)',
    designer.includes('setIs2DSketchApproved(false)') &&
      designer.includes("setPreviewMode('sketch-2d')"),
  );
  check(
    'G3d Dựng tại máy đặt lại nguyên lý đã chọn về null (vẫn phải chọn mới lưu được)',
    designer.includes('setSelectedOperatingPrinciple(null)'),
  );
  check(
    'G3e Khi AI hết hạn mức, banner nói rõ đã dựng tại máy (không để lỗi Quota chặn)',
    designer.includes("result.source === 'smart-synthesizer'") &&
      designer.includes('AI tạm hết hạn mức'),
  );
  check(
    'G3f Yêu cầu chọn nguyên lý trước khi lưu vẫn còn (không gỡ bỏ)',
    designer.includes('validateBeforeSave(selectedOperatingPrinciple)'),
  );
}

/* ---------------- H. Nối mạch thật (D1: cọc cắm + bộ giải mạch) ---------------- */
function testRealCircuitConnection(): void {
  console.log('\nH. Nối mạch thật — cọc cắm + bộ giải mạch (D1)');
  check(
    'ampe kế + "Nối mạch được" → archetype mạch dc-ammeter',
    resolveDcCircuitArchetypeForPrinciple(
      'analog-ammeter-voltmeter',
      'circuit-connectable',
      'Cường độ dòng điện I',
      'A',
    ) === 'dc-ammeter',
  );
  check(
    'vôn kế + "Nối mạch được" → archetype mạch dc-voltmeter',
    resolveDcCircuitArchetypeForPrinciple(
      'analog-ammeter-voltmeter',
      'circuit-connectable',
      'Hiệu điện thế U',
      'V',
    ) === 'dc-voltmeter',
  );
  check(
    'ampe kế + "Đồng hồ đo" → archetype mạch dc-ammeter (đồng hồ phải nối dây mới đo được)',
    resolveDcCircuitArchetypeForPrinciple(
      'analog-ammeter-voltmeter',
      'meter',
      'Cường độ dòng điện I',
      'A',
    ) === 'dc-ammeter',
  );
  check(
    'vạn năng số (V) + "Nối mạch được" → dc-voltmeter',
    resolveDcCircuitArchetypeForPrinciple(
      'digital-multimeter',
      'circuit-connectable',
      'Giá trị đo hiển thị',
      'V',
    ) === 'dc-voltmeter',
  );
  check(
    'vạn năng số (A) + "Nối mạch được" → dc-ammeter',
    resolveDcCircuitArchetypeForPrinciple(
      'digital-multimeter',
      'circuit-connectable',
      'Giá trị đo hiển thị',
      'A',
    ) === 'dc-ammeter',
  );
  check(
    'biến trở + "Nối mạch được" → dc-rheostat-20',
    resolveDcCircuitArchetypeForPrinciple(
      'rheostat',
      'circuit-connectable',
      'Giá trị điện trở biến trở R',
      'Ω',
    ) === 'dc-rheostat-20',
  );
  check(
    'chưa chọn nguyên lý → không đổi archetype (null)',
    resolveDcCircuitArchetypeForPrinciple(
      'analog-ammeter-voltmeter',
      null,
      'Cường độ dòng điện I',
      'A',
    ) === null,
  );
  check(
    '"mô hình tĩnh" → không đổi archetype (null)',
    resolveDcCircuitArchetypeForPrinciple(
      'analog-ammeter-voltmeter',
      'static-model',
      'Cường độ dòng điện I',
      'A',
    ) === null,
  );
  check(
    'nhiệt kế + "Đồng hồ đo" → không nối mạch (null)',
    resolveDcCircuitArchetypeForPrinciple(
      'thermometer',
      'meter',
      'Nhiệt độ đo t',
      '°C',
    ) === null,
  );
  check(
    'cọc ampe kế 3 cọc đúng thứ tự AM_NEG/AM_06A/AM_3A',
    JSON.stringify(circuitTerminalsForDcArchetype('dc-ammeter', 3)) ===
      JSON.stringify(['AM_NEG', 'AM_06A', 'AM_3A']),
  );
  check(
    'cọc ampe kế 2 cọc chỉ giữ AM_NEG/AM_3A',
    JSON.stringify(circuitTerminalsForDcArchetype('dc-ammeter', 2)) ===
      JSON.stringify(['AM_NEG', 'AM_3A']),
  );
  check(
    'cọc vôn kế 3 cọc đúng thứ tự VM_NEG/VM_6V/VM_12V',
    JSON.stringify(circuitTerminalsForDcArchetype('dc-voltmeter', 3)) ===
      JSON.stringify(['VM_NEG', 'VM_6V', 'VM_12V']),
  );
  check(
    'cọc biến trở đúng RHEO_IN/RHEO_COIL_END/RHEO_WIPER',
    JSON.stringify(circuitTerminalsForDcArchetype('dc-rheostat-20', 3)) ===
      JSON.stringify(['RHEO_IN', 'RHEO_COIL_END', 'RHEO_WIPER']),
  );

  // "Đồng hồ đo" trên họ điện cũng bật nối mạch (không chỉ quay kim theo thanh trượt).
  const meterControls = applyPrincipleToModuleControls(
    {
      stateKey: 'multimeterValue',
      label: 'Cường độ dòng điện I',
      unit: 'A',
      min: 0,
      max: 3,
      step: 0.05,
      defaultValue: 1.2,
      canHoldLiquid: false,
      canConnectCircuit: false,
      isStaticModel: false,
    },
    'meter',
    'analog-ammeter-voltmeter',
    null,
  );
  check(
    '"Đồng hồ đo" trên ampe kế → có nối mạch (canConnectCircuit, 3 cọc)',
    Boolean(meterControls.canConnectCircuit) && meterControls.terminalCount === 3,
  );
  const thermometerControls = applyPrincipleToModuleControls(
    {
      stateKey: 'temperatureC',
      label: 'Nhiệt độ đo t',
      unit: '°C',
      min: 0,
      max: 100,
      step: 0.5,
      defaultValue: 28.5,
      canHoldLiquid: false,
      canConnectCircuit: false,
      isStaticModel: false,
    },
    'meter',
    'thermometer',
    null,
  );
  check(
    '"Đồng hồ đo" trên nhiệt kế → không nối mạch (giữ điều khiển nhiệt độ)',
    !thermometerControls.canConnectCircuit &&
      thermometerControls.stateKey === 'temperatureC',
  );

  // Đèn cồn không còn "Dụng cụ chứa": ép thành chứa sẽ đổi stateKey
  // thành liquidLevelMl trong khi mô hình 3D vẫn đọc temperatureC.
  check(
    'đèn cồn chỉ còn "mô hình tĩnh" (không còn "Dụng cụ chứa")',
    JSON.stringify(getCompatiblePrinciples('alcohol-burner')) ===
      JSON.stringify(['static-model']),
  );
  check(
    'chọn "Dụng cụ chứa" cho đèn cồn → rơi về mô hình tĩnh',
    resolveOperatingPrinciple('alcohol-burner', 'container') === 'static-model',
  );
  const burnerControls = applyPrincipleToModuleControls(
    {
      stateKey: 'temperatureC',
      label: 'Nhiệt độ ngọn lửa đèn cồn',
      unit: '°C',
      min: 0,
      max: 780,
      step: 10,
      defaultValue: 650,
      canHoldLiquid: false,
      canConnectCircuit: false,
      isStaticModel: false,
    },
    'container',
    'alcohol-burner',
    150,
  );
  check(
    'đèn cồn ép "Dụng cụ chứa" → giữ nguyên điều khiển nhiệt độ (không đổi thành liquidLevelMl)',
    burnerControls.stateKey === 'temperatureC' &&
      Boolean(burnerControls.isStaticModel) &&
      !burnerControls.canHoldLiquid,
  );

  // Gói module HTML của ampe kế nối mạch: archetype + cọc + CFG đúng.
  const ammeterSpec: AiEquipmentInputSpec = {
    templateId: 'analog-ammeter-voltmeter',
    nameVi: 'Ampe kế AI',
    category: 'measuring-instrument',
    subject: 'physics',
    heightCm: 15,
    widthCm: 12,
    depthCm: 5,
    massG: 300,
    focalLengthCm: null,
    capacityMl: null,
    rangeMax: 3,
    leastCount: 0.05,
    unitLabel: 'A',
    material: 'Nhựa kỹ thuật ABS',
    description: 'Ampe kế đo cường độ dòng điện',
    appearancePrompt: 'Ampe kế vỏ hộp chữ nhật, mặt chia độ kim chỉ',
    operationPrompt: 'Đo cường độ dòng điện trong mạch',
    clarificationMemory: [],
  };
  const ammeterBlueprint = synthesizeSmartBlueprint(ammeterSpec);
  ammeterBlueprint.operatingPrinciple = 'circuit-connectable';
  const ammeterHtml = buildHtmlModuleFromBlueprint(
    ammeterSpec,
    ammeterBlueprint,
  );
  const ammeterManifest = JSON.parse(
    (ammeterHtml.match(
      /<script[^>]*id="ol3d-module-manifest"[^>]*>([\s\S]*?)<\/script>/,
    )?.[1] ?? '{}') as string,
  ) as {
    asset: { geometry: { proceduralArchetype: string } };
    moduleControls: { canConnectCircuit: boolean; stateKey: string };
  };
  check(
    'gói ampe kế nối mạch → archetype dc-ammeter trong manifest',
    ammeterManifest.asset.geometry.proceduralArchetype === 'dc-ammeter',
  );
  check(
    'gói ampe kế nối mạch → moduleControls.canConnectCircuit = true',
    ammeterManifest.moduleControls.canConnectCircuit === true,
  );
  check(
    'CFG trong script 3D mang danh sách cọc AM_NEG/AM_06A/AM_3A',
    ammeterHtml.includes('"AM_NEG"') &&
      ammeterHtml.includes('"AM_06A"') &&
      ammeterHtml.includes('"AM_3A"'),
  );
  check(
    'CFG trong script 3D bật canConnectCircuit',
    ammeterHtml.includes('"canConnectCircuit":true'),
  );
  check(
    'script 3D có hàm gắn cọc theo quy ước mạch (terminal_<id>)',
    ammeterHtml.includes('tagCircuitTerminal') &&
      ammeterHtml.includes("'terminal_' + terminalId"),
  );
  check(
    'script 3D gắn cọc ampe kế (đen −, đỏ +, đỏ +) qua tagCircuitTerminal',
    ammeterHtml.includes('tagCircuitTerminal(blackPost') &&
      ammeterHtml.includes('tagCircuitTerminal(redPost1') &&
      ammeterHtml.includes('tagCircuitTerminal(redPost2'),
  );

  // Vôn kế nối mạch → dc-voltmeter; mô hình tĩnh → giữ galvanometer.
  const voltmeterSpec: AiEquipmentInputSpec = {
    ...ammeterSpec,
    nameVi: 'Vôn kế AI',
    description: 'Vôn kế đo hiệu điện thế',
    appearancePrompt: 'Vôn kế vỏ hộp chữ nhật, mặt chia độ kim chỉ',
    operationPrompt: 'Đo hiệu điện thế hai đầu đoạn mạch',
    rangeMax: 6,
    unitLabel: 'V',
  };
  const voltmeterBlueprint = synthesizeSmartBlueprint(voltmeterSpec);
  voltmeterBlueprint.operatingPrinciple = 'circuit-connectable';
  const voltmeterHtml = buildHtmlModuleFromBlueprint(
    voltmeterSpec,
    voltmeterBlueprint,
  );
  const voltmeterManifest = JSON.parse(
    (voltmeterHtml.match(
      /<script[^>]*id="ol3d-module-manifest"[^>]*>([\s\S]*?)<\/script>/,
    )?.[1] ?? '{}') as string,
  ) as { asset: { geometry: { proceduralArchetype: string } } };
  check(
    'gói vôn kế nối mạch → archetype dc-voltmeter trong manifest',
    voltmeterManifest.asset.geometry.proceduralArchetype === 'dc-voltmeter',
  );
  check(
    'CFG vôn kế mang danh sách cọc VM_NEG/VM_6V/VM_12V',
    voltmeterHtml.includes('"VM_NEG"') && voltmeterHtml.includes('"VM_12V"'),
  );

  const staticBlueprint = synthesizeSmartBlueprint(ammeterSpec);
  staticBlueprint.operatingPrinciple = 'static-model';
  const staticHtml = buildHtmlModuleFromBlueprint(ammeterSpec, staticBlueprint);
  const staticManifest = JSON.parse(
    (staticHtml.match(
      /<script[^>]*id="ol3d-module-manifest"[^>]*>([\s\S]*?)<\/script>/,
    )?.[1] ?? '{}') as string,
  ) as {
    asset: { geometry: { proceduralArchetype: string } };
    moduleControls: { canConnectCircuit: boolean };
  };
  check(
    'ampe kế "mô hình tĩnh" → archetype giữ galvanometer, không nối mạch',
    staticManifest.asset.geometry.proceduralArchetype === 'galvanometer' &&
      staticManifest.moduleControls.canConnectCircuit === false,
  );

  // Biến trở nối mạch → dc-rheostat-20 + cọc RHEO_* trong CFG.
  const rheostatSpec: AiEquipmentInputSpec = {
    ...ammeterSpec,
    templateId: 'rheostat',
    nameVi: 'Biến trở AI',
    description: 'Biến trở con chạy',
    appearancePrompt: 'Biến trở con chạy có cuộn dây',
    operationPrompt: 'Điều chỉnh điện trở trong mạch',
    rangeMax: 20,
    unitLabel: 'Ω',
    heightCm: 8,
    widthCm: 22,
    depthCm: 6,
  };
  const rheostatBlueprint = synthesizeSmartBlueprint(rheostatSpec);
  rheostatBlueprint.operatingPrinciple = 'circuit-connectable';
  const rheostatHtml = buildHtmlModuleFromBlueprint(
    rheostatSpec,
    rheostatBlueprint,
  );
  const rheostatManifest = JSON.parse(
    (rheostatHtml.match(
      /<script[^>]*id="ol3d-module-manifest"[^>]*>([\s\S]*?)<\/script>/,
    )?.[1] ?? '{}') as string,
  ) as { asset: { geometry: { proceduralArchetype: string } } };
  check(
    'gói biến trở nối mạch → archetype dc-rheostat-20 trong manifest',
    rheostatManifest.asset.geometry.proceduralArchetype === 'dc-rheostat-20',
  );
  check(
    'CFG biến trở mang danh sách cọc RHEO_IN/RHEO_WIPER',
    rheostatHtml.includes('"RHEO_IN"') && rheostatHtml.includes('"RHEO_WIPER"'),
  );
  check(
    'script 3D gắn cọc biến trở (p1/p2/p3) qua tagCircuitTerminal',
    rheostatHtml.includes('tagCircuitTerminal(p1') &&
      rheostatHtml.includes('tagCircuitTerminal(p3'),
  );

  // Cầu nối kim đo: chỉ ghi đè khi đã nối dây, kẹp trong [min, max].
  const deviceState = {
    instanceId: 'inst-1',
    archetype: 'dc-ammeter',
    ammeterReadingA: 1.2,
    ammeterRangeMaxA: 3,
    ammeterNeedleAngleRad: 0,
    voltmeterReadingV: 0,
    voltmeterRangeMaxV: 6,
    voltmeterNeedleAngleRad: 0,
    bulbCurrentA: 0,
    bulbVoltageV: 0,
    bulbPowerW: 0,
  };
  check(
    'đồng hồ đã nối dây → kim lấy đúng dòng mạch 1.2 A',
    resolveAiMeterCircuitValue(
      'dc-ammeter',
      'multimeterValue',
      0,
      3,
      deviceState,
      true,
    ) === 1.2,
  );
  check(
    'đồng hồ chưa nối dây → không ghi đè (null, giữ thanh trượt demo)',
    resolveAiMeterCircuitValue(
      'dc-ammeter',
      'multimeterValue',
      0,
      3,
      deviceState,
      false,
    ) === null,
  );
  check(
    'dòng mạch vượt thang đo → kẹp về max 3 A',
    resolveAiMeterCircuitValue(
      'dc-ammeter',
      'multimeterValue',
      0,
      3,
      { ...deviceState, ammeterReadingA: 6 },
      true,
    ) === 3,
  );
  check(
    'vôn kế đã nối dây → kim lấy đúng áp mạch 4.5 V',
    resolveAiMeterCircuitValue(
      'dc-voltmeter',
      'multimeterValue',
      0,
      6,
      { ...deviceState, voltmeterReadingV: 4.5 },
      true,
    ) === 4.5,
  );
  check(
    'stateKey khác multimeterValue → không ghi đè (null)',
    resolveAiMeterCircuitValue(
      'dc-ammeter',
      'liquidLevelMl',
      0,
      3,
      deviceState,
      true,
    ) === null,
  );
  check(
    'archetype không phải đồng hồ DC → không ghi đè (null)',
    resolveAiMeterCircuitValue(
      'galvanometer',
      'multimeterValue',
      0,
      3,
      deviceState,
      true,
    ) === null,
  );
  check(
    'biến trở 8 Ω / 20 Ω → sliderRatio 0.4',
    resolveAiRheostatSliderRatio(8, 20) === 0.4,
  );
  check(
    'biến trở 0 Ω → sliderRatio 0',
    resolveAiRheostatSliderRatio(0, 20) === 0,
  );
  check(
    'biến trở 25 Ω (vượt max) → sliderRatio kẹp về 1',
    resolveAiRheostatSliderRatio(25, 20) === 1,
  );
  check(
    'biến trở chưa có giá trị → sliderRatio mặc định 0.4',
    resolveAiRheostatSliderRatio(undefined, 20) === 0.4,
  );

  // Cầu nối đã gắn vào LabViewport3D (đồng bộ sau khi giải mạch).
  const viewport = readSource('src/phong-lab-3d/khung-nhin-phong-lab-3d.tsx');
  check(
    'viewport đồng bộ kim đồng hồ AI từ kết quả giải mạch',
    viewport.includes('resolveAiMeterCircuitValue('),
  );
  check(
    'viewport đổi Ω của biến trở AI ra sliderRatio trước khi giải mạch',
    viewport.includes('resolveAiRheostatSliderRatio('),
  );
  check(
    'viewport đồng bộ điện trở hiệu dụng lên biến trở AI (rheostatOhm)',
    viewport.includes('rheostatOhm = patch.rheostatEffectiveOhm'),
  );
  check(
    'kéo con chạy 3D của biến trở AI cũng cập nhật multimeterValue',
    viewport.includes("dragCtrl.stateKey === 'multimeterValue'"),
  );
}

/* ---------------- I. Phác thảo 2D → mô hình 3D họ thủy tinh (D3) ---------------- */
function testGlasswareSketchDrivers(): void {
  console.log('\nI. Phác thảo 2D → mô hình 3D họ thủy tinh (D3)');
  const spec: AiEquipmentInputSpec = {
    templateId: 'graduated-glassware',
    nameVi: 'Ống đong 100 ml',
    category: 'volume-measurement',
    subject: 'chemistry',
    heightCm: 15,
    widthCm: 4,
    depthCm: 4,
    massG: 50,
    focalLengthCm: null,
    capacityMl: 100,
    rangeMax: 100,
    leastCount: 0.1,
    unitLabel: 'ml',
    material: 'Thủy tinh Borosilicate',
    description: 'Ống đong chia độ 100 ml',
    appearancePrompt: 'Ống đong chia độ 100 ml',
    operationPrompt: 'Đo thể tích chất lỏng',
    clarificationMemory: [],
  };
  const blueprint = synthesizeSmartBlueprint(spec);
  const drivers = resolveGlasswareSketchDrivers(blueprint.customParts ?? []);
  // Các khối gốc cao 0.08 + 0.48 + 0.78 + 0.08 = 1.42 → chuẩn hóa chia
  // lại về tổng 1.000 nên footShare = 0.08/1.42 ≈ 0.056, bodyHeightShare
  // = 0.78/1.42 ≈ 0.549 + phần dư làm tròn 0.001 cộng vào khối cao nhất
  // = 0.55 (tổng chiều cao các khối vẫn đúng chiều cao nhập).
  check(
    'khối chân đế ống đong sau chuẩn hóa: footShare = 0.056',
    drivers.footShare === 0.056,
  );
  check(
    'khối thân chính ống đong sau chuẩn hóa: bodyWidthShare = 1 (Ø = Ø đã nhập)',
    drivers.bodyWidthShare === 1,
  );
  check(
    'khối thân chính ống đong sau chuẩn hóa: bodyHeightShare = 0.55',
    drivers.bodyHeightShare === 0.55,
  );
  check(
    'không có khối nào → tỉ lệ mặc định (0.08 / 0.74 / 0.78)',
    JSON.stringify(resolveGlasswareSketchDrivers([])) ===
      JSON.stringify({ footShare: 0.08, bodyWidthShare: 0.74, bodyHeightShare: 0.78 }),
  );

  const html = buildHtmlModuleFromBlueprint(spec, blueprint);
  check(
    'CFG ống đong mang sketchFootShare = 0.056',
    html.includes('"sketchFootShare":0.056'),
  );
  check(
    'CFG ống đong mang sketchBodyWidthShare = 1 (Ø thân = Ø đã nhập)',
    html.includes('"sketchBodyWidthShare":1'),
  );
  check(
    'nhánh ống đong dùng tỉ lệ phác thảo (không còn bán kính cố định w × 0.38)',
    html.includes('CFG.sketchBodyWidthShare') && !html.includes('var radius = w * 0.38'),
  );
  check(
    'nhánh ống đong dùng chiều cao chân đế theo phác thảo',
    html.includes('CFG.sketchFootShare'),
  );

  // Sửa khối chân đế cao gấp đôi (0.08 → 0.2) rồi dựng lại: CFG đổi theo.
  const editedParts = (blueprint.customParts ?? []).map((part) => ({
    ...part,
    relativeScale: [...part.relativeScale] as [number, number, number],
    relativePos: [...part.relativePos] as [number, number, number],
  }));
  const footIdx = editedParts.reduce(
    (best, part, idx) =>
      (part.relativePos[1] ?? 0.5) < (editedParts[best].relativePos[1] ?? 0.5)
        ? idx
        : best,
    0,
  );
  editedParts[footIdx].relativeScale[1] = 0.2;
  const editedDrivers = resolveGlasswareSketchDrivers(editedParts);
  check(
    'sửa khối chân đế 0.08 → 0.2 thì footShare đọc ra 0.2',
    editedDrivers.footShare === 0.2,
  );
  const editedBlueprint = { ...blueprint, customParts: editedParts };
  const editedHtml = buildHtmlModuleFromBlueprint(spec, editedBlueprint);
  check(
    'dựng lại sau khi sửa phác thảo: CFG mang sketchFootShare = 0.2',
    editedHtml.includes('"sketchFootShare":0.2'),
  );

  // Ống nghiệm cũng dùng tỉ lệ phác thảo.
  const tubeSpec: AiEquipmentInputSpec = { ...spec, templateId: 'test-tube', nameVi: 'Ống nghiệm' };
  const tubeBlueprint = synthesizeSmartBlueprint(tubeSpec);
  const tubeHtml = buildHtmlModuleFromBlueprint(tubeSpec, tubeBlueprint);
  check(
    'nhánh ống nghiệm dùng tỉ lệ phác thảo (chân đế / thân ống)',
    tubeHtml.includes('tubeSketchFootShare') &&
      tubeHtml.includes('tubeSketchBodyWidthShare'),
  );
  check(
    'nhánh ống nghiệm không còn chiều cao đế cố định (rackBaseH theo phác thảo)',
    !tubeHtml.includes('rackBaseH = Math.max(0.014, h * 0.075)'),
  );
}

async function main(): Promise<void> {
  testRounding();
  testSketchNormalization();
  testTemplatesAndValidation();
  testSingleCountAndFallbackSvg();
  testCleanLanguageAndQa();
  testOperatingPrinciples();
  testLocalBuildWithoutAi();
  testRealCircuitConnection();
  testGlasswareSketchDrivers();
  console.log(`\naiEquipmentDesignerFixes: ${checks - failures}/${checks} kiểm tra đạt.`);
  if (failures > 0) {
    console.log(`THẤT BẠI: ${failures} kiểm tra.`);
    process.exitCode = 1;
  } else {
    console.log('Tất cả kiểm tra đều đạt.');
  }
}

void main();
