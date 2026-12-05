/**
 * Test nút "Đặt lại góc nhìn" và "Xem gần phản ứng" PHẢI CÓ CHỮ luôn
 * thấy được — đợt sửa 7, lỗi 5 sau kiểm tra Preview vòng 6
 * (app a54a3421, HEAD 06adbd4, 07/12/2026).
 * Chạy bằng: npx tsx kiem-thu/nut-goc-nhin-co-chu.test.ts
 * (File này cũng phải sạch khi `npm run lint`.)
 *
 * BỐI CẢNH: ở bản a54a3421 cả hai nút chỉ là icon 32×32 trong thanh
 * công cụ dọc phải (chữ chỉ hiện ở tooltip khi rê chuột); thanh lại
 * có nút "Ẩn" thu gọn CẢ thanh nên bấm "Ẩn" là mất hẳn 2 nút. Sửa:
 * - Thanh dọc phải desktop LUÔN hiển thị; nút Ẩn/Mở chỉ thu gọn các
 *   nút công cụ 1–5, còn 2 nút góc nhìn (dạng nút rộng có chữ) nằm
 *   sau vạch chia, luôn thấy được kể cả khi thanh thu gọn.
 * - Cụm nút góc trên-phải mobile cũng đổi 2 nút icon-only thành nút
 *   có chữ (theo mẫu nút "Mở/Ẩn Công cụ 3D" đã có chữ trong cùng cụm).
 * - Handler giữ nguyên: handleFocusCameraPreset('default') và
 *   handleToggleReactionCloseup (đã kiểm chứng bay đúng ở vòng 6).
 *
 * Test này đọc mã nguồn JSX của khung nhìn và khóa THỨ TỰ cấu trúc:
 * chữ của 2 nút phải nằm NGOÀI khối thu gọn `{!isRightToolbarCollapsed
 * && (...)}` — tức là không thể bị nút "Ẩn" giấu mất.
 */

import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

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

const src = readFileSync(
  join(
    dirname(fileURLToPath(import.meta.url)),
    '..',
    'src',
    'phong-lab-3d',
    'khung-nhin-phong-lab-3d.tsx',
  ),
  'utf8',
);

