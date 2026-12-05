/**
 * Test đợt 3.10 — Viết lại thí nghiệm mạch điện 3D theo vật lý thật.
 * Chạy bằng: npx tsx kiem-thu/mach-dien-310.test.ts
 * (File này cũng phải sạch khi `npm run lint`.)
 *
 * Gồm 4 tầng (đợt bỏ panel mạch điện 2026-12-04: KHÔNG còn nhãn trường
 * hợp TH1/6, KHÔNG còn chẩn đoán "sai ở đâu–vì sao–sửa thế nào", KHÔNG còn
 * chế độ Tự do/Thử thách hay sơ đồ 2D — chỉ còn môi trường tự do: học sinh
 * tự phát hiện lỗi qua hiện tượng):
 *  A–K. Test thuần dcCircuitSolverEngine.ts: mạch kín chuẩn (Ohm/Kirchhoff),
 *     2 đèn nối tiếp vs song song, đoản mạch, vôn kế nối tiếp, sai cực,
 *     quá thang đo, đèn cháy, cầu chì 1A, pin yếu dần, dây đầu rời, biến
 *     trở thay đổi mượt — chỉ khẳng định SỐ ĐO VẬT LÝ (I/U/R/P, góc kim,
 *     cầu chì đứt / đèn cháy), không khẳng định nhãn chẩn đoán nào.
 *  L. Test thuần các helper động lực học: nhiệt độ dây tóc, kim quán tính,
 *     tích lũy quá dòng cầu chì.
 *  M. Môi trường tự do: dây điện là món trong catalog (lấy từ danh mục,
 *     cắm bằng kéo thả), không còn chế độ/challenge, không còn panel.
 *  O. Test model 3D (cầu chì, dây võng, đầu giắc kéo được, model dây
 *     catalog mới, catalog 129 mục) + mạng nơ-ron (node/cạnh của dây).
 */

import * as THREE from 'three';

// --- Shim DOM tối thiểu cho builder (texture canvas) — chỉ dùng trong test Node. ---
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

import { MOCK_EQUIPMENT_ASSETS } from '../src/du-lieu/danh-muc-dung-cu';
import { buildProceduralEquipmentGroup } from '../src/phong-lab-3d/mo-hinh-dung-cu-3d';
import {
  build3DBananaWireBetweenPoints,
  buildDcFuse1AModel,
  buildDcWireBananaModel,
} from '../src/phong-lab-3d/mo-hinh-mach-dien-3d';
import {
  NEURAL_DEVICE_NODES,
  NEURAL_SYNAPSE_EDGES,
} from '../src/nghiep-vu/mang-no-ron';
import {
  DC_BULB_BURN_POWER_W,
  DC_FILAMENT_BURN_TEMP_C,
  DC_FUSE_BLOW_DELAY_S,
  DC_WIRE_CATALOG_ASSET_ID,
  filamentGlowFromTemperatureC,
  isDcWireCatalogAsset,
  solveDcCircuitGraph,
  stepMeterNeedle,
  updateFilamentTemperatureC,
  updateFuseOvercurrentSeconds,
  type CircuitTerminalId,
  type CircuitWireConnection,
  type DcCircuitSolverResult,
} from '../src/nghiep-vu/dong-co-giai-mach-dien';
import type { SceneInstance } from '../src/nghiep-vu/kieu-du-lieu';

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

// ---------------------------------------------------------------------------
// Helper dựng mạch điện giả
// ---------------------------------------------------------------------------

function mkInst(
  id: string,
  arch: string,
  state: Record<string, unknown> = {},
): SceneInstance {
  return {
    instanceId: id,
    assetId: `asset-${arch}`,
    transform: {
      positionM: [0, 0, 0],
      rotationRad: [0, 0, 0],
      displayScale: [1, 1, 1],
    },
    visible: true,
    locked: false,
    labelVisible: false,
    instanceState: { ...state },
  } as unknown as SceneInstance;
}

let wireSeq = 0;
function w(
  from: [string, CircuitTerminalId],
  to: [string, CircuitTerminalId],
  colorHex = 0xef4444,
): CircuitWireConnection {
  return {
    id: `w${++wireSeq}`,
    fromInstanceId: from[0],
    fromTerminalId: from[1],
    toInstanceId: to[0],
    toTerminalId: to[1],
    colorHex,
  };
}

function looseWire(): CircuitWireConnection {
  return {
    id: `w${++wireSeq}`,
    fromInstanceId: null,
    fromTerminalId: null,
    toInstanceId: null,
    toTerminalId: null,
    looseFromPos: [-0.3, 0, 0.32],
    looseToPos: [-0.18, 0, 0.32],
    colorHex: 0xef4444,
  };
}

function solve(
  instances: SceneInstance[],
  wires: CircuitWireConnection[],
  archById: Map<string, string>,
): DcCircuitSolverResult {
  return solveDcCircuitGraph(instances, wires, (inst) => archById.get(inst.instanceId));
}

/** Mạch chuẩn 2 pin: cầu dao đóng, biến trở, ampe kế nối tiếp, vôn kế song song đèn. */
function standardCircuit2Cell(sliderRatio = 0.35): {
  instances: SceneInstance[];
  wires: CircuitWireConnection[];
  archById: Map<string, string>;
} {
  const instances = [
    mkInst('holder', 'dc-battery-holder', { slot1Inserted: true, slot2Inserted: true }),
    mkInst('sw', 'dc-knife-switch', { switchClosed: true }),
    mkInst('rheo', 'dc-rheostat-20', { sliderRatio }),
    mkInst('amm', 'dc-ammeter', {}),
    mkInst('bulb', 'dc-light-bulb-126', {}),
    mkInst('volt', 'dc-voltmeter', {}),
  ];
  const archById = new Map([
    ['holder', 'dc-battery-holder'],
    ['sw', 'dc-knife-switch'],
    ['rheo', 'dc-rheostat-20'],
    ['amm', 'dc-ammeter'],
    ['bulb', 'dc-light-bulb-126'],
    ['volt', 'dc-voltmeter'],
  ]);
  const wires = [
    w(['holder', 'BAT1_NEG'], ['holder', 'BAT2_POS']),
    w(['holder', 'BAT1_POS'], ['sw', 'SW_RED']),
    w(['sw', 'SW_GREEN'], ['rheo', 'RHEO_IN']),
    w(['rheo', 'RHEO_WIPER'], ['amm', 'AM_06A']),
    w(['amm', 'AM_NEG'], ['bulb', 'BULB_POS']),
    w(['bulb', 'BULB_NEG'], ['holder', 'BAT2_NEG']),
    w(['bulb', 'BULB_POS'], ['volt', 'VM_6V']),
    w(['bulb', 'BULB_NEG'], ['volt', 'VM_NEG']),
  ];
  return { instances, wires, archById };
}

