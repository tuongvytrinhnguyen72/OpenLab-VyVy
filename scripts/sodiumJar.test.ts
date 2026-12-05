/**
 * Test lọ natri ngâm dầu OL3D-EQP-CHM-NA — quy trình lấy natri ra khỏi lọ.
 * Chạy bằng: npx tsx scripts/sodiumJar.test.ts
 * (File này cũng phải sạch khi `npm run lint`.)
 *
 * Bối cảnh (đợt sửa 2026-12-04, việc 1): Tran test app 1521d7b4 và báo
 * lọ natri ngâm dầu KHÔNG lấy được natri ra. Nguyên nhân: cờ nắp lọ bị
 * lệch giữa 3 nơi — lọ natri giữ `naClSodiumCapOpen`, đĩa Petri giữ
 * `naH2OSodiumCapOpen`, bình clo giữ `naClSodiumCapOpen`. Mở nắp qua
 * đường nào khác thì engine kia vẫn tưởng nắp đóng nên nút "Lấy khối
 * natri ra" bị khóa dù nắp đã mở. Sửa: cờ trên CHÍNH LỌ NATRI là nguồn
 * duy nhất — `naH2OStateFromInstance` / `naClStateFromInstance` nhận thêm
 * tham số thứ 3 `sodiumCapOpen?` (đọc từ lọ), chỉ rơi về cờ trên đĩa/bình
 * khi không có lọ trên bàn.
 *
 * Gồm 5 tầng:
 *  A. Quy trình đầy đủ Na + H₂O chế độ chậu (engine): bật PPE → đổ nước
 *     chậu → mở nắp → lấy khối natri ra → cắt mẩu 0,5 g → cân → thả vào
 *     chậu → phản ứng chạy xong, tạo NaOH.
 *  B. Quy trình đầy đủ Na + H₂O chế độ đĩa Petri (+ phenolphthalein):
 *     thả vào đĩa, phản ứng chạy xong.
 *  C. Lọ đang đóng mà cố lấy/cắt/gắp: engine chặn + trả hint "Mở nắp lọ
 *     natri trước..." (panel hiện toast, không im lặng thất bại).
 *  D. Kịch bản lệch cờ (lỗi gốc): đĩa/bình tưởng nắp đóng nhưng lọ đã mở
 *     → engine vẫn cho lấy natri ra; không có lọ thì rơi về cờ đĩa/bình.
 *  E. Tích hợp qua model thật: catalog có lọ OL3D-EQP-CHM-NA, model lọ
 *     có nắp bấm được (`isNaClSodiumCap`), các dụng cụ của quy trình
 *     (dao, kẹp, cân, đĩa, chậu) đều có trong catalog.
 */

function installDomShim(): void {
  const ctxProxy = new Proxy(
    {},
    {
      get(_t, prop) {
        if (prop === 'measureText') return () => ({ width: 42 });
        if (prop === 'canvas') return undefined;
        return (..._args: unknown[]) => ctxProxy;
      },
      set() {
        return true;
      },
    },
  );
  const fakeCanvas = () => {
    const canvas: Record<string, unknown> = {
      width: 256,
      height: 256,
      getContext: () => ctxProxy,
      toDataURL: () => '',
    };
    return canvas;
  };
  (globalThis as unknown as { document: unknown }).document = {
    createElement: (tag: string) => {
      if (tag === 'canvas') return fakeCanvas();
      return {};
    },
  };
}
installDomShim();

import * as THREE from 'three';
import { MOCK_EQUIPMENT_ASSETS } from '../src/data/mockCatalog';
import { buildProceduralEquipmentGroup } from '../src/three-runtime/ProceduralLabModels';
import {
  initialNaClState,
  naClReduce,
  naClStateFromInstance,
} from '../src/three-runtime/naCl/naClEngine';
import {
  cutPositionForMassG,
  initialNaH2OState,
  naH2OReduce,
  naH2OStateFromInstance,
  selectedPiece,
  type NaH2OState,
} from '../src/three-runtime/naH2O/naH2OEngine';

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

function approx(a: number, b: number, eps = 1e-6): boolean {
  return Math.abs(a - b) <= eps;
}

/** Chạy tick cho tới khi phản ứng xong (tối đa 200 lượt × 0,125 s). */
function tickUntilDone(s: NaH2OState): NaH2OState {
  let cur = s;
  for (let i = 0; i < 200 && !cur.reactionDone; i += 1) {
    cur = naH2OReduce(cur, { type: 'tick', dtSec: 0.125 }).state;
  }
  return cur;
}

