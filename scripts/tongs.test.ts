/**
 * Test kẹp gắp kim loại dài + giấy quỳ lấy ra khỏi bình (đợt 2026-12-04,
 * việc 2 + việc 3). Chạy bằng: npx tsx scripts/tongs.test.ts
 * (File này cũng phải sạch khi `npm run lint`.)
 *
 * Việc 2 — Kẹp gắp OL3D-EQP-TON-0001 (Panh 22 cm) không dùng được: 2 càng
 * thép chỉ dày 6 mm, không có hit-proxy nên vùng bấm thật quá nhỏ, gần như
 * không cầm/kéo được (nhất là trên cảm ứng). Sửa: thêm hit-proxy vô hình
 * 0,26×0,04×0,06 m bao đủ 22 cm (cờ tongsHitProxy, theo mẫu
 * robervalWeightHitProxy) + tách isPreciselyPickableHit ra module riêng.
 * Việc 3 — Giấy quỳ tím đỏ trong cốc không lấy ra được: tia bấm trúng thành
 * thủy tinh của cốc trước nên chỉ kéo được cốc, không bao giờ chạm tới mẩu
 * giấy đang nhúng trong lòng. Sửa: ưu tiên hit giấy đang nhúng khi bấm vào
 * bình có giấy + slot 'tongs-grab-strip' để gắp bằng kẹp gắp.
 */

import * as THREE from 'three';