/** Mạch chuẩn 1 pin (không cầu nối 2 khay). */
function standardCircuit1Cell(sliderRatio = 0.35): {
  instances: SceneInstance[];
  wires: CircuitWireConnection[];
  archById: Map<string, string>;
} {
  const instances = [
    mkInst('holder', 'dc-battery-holder', { slot1Inserted: true, slot2Inserted: false }),
    mkInst('sw', 'dc-knife-switch', { switchClosed: true }),
    mkInst('rheo', 'dc-rheostat-20', { sliderRatio }),
    mkInst('amm', 'dc-ammeter', {}),
    mkInst('bulb', 'dc-light-bulb-126', {}),
    mkInst('volt', 'dc-voltmeter', {}),
  ];
  const archById = new Map([
    ['holder', 'dc-battery-holder'],
    ['sw', 'dc-knife-switch'],
    ['rheo', 'dc-rheostat-20'],
    ['amm', 'dc-ammeter'],
    ['bulb', 'dc-light-bulb-126'],
    ['volt', 'dc-voltmeter'],
  ]);
  const wires = [
    w(['holder', 'BAT1_POS'], ['sw', 'SW_RED']),
    w(['sw', 'SW_GREEN'], ['rheo', 'RHEO_IN']),
    w(['rheo', 'RHEO_WIPER'], ['amm', 'AM_06A']),
    w(['amm', 'AM_NEG'], ['bulb', 'BULB_POS']),
    w(['bulb', 'BULB_NEG'], ['holder', 'BAT1_NEG']),
    w(['bulb', 'BULB_POS'], ['volt', 'VM_6V']),
    w(['bulb', 'BULB_NEG'], ['volt', 'VM_NEG']),
  ];
  return { instances, wires, archById };
}

function bulbStatesOf(result: DcCircuitSolverResult) {
  return Object.values(result.deviceStates)
    .filter((s) => s.archetype === 'dc-light-bulb-126')
    .map((s) => ({
      instanceId: s.instanceId,
      currentA: s.bulbCurrentA ?? 0,
      powerW: s.bulbPowerW ?? 0,
      voltageV: s.bulbVoltageV ?? 0,
    }));
}

// ---------------------------------------------------------------------------
// A. Mạch kín chuẩn — định luật Ohm / Kirchhoff
// ---------------------------------------------------------------------------
function testStandardCircuit(): void {
  console.log('A. Mạch kín chuẩn (2 pin, R biến trở 7Ω):');
  const { instances, wires, archById } = standardCircuit2Cell(0.35);
  const r = solve(instances, wires, archById);
  // E = 3 V; R = 8,5 + 7 + 0,5 + 0,05 = 16,05 Ω → I ≈ 0,187 A
  check('A1. Mạch kín, không đoản mạch (không còn nhãn trường hợp)', r.isCircuitClosed && !r.isShortCircuit && !('caseId' in r), `closed=${r.isCircuitClosed}`);
  check('A2. U nguồn = 3,00 V', approx(r.sourceVoltageV, 3.0, 0.01), `U=${r.sourceVoltageV}`);
  check('A3. I = E/R = 3/16,05 ≈ 0,187 A', approx(r.totalCurrentA, 0.1869, 0.005), `I=${r.totalCurrentA}`);
  check('A4. U qua đèn ≈ 1,59 V', approx(r.bulbVoltageV, 1.589, 0.02), `U_đèn=${r.bulbVoltageV}`);
  check('A5. P đèn ≈ 0,30 W (I²R)', approx(r.bulbPowerW, 0.297, 0.01), `P=${r.bulbPowerW}`);
  check('A6. Ampe kế chỉ đúng I mạch chính', approx(r.ammeterReadingA, 0.1869, 0.005), `I_amm=${r.ammeterReadingA}`);
  check('A7. Vôn kế song song chỉ đúng U qua đèn', approx(r.voltmeterReadingV, r.bulbVoltageV, 0.01), `U_volt=${r.voltmeterReadingV}`);
  check('A8. Kết quả KHÔNG còn trường chẩn đoán (học sinh tự nhìn hiện tượng)', !('diagnostic' in r) && !('warningTitleVi' in r) && !('warningMessageVi' in r) && !('statusSeverity' in r));
  const mainWire = wires[1]; // BAT1_POS -> SW_RED (mạch chính)
  check('A9. Dòng qua dây mạch chính ≈ 0,187 A', approx(r.wireCurrentA[mainWire.id] ?? 0, 0.1869, 0.01), `I_dây=${r.wireCurrentA[mainWire.id]}`);
  const voltWire = wires[6]; // BULB_POS -> VM_6V (nhánh vôn kế)
  check('A10. Dòng qua dây nhánh vôn kế ≈ 0,00016 A (rất nhỏ)', approx(r.wireCurrentA[voltWire.id] ?? 0, 0.00016, 0.00005), `I_dây=${r.wireCurrentA[voltWire.id]}`);
  check('A11. Điện thế cọc BAT1_POS ≈ +1,5 V (so với cầu nối 2 khay)', approx(r.terminalVoltageV['holder:BAT1_POS'] ?? 0, 1.5, 0.05), `V=${r.terminalVoltageV['holder:BAT1_POS']}`);
  check('A12. Điện thế cọc BAT2_NEG ≈ −1,5 V', approx(r.terminalVoltageV['holder:BAT2_NEG'] ?? 0, -1.5, 0.05), `V=${r.terminalVoltageV['holder:BAT2_NEG']}`);
  check('A13. Cầu dao mở → mạch hở, I = 0', (() => {
    const open = standardCircuit2Cell(0.35);
    open.instances[1].instanceState.switchClosed = false;
    const rr = solve(open.instances, open.wires, open.archById);
    return rr.totalCurrentA === 0 && !rr.isCircuitClosed;
  })());
}