/** Đưa state tới "đã cân xong mẩu 0,5 g" (chế độ chậu, đã đổ nước). */
function stateWithWeighedPiece(): NaH2OState {
  let s = initialNaH2OState();
  s = naH2OReduce(s, { type: 'toggle-goggles' }).state;
  s = naH2OReduce(s, { type: 'toggle-gloves' }).state;
  s = naH2OReduce(s, { type: 'add-water-basin', basinReady: true }).state;
  s = naH2OReduce(s, { type: 'open-sodium-cap' }).state;
  s = naH2OReduce(s, {
    type: 'place-block-on-dish',
    dishReady: true,
    toolsReady: true,
  }).state;
  s = naH2OReduce(s, {
    type: 'cut-sodium',
    cutPositionMm: cutPositionForMassG(0.5),
  }).state;
  s = naH2OReduce(s, { type: 'weigh-sodium', balanceReady: true }).state;
  return s;
}

function testBasinFlow(): void {
  console.log('\nA. Quy trình đầy đủ Na + H₂O — chế độ chậu 500 mL');
  let s = initialNaH2OState();
  const rPpe1 = naH2OReduce(s, { type: 'toggle-goggles' });
  s = rPpe1.state;
  check('A1. Bật kính bảo hộ được', rPpe1.ok && s.gogglesOn);
  s = naH2OReduce(s, { type: 'toggle-gloves' }).state;
  check('A2. Bật găng tay được (PPE đủ)', s.glovesOn);
  const rWater = naH2OReduce(s, { type: 'add-water-basin', basinReady: true });
  s = rWater.state;
  check('A3. Đổ nước vào chậu (500 mL)', rWater.ok && s.basinWaterMl === 500);
  const rCap = naH2OReduce(s, { type: 'open-sodium-cap' });
  s = rCap.state;
  check('A4. Mở nắp lọ natri được', rCap.ok && s.sodiumCapOpen);
  const rTake = naH2OReduce(s, {
    type: 'place-block-on-dish',
    dishReady: true,
    toolsReady: true,
  });
  s = rTake.state;
  check(
    'A5. Lấy khối natri ra đặt lên đĩa Petri nhỏ được',
    rTake.ok && s.blockOnDish && s.blockRemainingMm === 40,
  );
  const rCut = naH2OReduce(s, {
    type: 'cut-sodium',
    cutPositionMm: cutPositionForMassG(0.5),
  });
  s = rCut.state;
  const piece = selectedPiece(s);
  check(
    'A6. Cắt mẩu natri bằng dao (nhấn giữ + kéo) — mẩu ~0,5 g, đã chọn',
    rCut.ok && piece !== null && approx(piece.massG, 0.5, 0.02),
    `massG=${piece?.massG}`,
  );
  const rWeigh = naH2OReduce(s, { type: 'weigh-sodium', balanceReady: true });
  s = rWeigh.state;
  check(
    'A7. Cân mẩu trên cân điện tử — hiển thị đúng 0,50 g',
    rWeigh.ok && s.sodiumWeighed && approx(selectedPiece(s)?.weighedMassG ?? 0, 0.5, 0.01),
  );
  const rDrop = naH2OReduce(s, {
    type: 'drop-sodium',
    target: 'basin',
    lampLit: false,
  });
  s = rDrop.state;
  check(
    'A8. Thả mẩu vào chậu nước — phản ứng chạy (2Na + 2H₂O → 2NaOH + H₂↑)',
    rDrop.ok && s.reactionRunning && s.droppedMassG === 0.5,
  );
  s = tickUntilDone(s);
  check(
    'A9. Phản ứng chạy xong — natri tan hết, tạo dung dịch NaOH',
    s.reactionDone && !s.reactionRunning,
  );
}