function testDesktopToolbar(): void {
  console.log('A. Thanh công cụ dọc phải desktop — 2 nút góc nhìn có chữ, luôn thấy:');
  // Thanh không còn là ternary thu gọn cả thanh (vòng 6:
  // `{isRightToolbarCollapsed ? (<button>Mở</button>) : (<div>...`).
  check(
    'A1. Thanh dọc phải KHÔNG còn dạng ternary thu gọn cả thanh (không có `{isRightToolbarCollapsed ? (`)',
    !src.includes('{isRightToolbarCollapsed ? ('),
    'vẫn còn ternary thu gọn — bấm Ẩn là mất cả thanh',
  );
  const toolbarStart = src.indexOf(
    'aria-label="Thanh công cụ điều khiển 3D"',
  );
  check('A2. Tìm được thanh công cụ dọc phải (aria-label)', toolbarStart > 0);
  // Khối thu gọn chỉ bao nút công cụ 1–5.
  const collapseOpen = src.indexOf(
    '{!isRightToolbarCollapsed && (',
    toolbarStart,
  );
  check(
    'A3. Có khối thu gọn cho các nút công cụ 1–5',
    collapseOpen > toolbarStart,
  );
  // Chữ "Đặt lại góc nhìn" và "Xem gần phản ứng" phải nằm SAU khi
  // khối thu gọn đóng lại — tức ngoài vùng bị nút Ẩn giấu.
  const spanReset = src.indexOf('Đặt lại góc nhìn', collapseOpen);
  const spanCloseup = src.indexOf('Xem gần phản ứng', collapseOpen);
  check(
    'A4. Chữ "Đặt lại góc nhìn" hiện trong JSX sau khối thu gọn',
    spanReset > collapseOpen,
  );
  check(
    'A5. Chữ "Xem gần phản ứng" hiện trong JSX sau khối thu gọn',
    spanCloseup > collapseOpen,
  );
  // Tìm lần đóng khối thu gọn gần nhất TRƯỚC mỗi span: khối thu gọn
  // phải đóng trước khi chữ xuất hiện. (Trong mã nguồn, `</>` và `)}`
  // nằm ở 2 dòng khác nhau nên dùng regex thay vì chuỗi liền.)
  const collapseCloseRe = /<\/>\s*\)}/g;
  const collapseCloses: number[] = [];
  let m: RegExpExecArray | null;
  while ((m = collapseCloseRe.exec(src)) !== null) {
    collapseCloses.push(m.index);
  }
  const closeBefore = (pos: number): number => {
    let last = -1;
    for (const idx of collapseCloses) {
      if (idx > collapseOpen && idx < pos) last = idx;
    }
    return last;
  };
  const collapseCloseBeforeReset = closeBefore(spanReset);
  const collapseCloseBeforeCloseup = closeBefore(spanCloseup);
  check(
    'A6. Khối thu gọn ĐÓNG trước chữ "Đặt lại góc nhìn" (nút nằm ngoài vùng thu gọn)',
    collapseCloseBeforeReset > collapseOpen && collapseCloseBeforeReset < spanReset,
    `khối mở tại ${collapseOpen}, đóng gần nhất trước chữ tại ${collapseCloseBeforeReset}`,
  );
  check(
    'A7. Khối thu gọn ĐÓNG trước chữ "Xem gần phản ứng" (nút nằm ngoài vùng thu gọn)',
    collapseCloseBeforeCloseup > collapseOpen &&
      collapseCloseBeforeCloseup < spanCloseup,
    `khối mở tại ${collapseOpen}, đóng gần nhất trước chữ tại ${collapseCloseBeforeCloseup}`,
  );
  // Chữ phải là nội dung <span> thấy được, không chỉ title/aria-label.
  check(
    'A8. "Đặt lại góc nhìn" là chữ trong <span> (không chỉ tooltip/aria-label)',
    src.includes('<span className="text-[11px] font-bold whitespace-nowrap">\n              Đặt lại góc nhìn\n            </span>'),
  );
  check(
    'A9. "Xem gần phản ứng" là chữ trong <span> (đổi thành "Xem toàn cảnh" khi đang xem gần)',
    src.includes("{isReactionCloseupActive ? 'Xem toàn cảnh' : 'Xem gần phản ứng'}"),
  );
  // Nút Ẩn/Mở giờ là nút đổi trạng thái, không giấu 2 nút góc nhìn.
  check(
    'A10. Nút Ẩn/Mở là nút đổi trạng thái (setIsRightToolbarCollapsed((v) => !v))',
    src.includes('setIsRightToolbarCollapsed((v) => !v)'),
  );
  // Handler giữ nguyên.
  check(
    'A11. Nút đặt lại góc nhìn vẫn gọi handleFocusCameraPreset(\'default\')',
    src.includes("handleFocusCameraPreset('default')"),
  );
  check(
    'A12. Nút xem gần phản ứng vẫn gọi handleToggleReactionCloseup',
    src.includes('onClick={handleToggleReactionCloseup}'),
  );
}

function testMobileCluster(): void {
  console.log('B. Cụm nút góc trên-phải mobile — 2 nút góc nhìn có chữ:');
  const mobileReset = src.indexOf(
    '<span className="text-[12px] font-extrabold whitespace-nowrap">\n                Đặt lại góc nhìn',
  );
  check(
    'B1. Mobile: "Đặt lại góc nhìn" là chữ trong <span> (h-10, đủ to bấm bằng ngón tay)',
    mobileReset > 0,
  );
  check(
    'B2. Mobile: nút xem gần phản ứng có chữ "Xem gần phản ứng" / "Xem toàn cảnh" theo trạng thái',
    src.includes(
      "{isReactionCloseupActive ? 'Xem toàn cảnh' : 'Xem gần phản ứng'}\n              </span>",
    ),
  );
}

testDesktopToolbar();
testMobileCluster();

console.log(`\n${checks - failures}/${checks} checks passed, ${failures} failed.`);
if (failures > 0) {
  process.exit(1);
}