// ---------------------------------------------------------------------------
// B. 2 đèn nối tiếp vs song song — tính đúng khác biệt
// ---------------------------------------------------------------------------
function testTwoBulbs(): void {
  console.log('B. 2 đèn nối tiếp vs song song (1 pin 1,5 V):');
  const series = (() => {
    const instances = [
      mkInst('holder', 'dc-battery-holder', { slot1Inserted: true, slot2Inserted: false }),
      mkInst('sw', 'dc-knife-switch', { switchClosed: true }),
      mkInst('rheo', 'dc-rheostat-20', { sliderRatio: 0.02 }),
      mkInst('amm', 'dc-ammeter', {}),
      mkInst('bulb1', 'dc-light-bulb-126', {}),
      mkInst('bulb2', 'dc-light-bulb-126', {}),
    ];
    const archById = new Map([
      ['holder', 'dc-battery-holder'],
      ['sw', 'dc-knife-switch'],
      ['rheo', 'dc-rheostat-20'],
      ['amm', 'dc-ammeter'],
      ['bulb1', 'dc-light-bulb-126'],
      ['bulb2', 'dc-light-bulb-126'],
    ]);
    const wires = [
      w(['holder', 'BAT1_POS'], ['sw', 'SW_RED']),
      w(['sw', 'SW_GREEN'], ['rheo', 'RHEO_IN']),
      w(['rheo', 'RHEO_WIPER'], ['amm', 'AM_06A']),
      w(['amm', 'AM_NEG'], ['bulb1', 'BULB_POS']),
      w(['bulb1', 'BULB_NEG'], ['bulb2', 'BULB_POS']),
      w(['bulb2', 'BULB_NEG'], ['holder', 'BAT1_NEG']),
    ];
    return { instances, wires, archById };
  })();
  const parallel = (() => {
    const instances = [
      mkInst('holder', 'dc-battery-holder', { slot1Inserted: true, slot2Inserted: false }),
      mkInst('sw', 'dc-knife-switch', { switchClosed: true }),
      mkInst('rheo', 'dc-rheostat-20', { sliderRatio: 0.02 }),
      mkInst('amm', 'dc-ammeter', {}),
      mkInst('bulb1', 'dc-light-bulb-126', {}),
      mkInst('bulb2', 'dc-light-bulb-126', {}),
    ];
    const archById = new Map([
      ['holder', 'dc-battery-holder'],
      ['sw', 'dc-knife-switch'],
      ['rheo', 'dc-rheostat-20'],
      ['amm', 'dc-ammeter'],
      ['bulb1', 'dc-light-bulb-126'],
      ['bulb2', 'dc-light-bulb-126'],
    ]);
    const wires = [
      w(['holder', 'BAT1_POS'], ['sw', 'SW_RED']),
      w(['sw', 'SW_GREEN'], ['rheo', 'RHEO_IN']),
      w(['rheo', 'RHEO_WIPER'], ['amm', 'AM_06A']),
      w(['amm', 'AM_NEG'], ['bulb1', 'BULB_POS']),
      w(['amm', 'AM_NEG'], ['bulb2', 'BULB_POS']),
      w(['bulb1', 'BULB_NEG'], ['holder', 'BAT1_NEG']),
      w(['bulb2', 'BULB_NEG'], ['holder', 'BAT1_NEG']),
    ];
    return { instances, wires, archById };
  })();
  const rs = solve(series.instances, series.wires, series.archById);
  const rp = solve(parallel.instances, parallel.wires, parallel.archById);
  // Nối tiếp: R = 17 + 0,4 + 0,25 + 0,05 = 17,7 Ω → I ≈ 0,0847 A
  check('B1. Nối tiếp: dòng qua 2 đèn bằng nhau (≈ 0,085 A)', (() => {
    const b1 = rs.deviceStates['bulb1'];
    const b2 = rs.deviceStates['bulb2'];
    return (
      Math.abs((b1?.bulbCurrentA ?? 0) - (b2?.bulbCurrentA ?? 0)) < 0.005 &&
      approx(b1?.bulbCurrentA ?? 0, 0.0847, 0.005)
    );
  })(), `I1=${rs.deviceStates['bulb1']?.bulbCurrentA} I2=${rs.deviceStates['bulb2']?.bulbCurrentA}`);
  check('B2. Nối tiếp: mỗi đèn chỉ nhận một phần điện áp (≈ 0,72 V)', (() => {
    const b1 = rs.deviceStates['bulb1'];
    const b2 = rs.deviceStates['bulb2'];
    return approx(b1?.bulbVoltageV ?? 0, 0.72, 0.05) && approx(b2?.bulbVoltageV ?? 0, 0.72, 0.05);
  })(), `U1=${rs.deviceStates['bulb1']?.bulbVoltageV} U2=${rs.deviceStates['bulb2']?.bulbVoltageV}`);
  check('B3. Nối tiếp: mỗi đèn P ≈ 0,061 W (sáng yếu)', approx(rs.deviceStates['bulb1']?.bulbPowerW ?? 0, 0.061, 0.01), `P1=${rs.deviceStates['bulb1']?.bulbPowerW}`);
  // Song song: R_eq = 4,25 + 0,4 + 0,25 + 0,05 = 4,95 Ω → I_tổng ≈ 0,303 A
  check('B4. Song song: dòng tổng (≈ 0,303 A) gấp ~3,6 lần nối tiếp', approx(rp.totalCurrentA, 0.303, 0.01) && rp.totalCurrentA > rs.totalCurrentA * 3, `I_ss=${rp.totalCurrentA} I_nt=${rs.totalCurrentA}`);
  check('B5. Song song: mỗi đèn nhận gần trọn U nguồn (≈ 1,29 V)', approx(rp.deviceStates['bulb1']?.bulbVoltageV ?? 0, 1.288, 0.05), `U1=${rp.deviceStates['bulb1']?.bulbVoltageV}`);
  check('B6. Song song: mỗi đèn P ≈ 0,195 W (sáng bình thường, mạnh hơn nối tiếp)', approx(rp.deviceStates['bulb1']?.bulbPowerW ?? 0, 0.195, 0.02) && (rp.deviceStates['bulb1']?.bulbPowerW ?? 0) > (rs.deviceStates['bulb1']?.bulbPowerW ?? 0) * 2, `P_ss=${rp.deviceStates['bulb1']?.bulbPowerW} P_nt=${rs.deviceStates['bulb1']?.bulbPowerW}`);
}