function testDishFlow(): void {
  console.log('\nB. Quy trình đầy đủ Na + H₂O — chế độ đĩa Petri (~20 mL)');
  let s = initialNaH2OState();
  s = naH2OReduce(s, { type: 'toggle-goggles' }).state;
  s = naH2OReduce(s, { type: 'toggle-gloves' }).state;
  s = naH2OReduce(s, { type: 'set-mode', mode: 'dish' }).state;
  check('B1. Chuyển sang chế độ đĩa Petri', s.mode === 'dish');
  const rWater = naH2OReduce(s, {
    type: 'add-water-dish',
    dishReady: true,
    washBottleReady: true,
  });
  s = rWater.state;
  check('B2. Thêm nước vào đĩa Petri (~20 mL)', rWater.ok && s.dishWaterMl === 20);
  const rPp = naH2OReduce(s, { type: 'add-phenolphthalein', ppBottleReady: true });
  s = rPp.state;
  s = naH2OReduce(s, { type: 'add-phenolphthalein', ppBottleReady: true }).state;
  check('B3. Nhỏ phenolphthalein vào đĩa (2 giọt)', rPp.ok && s.ppDrops === 2);
  s = naH2OReduce(s, { type: 'open-sodium-cap' }).state;
  s = naH2OReduce(s, {
    type: 'place-block-on-dish',
    dishReady: true,
    toolsReady: true,
  }).state;
  s = naH2OReduce(s, {
    type: 'cut-sodium',
    cutPositionMm: cutPositionForMassG(0.5),
  }).state;
  s = naH2OReduce(s, { type: 'weigh-sodium', balanceReady: true }).state;
  check('B4. Lấy + cắt + cân mẩu 0,5 g trong chế độ đĩa', s.sodiumWeighed);
  const rDrop = naH2OReduce(s, {
    type: 'drop-sodium',
    target: 'dish',
    lampLit: false,
  });
  s = rDrop.state;
  check('B5. Thả mẩu vào đĩa Petri — phản ứng chạy', rDrop.ok && s.reactionRunning);
  s = tickUntilDone(s);
  check('B6. Phản ứng trong đĩa chạy xong', s.reactionDone);
}

function testClosedCapBlocked(): void {
  console.log('\nC. Lọ đang đóng mà cố lấy/cắt/gắp — phải chặn + hiện cảnh báo rõ');
  let s = initialNaH2OState();
  s = naH2OReduce(s, { type: 'toggle-goggles' }).state;
  s = naH2OReduce(s, { type: 'toggle-gloves' }).state;
  const rTake = naH2OReduce(s, {
    type: 'place-block-on-dish',
    dishReady: true,
    toolsReady: true,
  });
  check(
    'C1. Nắp đóng → lấy khối natri ra bị chặn, hint bảo mở nắp trước',
    !rTake.ok &&
      !rTake.state.blockOnDish &&
      (rTake.hint ?? '').includes('Mở nắp lọ natri trước'),
    `hint=${rTake.hint}`,
  );
  const rCut = naH2OReduce(s, {
    type: 'cut-sodium',
    cutPositionMm: cutPositionForMassG(0.5),
  });
  check(
    'C2. Chưa lấy khối ra → cắt bị chặn (phải lấy khối ra trước)',
    !rCut.ok && (rCut.hint ?? '').includes('Lấy khối natri ra'),
    `hint=${rCut.hint}`,
  );
  // Na + Cl₂: nắp đóng → gắp mẩu natri bị chặn.
  let c = initialNaClState();
  c = naClReduce(c, { type: 'toggle-ppe' }).state;
  c = naClReduce(c, { type: 'choose-mass', massG: 0.5 }).state;
  const rNaClTake = naClReduce(c, { type: 'take-sodium', toolsReady: true });
  check(
    'C3. Na + Cl₂, nắp đóng → gắp mẩu natri bị chặn, hint bảo mở nắp trước',
    !rNaClTake.ok &&
      !rNaClTake.state.sodiumTaken &&
      (rNaClTake.hint ?? '').includes('Mở nắp lọ natri trước'),
    `hint=${rNaClTake.hint}`,
  );
}

function testCapDesync(): void {
  console.log('\nD. Kịch bản lệch cờ (lỗi gốc Tran báo) — lọ mở, đĩa/bình tưởng đóng');
  // D1: Đĩa Petri ghi nắp đóng (naH2OSodiumCapOpen=false) nhưng LỌ ĐÃ MỞ
  // (truyền cờ lọ = true) → engine phải thấy nắp mở, cho lấy natri ra.
  const dishFields = { naH2OSodiumCapOpen: false } as Parameters<
    typeof naH2OStateFromInstance
  >[0];
  const fromDish = naH2OStateFromInstance(dishFields, 0, true);
  check(
    'D1. Đĩa ghi nắp đóng + lọ đã mở → state thấy nắp MỞ (cờ lọ thắng)',
    fromDish.sodiumCapOpen === true,
  );
  let s = naH2OReduce(fromDish, { type: 'toggle-goggles' }).state;
  s = naH2OReduce(s, { type: 'toggle-gloves' }).state;
  const rTake = naH2OReduce(s, {
    type: 'place-block-on-dish',
    dishReady: true,
    toolsReady: true,
  });
  check(
    'D2. Lệch cờ NaH2O → vẫn lấy được khối natri ra (lỗi gốc đã hết)',
    rTake.ok && rTake.state.blockOnDish,
  );
  // D3: Bình clo ghi nắp đóng nhưng LỌ ĐÃ MỞ → take-sodium qua được cửa nắp.
  const flaskFields = { naClSodiumCapOpen: false } as Parameters<
    typeof naClStateFromInstance
  >[0];
  const fromFlask = naClStateFromInstance(flaskFields, 0, true);
  check(
    'D3. Bình clo ghi nắp đóng + lọ đã mở → state thấy nắp MỞ (cờ lọ thắng)',
    fromFlask.sodiumCapOpen === true,
  );
  let c = naClReduce(fromFlask, { type: 'toggle-ppe' }).state;
  c = naClReduce(c, { type: 'choose-mass', massG: 0.5 }).state;
  const rNaClTake = naClReduce(c, { type: 'take-sodium', toolsReady: true });
  check(
    'D4. Lệch cờ NaCl → vẫn gắp được mẩu natri (lỗi gốc đã hết)',
    rNaClTake.ok && rNaClTake.state.sodiumTaken,
  );
  // D5/D6: Không có lọ trên bàn (không truyền cờ) → rơi về cờ trên đĩa/bình.
  const fromDishNoBottle = naH2OStateFromInstance(
    { naH2OSodiumCapOpen: true } as Parameters<typeof naH2OStateFromInstance>[0],
    0,
  );
  check(
    'D5. Không có lọ → rơi về cờ đĩa (đĩa mở = mở)',
    fromDishNoBottle.sodiumCapOpen === true,
  );
  const fromDishClosedNoBottle = naH2OStateFromInstance(
    { naH2OSodiumCapOpen: false } as Parameters<
      typeof naH2OStateFromInstance
    >[0],
    0,
  );
  check(
    'D6. Không có lọ → rơi về cờ đĩa (đĩa đóng = đóng)',
    fromDishClosedNoBottle.sodiumCapOpen === false,
  );
}