// --- Shim DOM tối thiểu (NaCl3D tạo texture canvas) — chỉ dùng trong test Node. ---
function installDomShim(): void {
  const ctxProxy = new Proxy(
    {},
    {
      get(_t, prop) {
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

import {
  applyNaClToolState,
  buildMetalTongsModel,
  setTongsJawOpenness,
} from '../src/three-runtime/NaCl3D';
import {
  stepVesselNaH2OAnimation,
  syncVesselSolidAndReactionFx,
} from '../src/three-runtime/hoachat/HoachatBottles3D';
import { isPreciselyPickableHit } from '../src/three-runtime/equipmentPicking';
import {
  findDippedStripInVessel,
  isDippedStripInstance,
  isReceivingVesselArchetype,
  isStripArchetype,
} from '../src/domain/stripDocking';
import {
  initialNaClState,
  naClReduce,
} from '../src/three-runtime/naCl/naClEngine';
import {
  feClReduce,
  initialFeClState,
} from '../src/three-runtime/feCl/feClEngine';
import type { SceneInstance } from '../src/domain/types';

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

function fakeHit(object: THREE.Object3D): THREE.Intersection {
  return { object } as THREE.Intersection;
}

function mkInst(
  id: string,
  pos: [number, number, number],
  rotZ = 0,
): SceneInstance {
  return {
    instanceId: id,
    assetId: `asset-${id}`,
    transform: {
      positionM: pos,
      rotationRad: [0, 0, rotZ],
      displayScale: [1, 1, 1],
    },
    visible: true,
    locked: false,
    labelVisible: false,
    instanceState: {},
  } as unknown as SceneInstance;
}

// ---------------------------------------------------------------------------
// A. Model kẹp gắp: hit-proxy bao đủ 22 cm
// ---------------------------------------------------------------------------
function testTongsModel(): void {
  console.log('A. Model kẹp gắp kim loại dài (22 cm):');
  const model = buildMetalTongsModel();
  check('A1. Model kẹp tên metal-tongs', model.name === 'metal-tongs');
  let hitProxy: THREE.Mesh | null = null;
  let armLen = 0;
  model.traverse((node) => {
    if (node instanceof THREE.Mesh && node.userData?.tongsHitProxy === true) {
      hitProxy = node;
    }
    if (
      node instanceof THREE.Mesh &&
      node.geometry instanceof THREE.BoxGeometry &&
      approx(node.geometry.parameters.width, 0.22, 0.001)
    ) {
      armLen = 0.22;
    }
  });
  check('A2. Có hit-proxy vô hình cờ tongsHitProxy', hitProxy !== null);
  if (hitProxy) {
    const geo = (hitProxy as THREE.Mesh).geometry as THREE.BoxGeometry;
    check(
      'A3. Hit-proxy 0,26×0,04×0,06 m — bao đủ 2 càng 22 cm + đầu kẹp',
      approx(geo.parameters.width, 0.26, 0.001) &&
        approx(geo.parameters.height, 0.04, 0.001) &&
        approx(geo.parameters.depth, 0.06, 0.001),
      `w=${geo.parameters.width} h=${geo.parameters.height} d=${geo.parameters.depth}`,
    );
    const mat = (hitProxy as THREE.Mesh).material as THREE.Material;
    check('A4. Hit-proxy vô hình (không vẽ ra màn hình)', mat.visible === false);
    (hitProxy as THREE.Mesh).geometry.computeBoundingBox();
    const bb = (hitProxy as THREE.Mesh).geometry.boundingBox!;
    const cx = ((hitProxy as THREE.Mesh).position.x + bb.min.x + bb.max.x) / 2;
    void cx;
    check(
      'A5. Hit-proxy phủ từ chuôi (−0,125 m) tới đầu kẹp (+0,135 m)',
      (hitProxy as THREE.Mesh).position.x + bb.min.x <= -0.12 &&
        (hitProxy as THREE.Mesh).position.x + bb.max.x >= 0.13,
      `x=[${((hitProxy as THREE.Mesh).position.x + bb.min.x).toFixed(3)}, ${((hitProxy as THREE.Mesh).position.x + bb.max.x).toFixed(3)}]`,
    );
  }
  check('A6. 2 càng thép dài đúng 22 cm', armLen === 0.22, `arm=${armLen}`);
}

// ---------------------------------------------------------------------------
// B. Bộ lọc bấm chính xác: cho qua hit-proxy kẹp, loại mesh vô hình thường
// ---------------------------------------------------------------------------
function testPickingFilter(): void {
  console.log('B. Bộ lọc isPreciselyPickableHit:');
  const proxy = new THREE.Mesh(
    new THREE.BoxGeometry(0.26, 0.04, 0.06),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  proxy.userData = { tongsHitProxy: true };
  check('B1. Hit-proxy kẹp (vô hình + cờ) ĐƯỢC bấm', isPreciselyPickableHit(fakeHit(proxy)));
  const invisiblePlain = new THREE.Mesh(
    new THREE.BoxGeometry(0.1, 0.1, 0.1),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  check('B2. Mesh vô hình thường (không cờ) KHÔNG được bấm', !isPreciselyPickableHit(fakeHit(invisiblePlain)));
  const solid = new THREE.Mesh(
    new THREE.BoxGeometry(0.1, 0.1, 0.1),
    new THREE.MeshStandardMaterial({ color: 0x999999 }),
  );
  check('B3. Thân thép đặc ĐƯỢC bấm', isPreciselyPickableHit(fakeHit(solid)));
  const faintGlass = new THREE.Mesh(
    new THREE.BoxGeometry(0.1, 0.1, 0.1),
    new THREE.MeshPhysicalMaterial({ transparent: true, opacity: 0.02 }),
  );
  check('B4. Thủy tinh gần như trong suốt (opacity 0,02) KHÔNG được bấm', !isPreciselyPickableHit(fakeHit(faintGlass)));
  const weightProxy = new THREE.Mesh(
    new THREE.BoxGeometry(0.05, 0.05, 0.05),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  weightProxy.userData = { robervalWeightHitProxy: true };
  check('B5. Hồi quy: hit-proxy quả cân vẫn ĐƯỢC bấm', isPreciselyPickableHit(fakeHit(weightProxy)));
  const hiddenProxy = new THREE.Mesh(
    new THREE.BoxGeometry(0.26, 0.04, 0.06),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  hiddenProxy.userData = { tongsHitProxy: true };
  hiddenProxy.visible = false;
  check('B6. Hit-proxy bị ẩn (visible=false) KHÔNG được bấm', !isPreciselyPickableHit(fakeHit(hiddenProxy)));
}

// ---------------------------------------------------------------------------
// C. Engine: lấy natri / chuẩn bị dây sắt đều cần kẹp gắp trên bàn
// ---------------------------------------------------------------------------
function testEngineGates(): void {
  console.log('C. Engine yêu cầu kẹp gắp (toolsReady):');
  {
    let s = initialNaClState();
    s = naClReduce(s, { type: 'toggle-ppe' }).state;
    s = naClReduce(s, { type: 'open-sodium-cap' }).state;
    s = naClReduce(s, { type: 'choose-mass', massG: 0.5 }).state;
    const noTools = naClReduce(s, { type: 'take-sodium', toolsReady: false });
    check(
      'C1. Na+Cl₂: chưa có kẹp gắp trên bàn → không lấy được natri',
      noTools.ok === false && (noTools.hint ?? '').includes('kẹp gắp'),
      noTools.hint,
    );
    const withTools = naClReduce(s, { type: 'take-sodium', toolsReady: true });
    check(
      'C2. Na+Cl₂: đủ dao + kẹp gắp + muỗng đốt → lấy được natri',
      withTools.ok === true && withTools.state.sodiumTaken === true,
      withTools.hint,
    );
  }
  {
    let s = initialFeClState();
    s = feClReduce(s, { type: 'toggle-ppe' }).state;
    const noTools = feClReduce(s, { type: 'prepare-wire', toolsReady: false });
    check(
      'C3. Fe+Cl₂: chưa có kẹp gắp trên bàn → không chuẩn bị được dây sắt',
      noTools.ok === false && (noTools.hint ?? '').includes('kẹp gắp'),
      noTools.hint,
    );
    const withTools = feClReduce(s, { type: 'prepare-wire', toolsReady: true });
    check(
      'C4. Fe+Cl₂: có kẹp gắp → chuẩn bị dây sắt xong, kẹp đang giữ dây',
      withTools.ok === true &&
        withTools.state.wireReady === true &&
        withTools.state.tongsHoldingWire === true,
      withTools.hint,
    );
  }
}

// ---------------------------------------------------------------------------
// D–E. Giấy quỳ: nhận biết đang nhúng, tìm trong bình, lấy ra dùng tiếp được
// ---------------------------------------------------------------------------
function testStripDocking(): void {
  console.log('D–E. Giấy quỳ / giấy pH nhúng trong bình → lấy ra được:');
  check(
    'D1. isStripArchetype nhận quỳ đỏ / quỳ xanh / giấy pH, từ chối cốc',
    isStripArchetype('litmus-paper-strip-red') &&
      isStripArchetype('litmus-paper-strip-blue') &&
      isStripArchetype('ph-paper-strip') &&
      !isStripArchetype('beaker-250'),
  );
  check(
    'D2. isReceivingVesselArchetype nhận cốc / bình nón / chậu, từ chối kẹp',
    isReceivingVesselArchetype('beaker-250') &&
      isReceivingVesselArchetype('erlenmeyer-flask') &&
      isReceivingVesselArchetype('glass-basin') &&
      !isReceivingVesselArchetype('metal-tongs'),
  );
  const archOf = (inst: SceneInstance): string | undefined => {
    if (inst.instanceId.startsWith('quy-do')) return 'litmus-paper-strip-red';
    if (inst.instanceId.startsWith('quy-xanh')) return 'litmus-paper-strip-blue';
    if (inst.instanceId.startsWith('giay-ph')) return 'ph-paper-strip';
    if (inst.instanceId.startsWith('coc')) return 'beaker-250';
    return undefined;
  };
  const beaker = mkInst('coc-1', [0.2, 0, 0.1]);
  const dippedRed = mkInst('quy-do-1', [0.2, 0, 0.1], 0.35);
  const flatRed = mkInst('quy-do-2', [0.5, 0, -0.2], 0);
  const dippedBlue = mkInst('quy-xanh-1', [0.2, 0, 0.1], -0.3);
  const dippedFar = mkInst('quy-do-3', [-0.6, 0, -0.3], 0.4);
  check(
    'D3. isDippedStripInstance: nghiêng = đang nhúng, phẳng = đã lấy ra',
    isDippedStripInstance(dippedRed, 'litmus-paper-strip-red') &&
      !isDippedStripInstance(flatRed, 'litmus-paper-strip-red') &&
      !isDippedStripInstance(beaker, 'beaker-250'),
  );
  const instances = [beaker, dippedRed, flatRed, dippedBlue, dippedFar];
  check(
    'D4. findDippedStripInVessel tìm đúng mẩu quỳ đỏ đang nhúng trong cốc',
    findDippedStripInVessel(instances, beaker, archOf)?.instanceId === 'quy-do-1',
  );
  check(
    'D5. Mẩu quỳ phẳng (nằm trên bàn) không bị nhận nhầm là đang nhúng',
    findDippedStripInVessel([beaker, flatRed], beaker, archOf) === undefined,
  );
  check(
    'D6. Mẩu quỳ nhúng ở cốc khác (xa tâm cốc) không bị nhận nhầm',
    findDippedStripInVessel([beaker, dippedFar], beaker, archOf) === undefined,
  );
  // E. Chu trình đầy đủ: nhúng vào được → lấy ra được (kéo tay / kẹp gắp)
  // → giấy phẳng lại, vẫn dùng được tiếp cho dung dịch khác.
  const strip = mkInst('quy-do-9', [0.2, 0, 0.1], 0);
  const vessel = mkInst('coc-9', [0.2, 0, 0.1]);
  check('E1. Ban đầu giấy phẳng trên bàn, chưa nhúng', !isDippedStripInstance(strip, 'litmus-paper-strip-red'));
  strip.transform.rotationRad[2] = 0.35; // nhúng vào (App ghi dipTiltRadZ)
  check(
    'E2. Nhúng vào được: giấy nghiêng trong lòng cốc, tìm thấy để lấy ra',
    isDippedStripInstance(strip, 'litmus-paper-strip-red') &&
      findDippedStripInVessel([vessel, strip], vessel, archOf)?.instanceId === 'quy-do-9',
  );
  strip.transform.rotationRad[2] = 0; // kéo ra (tay hoặc kẹp gắp) → phẳng lại
  check(
    'E3. Lấy ra xong: giấy phẳng lại, không còn "đang nhúng", dùng tiếp được',
    !isDippedStripInstance(strip, 'litmus-paper-strip-red') &&
      findDippedStripInVessel([vessel, strip], vessel, archOf) === undefined,
  );
  strip.transform.rotationRad[2] = -0.3; // nhúng lại vào dung dịch khác
  check(
    'E4. Giấy lấy ra vẫn dùng tiếp được: nhúng lại vào dung dịch khác được',
    isDippedStripInstance(strip, 'litmus-paper-strip-red'),
  );
  const phStrip = mkInst('giay-ph-1', [0.2, 0, 0.1], 0.25);
  check(
    'E5. Mẩu giấy pH cùng cơ chế: nghiêng trong cốc thì tìm thấy để lấy ra',
    findDippedStripInVessel([vessel, phStrip], vessel, archOf)?.instanceId === 'giay-ph-1',
  );
}

function testTongsSodiumPickAndDrop(): void {
  console.log('F. Khớp mở/kẹp 2 nhánh kẹp + gắn mẩu Na & thả vào bình/đĩa:');
  const tongs = buildMetalTongsModel();
  const armAPivot = tongs.getObjectByName('tongs_arm_a_pivot');
  const armBPivot = tongs.getObjectByName('tongs_arm_b_pivot');
  const heldNa = tongs.getObjectByName('tongs_sodium');
  check('F1. Có đủ 2 khớp càng kẹp và mẩu Na gắn giữa mũi kẹp', Boolean(armAPivot && armBPivot && heldNa));

  setTongsJawOpenness(tongs, 1.0);
  const openRotA = armAPivot?.rotation.y ?? 0;
  setTongsJawOpenness(tongs, -1.0);
  const clampRotA = armAPivot?.rotation.y ?? 0;
  check(
    'F2. Càng kẹp mở rộng và khép chặt đối xứng qua setTongsJawOpenness',
    openRotA < 0 && clampRotA > 0 && approx(armBPivot?.rotation.y ?? 0, -clampRotA, 1e-6),
    `openRotA=${openRotA} clampRotA=${clampRotA}`,
  );

  const holdingInst = mkInst('tongs-1', [0, 0, 0]);
  holdingInst.instanceState.naClTongsHolding = true;
  applyNaClToolState(tongs, holdingInst);
  check('F3. Khi naClTongsHolding=true → tongs_sodium hiện giữa 2 mũi kẹp', Boolean(heldNa?.visible));

  const dryDish = new THREE.Group();
  const dishInst = mkInst('dish-1', [0.2, 0, 0]);
  dishInst.instanceState.vesselDryNaPiece = true;
  syncVesselSolidAndReactionFx(dryDish, dishInst, 'watch-glass-dish');
  check(
    'F4. Thả Na lên đĩa khô → hiện vessel_na_dry_piece',
    Boolean(dryDish.getObjectByName('vessel_na_dry_piece')?.visible),
  );

  const waterBeaker = new THREE.Group();
  const beakerInst = mkInst('beaker-1', [-0.2, 0, 0]);
  beakerInst.instanceState.liquidLevelMl = 100;
  beakerInst.instanceState.liquidSubstance = 'water';
  beakerInst.instanceState.vesselNaH2OStartedAtSec = 10.0;
  const activeMid = stepVesselNaH2OAnimation(waterBeaker, beakerInst, 'beaker-250', 11.5);
  const activeAfter = stepVesselNaH2OAnimation(waterBeaker, beakerInst, 'beaker-250', 17.5);
  check(
    'F5. Thả Na vào cốc nước → chạy phản ứng Na+H2O trong 6,5s rồi tắt sạch',
    activeMid === true && activeAfter === false,
    `mid=${activeMid} after=${activeAfter}`,
  );
}

async function main(): Promise<void> {
  testTongsModel();
  testPickingFilter();
  testEngineGates();
  testStripDocking();
  testTongsSodiumPickAndDrop();
  console.log(`\ntongs: ${checks - failures}/${checks} kiểm tra đạt.`);
  if (failures > 0) {
    console.log(`THẤT BẠI: ${failures} kiểm tra.`);
    process.exitCode = 1;
  } else {
    console.log('Tất cả kiểm tra đều đạt.');
  }
}

void main();