// ---------------------------------------------------------------------------
// C. Đoản mạch — D. Vôn kế nối tiếp — E. Sai cực — F. Quá thang đo
// ---------------------------------------------------------------------------
function testFaultCases(): void {
  console.log('C–F. Các trường hợp sai (đoản mạch, TH2, TH4, TH5):');
  // C1. Nối tắt trực tiếp 2 cực 1 khay pin
  {
    const instances = [mkInst('holder', 'dc-battery-holder', { slot1Inserted: true, slot2Inserted: false })];
    const archById = new Map([['holder', 'dc-battery-holder']]);
    const r = solve(instances, [w(['holder', 'BAT1_POS'], ['holder', 'BAT1_NEG'])], archById);
    check('C1. Nối tắt 2 cực pin → đoản mạch, I ≈ 6 A (1,5/0,25)', r.isShortCircuit && approx(r.totalCurrentA, 6.0, 0.1), `I=${r.totalCurrentA}`);
    check('C2. Đoản mạch: điện trở tương đương chỉ còn nội trở pin (≈ 0,05 Ω), dòng lớn (hiện tượng, không lời chẩn đoán)', approx(r.equivalentResistanceOhm, 0.05, 0.02) && r.totalCurrentA > 5, `R=${r.equivalentResistanceOhm} I=${r.totalCurrentA}`);
  }
  // C3. Ampe kế mắc song song với đèn
  {
    const { instances, wires, archById } = standardCircuit2Cell(0.02);
    const parallel = wires.filter((x) => x.toTerminalId !== 'VM_6V' && x.toTerminalId !== 'VM_NEG' && x.fromTerminalId !== 'VM_6V' && x.fromTerminalId !== 'VM_NEG');
    parallel.push(w(['sw', 'SW_GREEN'], ['amm', 'AM_06A']));
    // Bỏ ampe kế khỏi mạch chính: thay dây RHEO_WIPER->AM_06A bằng RHEO_WIPER->BULB_POS
    const reworked = parallel.filter((x) => !(x.fromTerminalId === 'RHEO_WIPER' && x.toTerminalId === 'AM_06A'));
    reworked.push(w(['rheo', 'RHEO_WIPER'], ['bulb', 'BULB_POS']));
    reworked.push(w(['amm', 'AM_NEG'], ['bulb', 'BULB_NEG']));
    const r = solve(instances, reworked, archById);
    check('C3. Ampe kế song song với đèn → đoản mạch (đèn tắt, dòng lớn)', r.isShortCircuit && r.bulbCurrentA < 0.01, `I=${r.totalCurrentA} I_đèn=${r.bulbCurrentA}`);
  }
  // D. Vôn kế nối tiếp
  {
    const instances = [
      mkInst('holder', 'dc-battery-holder', { slot1Inserted: true, slot2Inserted: true }),
      mkInst('sw', 'dc-knife-switch', { switchClosed: true }),
      mkInst('amm', 'dc-ammeter', {}),
      mkInst('bulb', 'dc-light-bulb-126', {}),
      mkInst('volt', 'dc-voltmeter', {}),
    ];
    const archById = new Map([
      ['holder', 'dc-battery-holder'],
      ['sw', 'dc-knife-switch'],
      ['amm', 'dc-ammeter'],
      ['bulb', 'dc-light-bulb-126'],
      ['volt', 'dc-voltmeter'],
    ]);
    const wires = [
      w(['holder', 'BAT1_NEG'], ['holder', 'BAT2_POS']),
      w(['holder', 'BAT1_POS'], ['sw', 'SW_RED']),
      w(['sw', 'SW_GREEN'], ['volt', 'VM_6V']),
      w(['volt', 'VM_NEG'], ['amm', 'AM_06A']),
      w(['amm', 'AM_NEG'], ['bulb', 'BULB_POS']),
      w(['bulb', 'BULB_NEG'], ['holder', 'BAT2_NEG']),
    ];
    const r = solve(instances, wires, archById);
    check('D1. Vôn kế nối tiếp → đèn không sáng (I < 0,01 A)', r.bulbCurrentA < 0.01 && !r.isShortCircuit, `I_đèn=${r.bulbCurrentA}`);
    check('D2. Vôn kế nối tiếp chỉ gần bằng điện áp nguồn (≈ 3 V)', approx(r.voltmeterReadingV, 3.0, 0.1), `U_volt=${r.voltmeterReadingV}`);
    check('D3. Vôn kế nối tiếp: R mạch ≈ 10 kΩ, dòng toàn mạch ≈ 0,0003 A', approx(r.equivalentResistanceOhm, 10000, 500) && r.totalCurrentA < 0.001, `R=${r.equivalentResistanceOhm} I=${r.totalCurrentA}`);
  }
  // E. Sai cực ampe kế + vôn kế
  {
    const { instances, wires, archById } = standardCircuit2Cell(0.35);
    const reversed = wires.map((x) => {
      if (x.fromTerminalId === 'RHEO_WIPER' && x.toTerminalId === 'AM_06A') {
        return w(['rheo', 'RHEO_WIPER'], ['amm', 'AM_NEG']);
      }
      if (x.fromTerminalId === 'AM_NEG' && x.toTerminalId === 'BULB_POS') {
        return w(['amm', 'AM_06A'], ['bulb', 'BULB_POS']);
      }
      return x;
    });
    const r = solve(instances, reversed, archById);
    check('E1. Cắm ngược cực ampe kế → I âm, kim lệch trái vạch 0', r.ammeterReadingA < 0 && (r.ammeterNeedleAngleRad ?? 0) > 0.7, `I=${r.ammeterReadingA} góc=${r.ammeterNeedleAngleRad}`);
  }
  {
    const { instances, wires, archById } = standardCircuit2Cell(0.35);
    const reversed = wires.map((x) => {
      if (x.fromTerminalId === 'BULB_POS' && x.toTerminalId === 'VM_6V') {
        return w(['bulb', 'BULB_POS'], ['volt', 'VM_NEG']);
      }
      if (x.fromTerminalId === 'BULB_NEG' && x.toTerminalId === 'VM_NEG') {
        return w(['bulb', 'BULB_NEG'], ['volt', 'VM_6V']);
      }
      return x;
    });
    const r = solve(instances, reversed, archById);
    check('E2. Cắm ngược cực vôn kế → U âm', r.voltmeterReadingV < 0, `U=${r.voltmeterReadingV}`);
  }
  // F. Quá thang đo 0,6 A (không đoản mạch)
  {
    const instances = [
      mkInst('holder', 'dc-battery-holder', { slot1Inserted: true, slot2Inserted: true }),
      mkInst('sw', 'dc-knife-switch', { switchClosed: true }),
      mkInst('rheo', 'dc-rheostat-20', { sliderRatio: 0.07 }),
      mkInst('amm', 'dc-ammeter', {}),
    ];
    const archById = new Map([
      ['holder', 'dc-battery-holder'],
      ['sw', 'dc-knife-switch'],
      ['rheo', 'dc-rheostat-20'],
      ['amm', 'dc-ammeter'],
    ]);
    const wires = [
      w(['holder', 'BAT1_NEG'], ['holder', 'BAT2_POS']),
      w(['holder', 'BAT1_POS'], ['sw', 'SW_RED']),
      w(['sw', 'SW_GREEN'], ['rheo', 'RHEO_IN']),
      w(['rheo', 'RHEO_WIPER'], ['amm', 'AM_06A']),
      w(['amm', 'AM_NEG'], ['holder', 'BAT2_NEG']),
    ];
    const r = solve(instances, wires, archById);
    // R = 1,4 + 0,5 + 0,05 = 1,95 Ω → I ≈ 1,54 A > 0,6 A nhưng < 2,5 A (không phải đoản mạch)
    check('F1. I ≈ 1,54 A vượt thang 0,6 A (kim kịch khung, không phải đoản mạch)', approx(r.ammeterReadingA, 1.54, 0.05) && r.ammeterReadingA > r.ammeterRangeMaxA && !r.isShortCircuit, `I=${r.ammeterReadingA} thang=${r.ammeterRangeMaxA}`);
  }
  {
    // Cắm cả 2 dây vào 2 cọc dương, bỏ trống cọc âm
    const { instances, wires, archById } = standardCircuit2Cell(0.35);
    const wrong = wires.map((x) => {
      if (x.fromTerminalId === 'AM_NEG' && x.toTerminalId === 'BULB_POS') {
        return w(['amm', 'AM_3A'], ['bulb', 'BULB_POS']);
      }
      return x;
    });
    const r = solve(instances, wrong, archById);
    check('F2. Cắm 2 cọc dương bỏ trống cọc âm → mạch hở, đồng hồ chỉ 0 (học sinh tự thấy)', !r.isCircuitClosed && r.totalCurrentA === 0 && r.ammeterReadingA === 0, `I=${r.totalCurrentA}`);
  }
}