function testIntegration(): void {
  console.log('\nE. Tích hợp qua model thật + catalog');
  const jar = MOCK_EQUIPMENT_ASSETS.find((a) => a.assetId === 'OL3D-EQP-CHM-NA');
  check(
    'E1. Catalog có lọ natri ngâm dầu OL3D-EQP-CHM-NA',
    jar !== undefined,
  );
  check(
    'E2. Lọ natri dùng archetype chemical-bottle-na-metal',
    jar?.geometry.proceduralArchetype === 'chemical-bottle-na-metal',
  );
  const tools: Array<[string, string]> = [
    ['OL3D-EQP-KNF-0001', 'dao cắt natri'],
    ['OL3D-EQP-TON-0001', 'kẹp gắp kim loại dài'],
    ['OL3D-EQP-BAL-0001', 'cân điện tử'],
    ['OL3D-EQP-PD-0001', 'đĩa Petri'],
    ['OL3D-EQP-GBS-0001', 'chậu thủy tinh'],
    ['OL3D-EQP-WSB-0001', 'bình tia'],
    ['OL3D-EQP-PP-0001', 'lọ phenolphthalein'],
  ];
  for (const [assetId, label] of tools) {
    const found = MOCK_EQUIPMENT_ASSETS.find((a) => a.assetId === assetId);
    check(`E3. Catalog có ${label} (${assetId})`, found !== undefined);
  }
  if (jar) {
    const group = buildProceduralEquipmentGroup(jar, false);
    let capFound = false;
    group.traverse((obj) => {
      if (obj.userData?.isNaClSodiumCap) capFound = true;
    });
    check(
      'E4. Model lọ natri có nắp bấm được (mesh isNaClSodiumCap)',
      capFound,
    );
    check('E5. Model lọ natri build được (group có con)', group.children.length > 0);
    const jarBody = group.getObjectByName('na_bottle_body') as THREE.Mesh | undefined;
    const bodyMat = jarBody?.material as THREE.MeshStandardMaterial | undefined;
    check(
      'E6. Thành lọ nhựa trắng đục không bị trong suốt (transparent=false, opacity=1, depthWrite=true, DoubleSide)',
      Boolean(
        jarBody &&
          bodyMat &&
          bodyMat.transparent === false &&
          approx(bodyMat.opacity, 1.0, 1e-4) &&
          bodyMat.depthWrite === true &&
          bodyMat.side === THREE.DoubleSide,
      ),
    );
    check(
      'E7. Miệng lọ có vành bo dày + ren vặn + vòng Smart Pickup Zone (ẩn mặc định)',
      Boolean(
        group.getObjectByName('na_mouth_rim') &&
          group.getObjectByName('na_neck_threads') &&
          group.getObjectByName('na_pickup_ring') &&
          group.getObjectByName('na_pickup_ring')?.visible === false,
      ),
    );
  }
}

testBasinFlow();
testDishFlow();
testClosedCapBlocked();
testCapDesync();
testIntegration();

console.log(`\n${checks - failures}/${checks} checks passed, ${failures} failed.`);
if (failures > 0) {
  process.exit(1);
}