// ---------------------------------------------------------------------------
// G. Đèn cháy — H. Cầu chì — I. Pin yếu — J. Dây đầu rời — K. Biến trở
// ---------------------------------------------------------------------------
function testBurnFuseBatteryLoose(): void {
  console.log('G–K. Đèn cháy, cầu chì, pin yếu, dây rời, biến trở:');
  // G1. Đèn quá công suất → sẽ cháy
  {
    const instances = [
      mkInst('holder', 'dc-battery-holder', { slot1Inserted: true, slot2Inserted: true }),
      mkInst('sw', 'dc-knife-switch', { switchClosed: true }),
      mkInst('rheo', 'dc-rheostat-20', { sliderRatio: 0.02 }),
      mkInst('bulb', 'dc-light-bulb-126', {}),
    ];
    const archById = new Map([
      ['holder', 'dc-battery-holder'],
      ['sw', 'dc-knife-switch'],
      ['rheo', 'dc-rheostat-20'],
      ['bulb', 'dc-light-bulb-126'],
    ]);
    const wires = [
      w(['holder', 'BAT1_NEG'], ['holder', 'BAT2_POS']),
      w(['holder', 'BAT1_POS'], ['sw', 'SW_RED']),
      w(['sw', 'SW_GREEN'], ['rheo', 'RHEO_IN']),
      w(['rheo', 'RHEO_WIPER'], ['bulb', 'BULB_POS']),
      w(['bulb', 'BULB_NEG'], ['holder', 'BAT2_NEG']),
    ];
    const r = solve(instances, wires, archById);
    // R = 8,5 + 0,4 + 0,5 = 9,4 Ω → I ≈ 0,319 A → P ≈ 0,865 W > 0,55 W
    check('G1. 2 pin + biến trở nhỏ nhất → P đèn ≈ 0,87 W > ngưỡng cháy 0,55 W', approx(r.bulbPowerW, 0.865, 0.03) && r.deviceStates['bulb']?.bulbWillBurn === true, `P=${r.bulbPowerW} willBurn=${r.deviceStates['bulb']?.bulbWillBurn}`);
    check('G2. Nhiệt độ dây tóc với P = 0,865 W sau 5 s vượt 1000 °C (cháy)', updateFilamentTemperatureC(25, 0.865, 5) >= DC_FILAMENT_BURN_TEMP_C, `T=${updateFilamentTemperatureC(25, 0.865, 5)}`);
    check('G3. Nhiệt độ dây tóc với P = 0,30 W sau 5 s ≈ 660 °C (chưa cháy)', (() => {
      const t = updateFilamentTemperatureC(25, 0.297, 5);
      return t > 500 && t < DC_FILAMENT_BURN_TEMP_C;
    })(), `T=${updateFilamentTemperatureC(25, 0.297, 5)}`);
    check('G4. Độ sáng theo nhiệt độ: 25 °C → 0; 600 °C → ≈ 1; 1200 °C → 1,5', approx(filamentGlowFromTemperatureC(25), 0) && approx(filamentGlowFromTemperatureC(600), 1, 0.05) && approx(filamentGlowFromTemperatureC(1200), 1.5), `g600=${filamentGlowFromTemperatureC(600)}`);
    check('G5. Dây tóc nguội dần khi tắt điện', updateFilamentTemperatureC(660, 0, 5) < 200, `T=${updateFilamentTemperatureC(660, 0, 5)}`);
  }
  // G6. Đèn đã cháy → mạch hở, báo thay đèn
  {
    const { instances, wires, archById } = standardCircuit2Cell(0.35);
    instances[4].instanceState.bulbBurned = true;
    const r = solve(instances, wires, archById);
    check('G6. Đèn đã cháy → đèn tối hoàn toàn (P = 0, I = 0), chỉ còn dòng rò qua vôn kế (≈ 0,0003 A)', r.bulbBurnedInstanceIds.includes('bulb') && r.bulbPowerW === 0 && r.bulbCurrentA === 0 && r.totalCurrentA < 0.001, `burned=${r.bulbBurnedInstanceIds.join(',')} I=${r.totalCurrentA}`);
  }
  // H. Cầu chì
  {
    const base = standardCircuit2Cell(0.35);
    const fuseInst = mkInst('fuse', 'dc-fuse-1a', {});
    base.instances.push(fuseInst);
    base.archById.set('fuse', 'dc-fuse-1a');
    const withFuse = base.wires.map((x) =>
      x.fromTerminalId === 'RHEO_WIPER' && x.toTerminalId === 'AM_06A'
        ? w(['rheo', 'RHEO_WIPER'], ['fuse', 'FUSE_IN'])
        : x,
    );
    withFuse.push(w(['fuse', 'FUSE_OUT'], ['amm', 'AM_06A']));
    const r = solve(base.instances, withFuse, base.archById);
    check('H1. Cầu chì nối tiếp trong mạch chuẩn: I ≈ 0,187 A, chưa đứt', approx(r.deviceStates['fuse']?.fuseCurrentA ?? 0, 0.187, 0.01) && r.deviceStates['fuse']?.fuseWouldBlow === false, `I_fuse=${r.deviceStates['fuse']?.fuseCurrentA}`);
    const blown = solve(base.instances, withFuse, base.archById);
    void blown;
    const instancesBlown = base.instances.map((i) =>
      i.instanceId === 'fuse' ? mkInst('fuse', 'dc-fuse-1a', { fuseBlown: true }) : i,
    );
    const r2 = solve(instancesBlown, withFuse, base.archById);
    check('H2. Cầu chì đã đứt → mạch hở, đèn tắt (liệt kê cầu chì đứt)', !r2.isCircuitClosed && r2.fuseBlownInstanceIds.includes('fuse') && r2.bulbPowerW === 0, `blown=${r2.fuseBlownInstanceIds.join(',')}`);
  }
  {
    // Dòng lớn qua cầu chì → sẽ đứt
    const instances = [
      mkInst('holder', 'dc-battery-holder', { slot1Inserted: true, slot2Inserted: true }),
      mkInst('sw', 'dc-knife-switch', { switchClosed: true }),
      mkInst('rheo', 'dc-rheostat-20', { sliderRatio: 0.02 }),
      mkInst('fuse', 'dc-fuse-1a', {}),
      mkInst('amm', 'dc-ammeter', {}),
    ];
    const archById = new Map([
      ['holder', 'dc-battery-holder'],
      ['sw', 'dc-knife-switch'],
      ['rheo', 'dc-rheostat-20'],
      ['fuse', 'dc-fuse-1a'],
      ['amm', 'dc-ammeter'],
    ]);
    const wires = [
      w(['holder', 'BAT1_NEG'], ['holder', 'BAT2_POS']),
      w(['holder', 'BAT1_POS'], ['sw', 'SW_RED']),
      w(['sw', 'SW_GREEN'], ['rheo', 'RHEO_IN']),
      w(['rheo', 'RHEO_WIPER'], ['fuse', 'FUSE_IN']),
      w(['fuse', 'FUSE_OUT'], ['amm', 'AM_06A']),
      w(['amm', 'AM_NEG'], ['holder', 'BAT2_NEG']),
    ];
    const r = solve(instances, wires, archById);
    check('H3. Dòng qua cầu chì ≈ 3,09 A > 1 A → sẽ đứt', approx(r.deviceStates['fuse']?.fuseCurrentA ?? 0, 3.09, 0.1) && r.deviceStates['fuse']?.fuseWouldBlow === true, `I_fuse=${r.deviceStates['fuse']?.fuseCurrentA}`);
    check('H4. Tích lũy quá dòng: 0,3 s + 0,3 s = 0,6 s ≥ 0,5 s (đứt)', approx(updateFuseOvercurrentSeconds(updateFuseOvercurrentSeconds(0, 3, 0.3), 3, 0.3), 0.6) && updateFuseOvercurrentSeconds(0, 3, 0.3) === 0.3, `t=${updateFuseOvercurrentSeconds(updateFuseOvercurrentSeconds(0, 3, 0.3), 3, 0.3)}`);
    check('H5. Dòng nhỏ hơn 1 A thì thời gian quá dòng nguội về 0', approx(updateFuseOvercurrentSeconds(0.3, 0.5, 0.3), 0), `t=${updateFuseOvercurrentSeconds(0.3, 0.5, 0.3)}`);
    check('H6. Hằng số trễ đứt cầu chì = 0,5 s', DC_FUSE_BLOW_DELAY_S === 0.5);
  }
  // I. Pin yếu dần
  {
    const low = standardCircuit2Cell(0.35);
    low.instances[0].instanceState.batteryCharge = 0.2;
    const r = solve(low.instances, low.wires, low.archById);
    check('I1. Pin còn 20% → U nguồn = 0,6 V, đèn rất mờ (P ≈ 0,012 W)', approx(r.sourceVoltageV, 0.6, 0.01) && approx(r.bulbPowerW, 0.012, 0.005), `U=${r.sourceVoltageV} P=${r.bulbPowerW}`);
    const dead = standardCircuit2Cell(0.35);
    dead.instances[0].instanceState.batteryCharge = 0;
    const r2 = solve(dead.instances, dead.wires, dead.archById);
    check('I2. Pin hết điện → U nguồn = 0, đèn tắt, đồng hồ chỉ 0', approx(r2.sourceVoltageV, 0, 0.01) && r2.totalCurrentA === 0 && r2.bulbPowerW === 0, `U=${r2.sourceVoltageV}`);
  }
  // J. Dây đầu rời
  {
    const { instances, wires, archById } = standardCircuit2Cell(0.35);
    const withLoose = [...wires, looseWire()];
    const r = solve(instances, withLoose, archById);
    check('J1. Thêm 1 dây rời (2 đầu chưa cắm) không làm đổi mạch chuẩn', approx(r.totalCurrentA, 0.1869, 0.005) && r.isCircuitClosed, `I=${r.totalCurrentA}`);
    const onlyLoose = solve(instances, [looseWire()], archById);
    check('J2. Chỉ có 1 dây rời → mạch hở', !onlyLoose.isCircuitClosed && onlyLoose.totalCurrentA === 0);
    const halfPlugged = wires.filter((x) => !(x.fromTerminalId === 'AM_NEG' && x.toTerminalId === 'BULB_POS'));
    halfPlugged.push({
      id: 'w-half',
      fromInstanceId: 'amm',
      fromTerminalId: 'AM_NEG',
      toInstanceId: null,
      toTerminalId: null,
      looseToPos: [0.1, 0, 0.3],
      colorHex: 0xef4444,
    });
    const r3 = solve(instances, halfPlugged, archById);
    check('J3. Dây chỉ cắm 1 đầu (đầu kia rời) không khép được mạch', !r3.isCircuitClosed && r3.totalCurrentA === 0);
  }
  // K. Biến trở thay đổi mượt, liên tục
  {
    const mk = (slider: number) => {
      const instances = [
        mkInst('holder', 'dc-battery-holder', { slot1Inserted: true, slot2Inserted: true }),
        mkInst('sw', 'dc-knife-switch', { switchClosed: true }),
        mkInst('rheo', 'dc-rheostat-20', { sliderRatio: slider }),
        mkInst('bulb', 'dc-light-bulb-126', {}),
      ];
      const archById = new Map([
        ['holder', 'dc-battery-holder'],
        ['sw', 'dc-knife-switch'],
        ['rheo', 'dc-rheostat-20'],
        ['bulb', 'dc-light-bulb-126'],
      ]);
      const wires = [
        w(['holder', 'BAT1_NEG'], ['holder', 'BAT2_POS']),
        w(['holder', 'BAT1_POS'], ['sw', 'SW_RED']),
        w(['sw', 'SW_GREEN'], ['rheo', 'RHEO_IN']),
        w(['rheo', 'RHEO_WIPER'], ['bulb', 'BULB_POS']),
        w(['bulb', 'BULB_NEG'], ['holder', 'BAT2_NEG']),
      ];
      return solve(instances, wires, archById);
    };
    const r01 = mk(0.1);
    const r05 = mk(0.5);
    const r09 = mk(0.9);
    check('K1. Tăng biến trở → I giảm đơn điệu (0,273 > 0,158 > 0,111 A)', r01.totalCurrentA > r05.totalCurrentA && r05.totalCurrentA > r09.totalCurrentA && approx(r01.totalCurrentA, 0.2727, 0.01) && approx(r09.totalCurrentA, 0.111, 0.01), `I=${r01.totalCurrentA}/${r05.totalCurrentA}/${r09.totalCurrentA}`);
    check('K2. Tăng biến trở → P đèn giảm đơn điệu, đèn mờ dần', r01.bulbPowerW > r05.bulbPowerW && r05.bulbPowerW > r09.bulbPowerW, `P=${r01.bulbPowerW}/${r05.bulbPowerW}/${r09.bulbPowerW}`);
    check('K3. Ngưỡng cháy đèn = 0,55 W (2× định mức 0,27 W)', DC_BULB_BURN_POWER_W === 0.55);
  }
}

// ---------------------------------------------------------------------------
// L. Kim đồng hồ có quán tính
// ---------------------------------------------------------------------------
function testNeedleInertia(): void {
  console.log('L. Kim đồng hồ có quán tính (lò xo – giảm chấn):');
  const step = (angle: number, vel: number, target: number, dt: number) =>
    stepMeterNeedle(angle, vel, target, dt);
  let angle = 0.7;
  let vel = 0;
  let minAngle = angle;
  for (let i = 0; i < 100; i++) {
    const s = step(angle, vel, -0.7, 0.01);
    angle = s.angleRad;
    vel = s.velocityRadPerSec;
    if (angle < minAngle) minAngle = angle;
  }
  check('L1. Kim từ vạch 0 về kịch khung ổn định sau ~1 s (sai số < 0,05 rad)', Math.abs(angle - -0.7) < 0.05, `góc=${angle}`);
  check('L2. Kim dao động nhẹ vượt quá đích rồi mới ổn định (quán tính)', minAngle < -0.7, `góc nhỏ nhất=${minAngle}`);
  let a2 = 0.7;
  let v2 = 0;
  for (let i = 0; i < 40; i++) {
    const s = step(a2, v2, -2, 0.05);
    a2 = s.angleRad;
    v2 = s.velocityRadPerSec;
  }
  check('L3. Kim kẹp ở kịch khung phải (−0,75 rad), không vượt ra ngoài', approx(a2, -0.75, 0.001), `góc=${a2}`);
  let a3 = 0.7;
  let v3 = 0;
  for (let i = 0; i < 40; i++) {
    const s = step(a3, v3, 0.92, 0.05);
    a3 = s.angleRad;
    v3 = s.velocityRadPerSec;
  }
  check('L4. Kim ngược cực đập vào chốt 0, kẹp ở +0,78 rad', approx(a3, 0.78, 0.001), `góc=${a3}`);
}

// ---------------------------------------------------------------------------
// M. Môi trường tự do (đợt bỏ panel mạch điện 2026-12-04): không còn chế
// độ Tự do/Thử thách, không còn panel chẩn đoán — chỉ một môi trường duy
// nhất. Dây điện là món trong catalog, lấy từ danh mục, cắm bằng kéo thả.
// ---------------------------------------------------------------------------
function testFreeEnvironment(): void {
  console.log('M. Môi trường tự do: dây bắp chuối đã xóa khỏi catalog, không chế độ, không panel:');
  const wireAsset = MOCK_EQUIPMENT_ASSETS.find(
    (a) => a.assetId === DC_WIRE_CATALOG_ASSET_ID,
  );
  check(
    'M1. Catalog không còn món dây điện bắp chuối (OL3D-EQP-DC-WIRE-0001 đã xóa vĩnh viễn)',
    wireAsset === undefined,
  );
  check(
    'M2. isDcWireCatalogAsset từ chối món khác và undefined',
    !isDcWireCatalogAsset(
      MOCK_EQUIPMENT_ASSETS.find((a) => a.assetId === 'OL3D-EQP-DC-FUSE-0001'),
    ) && !isDcWireCatalogAsset(undefined),
  );
  const direct = buildDcWireBananaModel();
  const directPlugs: THREE.Object3D[] = [];
  direct.traverse((node) => {
    if (node instanceof THREE.Group && node.userData?.isCircuitPlug) directPlugs.push(node);
  });
  check('M4. buildDcWireBananaModel dựng nhóm dc_wire_banana có 2 đầu giắc kéo được', direct.name === 'dc_wire_banana' && directPlugs.length === 2, `plugs=${directPlugs.length}`);
  const wireNode = NEURAL_DEVICE_NODES.find((n) => n.id === 'dc-wire-banana');
  check(
    'M5. Mạng nơ-ron không còn node dc-wire-banana (đã xóa vĩnh viễn)',
    wireNode === undefined,
  );
  const wireEdges = NEURAL_SYNAPSE_EDGES.filter(
    (e) => e.source === 'dc-wire-banana' || e.target === 'dc-wire-banana',
  );
  check(
    'M6. Không còn cạnh mồ côi gắn tới dc-wire-banana',
    wireEdges.length === 0,
    `edges=${wireEdges.length}`,
  );
  // Môi trường tự do: cùng một mạch, học sinh tự làm — kết quả chỉ là số
  // đo vật lý, không có nhãn trường hợp hay gợi ý sửa nào đi kèm.
  const std = standardCircuit2Cell(0.35);
  const r = solve(std.instances, std.wires, std.archById);
  check(
    'M7. Mạch kín lắp bằng dây catalog: đèn sáng theo công suất, đồng hồ đọc được trên kim thật',
    r.isCircuitClosed && r.bulbPowerW > 0 && r.ammeterReadingA > 0,
    `P=${r.bulbPowerW} I=${r.ammeterReadingA}`,
  );
  const open = standardCircuit2Cell(0.35);
  open.instances[1].instanceState.switchClosed = false;
  const ro = solve(open.instances, open.wires, open.archById);
  check(
    'M8. Mạch hở: đèn tắt, đồng hồ chỉ 0 — học sinh tự phát hiện, app không chỉ lỗi',
    !ro.isCircuitClosed && ro.bulbPowerW === 0 && ro.ammeterReadingA === 0,
  );
}

// ---------------------------------------------------------------------------
// O. Model 3D + catalog (sơ đồ 2D đã bỏ theo panel)
// ---------------------------------------------------------------------------
function testDiagramAndModels(): void {
  console.log('O. Model cầu chì, dây võng, catalog:');
  {
    const fuseGroup = buildDcFuse1AModel();
    check('O1. Model cầu chì có dây chì bên trong ống thủy tinh', fuseGroup.getObjectByName('fuse_element') !== undefined);
    check('O2. Model cầu chì có 2 cọc FUSE_IN / FUSE_OUT', fuseGroup.getObjectByName('terminal_FUSE_IN') !== undefined && fuseGroup.getObjectByName('terminal_FUSE_OUT') !== undefined);
    const fuseIn = fuseGroup.getObjectByName('terminal_FUSE_IN');
    const fuseOut = fuseGroup.getObjectByName('terminal_FUSE_OUT');
    const fuseGlass = fuseGroup.getObjectByName('fuse_glass');
    const baseMesh = fuseGroup.children.find(
      (c): c is THREE.Mesh =>
        c instanceof THREE.Mesh && c.geometry instanceof THREE.BoxGeometry,
    );
    const baseBox = baseMesh ? new THREE.Box3().setFromObject(baseMesh) : null;
    const topMat = Array.isArray(baseMesh?.material)
      ? (baseMesh.material[2] as THREE.MeshStandardMaterial)
      : null;
    const topImg = topMat?.map?.image as { width?: number; height?: number } | undefined;
    check(
      'O2b. Đế nhựa cầu chì rộng thêm ~29% (0.044 m), cụm cọc + ống lùi nửa sau (z < 0), CanvasTexture 1024×512 anisotropy 16',
      !!baseBox &&
        Math.abs(baseBox.max.z - baseBox.min.z - 0.044) < 1e-4 &&
        !!fuseIn &&
        fuseIn.position.z < -0.005 &&
        !!fuseOut &&
        fuseOut.position.z < -0.005 &&
        !!fuseGlass &&
        fuseGlass.position.z < -0.005 &&
        topMat?.map?.anisotropy === 16 &&
        topImg?.width === 1024 &&
        topImg?.height === 512,
      `depth=${baseBox ? (baseBox.max.z - baseBox.min.z).toFixed(4) : 'null'}, aniso=${topMat?.map?.anisotropy}`,
    );
    const fuseAsset = MOCK_EQUIPMENT_ASSETS.find((a) => a.assetId === 'OL3D-EQP-DC-FUSE-0001');
    check('O3. Catalog có cầu chì 1A (OL3D-EQP-DC-FUSE-0001, archetype dc-fuse-1a)', fuseAsset?.geometry.proceduralArchetype === 'dc-fuse-1a' && fuseAsset?.name.vi === 'Cầu chì 1A bảo vệ mạch điện', `arch=${fuseAsset?.geometry.proceduralArchetype}, vi=${fuseAsset?.name.vi}`);
    check('O4. Catalog có đúng 124 mục (111 thiết bị + 13 mẫu vật) và có cầu chì mới', MOCK_EQUIPMENT_ASSETS.length === 124 && MOCK_EQUIPMENT_ASSETS.filter((a) => a.kind === 'equipment').length === 111 && !!fuseAsset, `count=${MOCK_EQUIPMENT_ASSETS.length}`);
    if (fuseAsset) {
      const group = buildProceduralEquipmentGroup(fuseAsset, false);
      check('O5. Catalog → buildProceduralEquipmentGroup dựng đúng model cầu chì', group.getObjectByName('dc_fuse_1a') !== undefined);
    }
  }
  {
    const pStart = new THREE.Vector3(-0.2, 0.03, 0.1);
    const pEnd = new THREE.Vector3(0.2, 0.03, 0.1);
    const wireGroup = build3DBananaWireBetweenPoints('test-wire', pStart, pEnd, 0xef4444, 0.055, {
      looseStart: true,
      looseEnd: true,
    });
    const plugs: THREE.Object3D[] = [];
    wireGroup.traverse((node) => {
      // Chỉ đếm GROUP giắc (pin/vỏ/hit-sphere bên trong chia sẻ cùng
      // userData nên không đếm chúng, tránh đếm trùng).
      if (node instanceof THREE.Group && node.userData?.isCircuitPlug) plugs.push(node);
    });
    check('O6. Dây có 2 đầu giắc kéo được (userData.isCircuitPlug, from/to)', plugs.length === 2 && plugs.some((p) => p.userData.end === 'from') && plugs.some((p) => p.userData.end === 'to'), `plugs=${plugs.length}`);
    const cableHolder: THREE.Mesh[] = [];
    wireGroup.traverse((node) => {
      if (node instanceof THREE.Mesh && node.geometry instanceof THREE.TubeGeometry) cableHolder.push(node);
    });
    const cable = cableHolder[0] ?? null;
    check('O7. Dây có cáp dạng ống (TubeGeometry)', cable !== null);
    if (cable) {
      cable.geometry.computeBoundingBox();
      const bb = cable.geometry.boundingBox!;
      check('O8. Dây võng tự nhiên: điểm thấp nhất chạm gần mặt bàn (< 0,012 m)', bb.min.y < 0.012, `minY=${bb.min.y.toFixed(4)}`);
      check('O9. Dây võng: điểm cao nhất không vồng quá đầu giắc', bb.max.y <= 0.032, `maxY=${bb.max.y.toFixed(4)}`);
    }
    const hotWire = build3DBananaWireBetweenPoints('hot-wire', pStart, pEnd, 0xef4444, 0.055, { currentA: 4.0 });
    const hotCableHolder: THREE.Mesh[] = [];
    hotWire.traverse((node) => {
      if (node instanceof THREE.Mesh && node.geometry instanceof THREE.TubeGeometry) hotCableHolder.push(node);
    });
    const hotCable = hotCableHolder[0] ?? null;
    const hotMat = hotCable?.material as THREE.MeshStandardMaterial | undefined;
    check('O10. Dây có dòng lớn (4 A) thì nóng đỏ (emissive > 0)', (hotMat?.emissiveIntensity ?? 0) > 0.5, `emissive=${hotMat?.emissiveIntensity}`);
  }
}

async function main(): Promise<void> {
  testStandardCircuit();
  testTwoBulbs();
  testFaultCases();
  testBurnFuseBatteryLoose();
  testNeedleInertia();
  testFreeEnvironment();
  testDiagramAndModels();
  console.log(`\ncircuit310: ${checks - failures}/${checks} kiểm tra đạt.`);
  if (failures > 0) {
    console.log(`THẤT BẠI: ${failures} kiểm tra.`);
    process.exitCode = 1;
  } else {
    console.log('Tất cả kiểm tra đều đạt.');
  }
}

void main();
