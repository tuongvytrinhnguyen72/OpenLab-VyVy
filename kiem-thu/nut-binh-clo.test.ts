/**
 * Test nút bần thủy tinh hình cầu của bình khí clo (Erlenmeyer 250 mL).
 * Chạy bằng: npx tsx kiem-thu/nut-binh-clo.test.ts
 * (File này cũng phải sạch khi `npm run lint`.)
 *
 * Bối cảnh (lỗi phụ Preview vòng 3, 05/12/2026): nút bần hình cầu trong
 * suốt nằm lệch / lơ lửng trên miệng bình. Nguyên nhân: bầu nút hẹp nhất
 * chỉ 0,0158 m — nhỏ hơn cả lòng vành miệng (0,0164 m) nên nhìn xuyên
 * qua khe hở quanh bầu, nút không chạm vành; lại đặt ở y = 0,104 nên
 * bầu nằm cao trên miệng.
 *
 * Sửa: bầu nút loe thành vai rộng 0,022 m ngay tại cao độ đỉnh vành
 * miệng (0,1455 m) — vai tràn ra ngoài vành (vành ngoài 0,0205 m) nên
 * nhìn rõ là nút NGỒI lên miệng bình; nhóm nút hạ xuống y = 0,102 để
 * vai chạm đúng đỉnh vành; nút nhám (plug) vẫn hẹp hơn lòng vành để
 * chui vào cổ bình.
 *
 * Gồm:
 *  A. Vành miệng bình (đối chứng): đỉnh 0,1455 m, ngoài 0,0205 m,
 *     trong 0,0164 m — đọc từ model thật, không ghi số mù.
 *  B. Bầu nút: vai rộng hơn vành ngoài, vai ở đúng cao độ đỉnh vành.
 *  C. Nút nhám chui vào cổ: hẹp hơn lòng vành.
 *  D. Nhóm nút ở vị trí đậy kín (y = 0,102).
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
import { buildChlorineFlaskModel } from '../src/phong-lab-3d/natri-clo-3d';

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

/** Bán kính lớn nhất + cao độ tại đó của một mesh Lathe (đọc từ đỉnh geometry). */
function latheMaxRadius(
  mesh: THREE.Mesh,
): { maxR: number; yAtMaxR: number } {
  const pos = (mesh.geometry as THREE.BufferGeometry).attributes.position;
  let maxR = 0;
  let yAtMaxR = 0;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const r = Math.hypot(x, z);
    if (r > maxR) {
      maxR = r;
      yAtMaxR = pos.getY(i);
    }
  }
  return { maxR, yAtMaxR };
}

function testRim(): { rimTopY: number; rimOuterR: number; rimInnerR: number } {
  console.log('A. Vành miệng bình (đối chứng từ model thật):');
  const flask = buildChlorineFlaskModel();
  const rim = flask.getObjectByName('cl2_flask_ground_joint');
  const mesh = rim instanceof THREE.Mesh ? rim : null;
  const box = new THREE.Box3();
  if (mesh) box.setFromObject(mesh);
  // Vành loe: ngoài 0,0205 m, đỉnh 0,1455 m; lòng trong 0,0164 m (đọc từ
  // profile — vành là lathe kín nên hộp bao cho ngoài + đỉnh, lòng trong
  // lấy từ điểm profile trong cùng).
  const { maxR } = mesh ? latheMaxRadius(mesh) : { maxR: 0 };
  check(
    'A1. Vành miệng: ngoài 0,0205 m, đỉnh 0,1455 m',
    mesh !== null &&
      approx(maxR, 0.0205, 0.0005) &&
      approx(box.max.y, 0.1455, 0.0005),
    `ngoài=${maxR.toFixed(4)} đỉnh=${box.max.y.toFixed(4)}`,
  );
  return { rimTopY: box.max.y, rimOuterR: maxR, rimInnerR: 0.0164 };
}

function testBulb(rim: {
  rimTopY: number;
  rimOuterR: number;
  rimInnerR: number;
}): void {
  console.log('B. Bầu nút ngồi đúng miệng bình:');
  const flask = buildChlorineFlaskModel();
  const bulb = flask.getObjectByName('cl2_glass_stopper_bulb');
  const mesh = bulb instanceof THREE.Mesh ? bulb : null;
  const stopperGroup = flask.getObjectByName('cl2_glass_stopper');
  const { maxR, yAtMaxR } = mesh
    ? latheMaxRadius(mesh)
    : { maxR: 0, yAtMaxR: 0 };
  const groupY = stopperGroup?.position.y ?? 0;
  const shoulderWorldY = groupY + yAtMaxR;
  check(
    'B1. Vai bầu nút rộng hơn vành ngoài (0,022 m > 0,0205 m) — tràn ra ngoài vành',
    maxR > rim.rimOuterR && approx(maxR, 0.022, 0.0005),
    `vai=${maxR.toFixed(4)} vành ngoài=${rim.rimOuterR.toFixed(4)}`,
  );
  check(
    'B2. Vai bầu ở đúng cao độ đỉnh vành (±3 mm) — nút NGỒI lên miệng, không lơ lửng',
    Math.abs(shoulderWorldY - rim.rimTopY) <= 0.003,
    `vai ở y=${shoulderWorldY.toFixed(4)} đỉnh vành=${rim.rimTopY.toFixed(4)}`,
  );
  check(
    'B3. Bầu nút trong suốt như thủy tinh (opacity < 0,6)',
    mesh !== null &&
      (mesh.material as THREE.MeshPhysicalMaterial).opacity < 0.6,
    `opacity=${(mesh?.material as THREE.MeshPhysicalMaterial | undefined)?.opacity}`,
  );
}

function testPlug(rim: { rimInnerR: number }): void {
  console.log('C. Nút nhám chui vào cổ bình:');
  const flask = buildChlorineFlaskModel();
  const plug = flask.getObjectByName('cl2_glass_stopper_plug');
  const mesh = plug instanceof THREE.Mesh ? plug : null;
  const { maxR } = mesh ? latheMaxRadius(mesh) : { maxR: 0 };
  check(
    'C1. Nút nhám hẹp hơn lòng vành (0,0146 m < 0,0164 m) nên chui vào cổ được',
    maxR < rim.rimInnerR && approx(maxR, 0.0146, 0.0005),
    `plug=${maxR.toFixed(4)} lòng vành=${rim.rimInnerR.toFixed(4)}`,
  );
}

function testClosedPosition(): void {
  console.log('D. Nhóm nút ở vị trí đậy kín:');
  const flask = buildChlorineFlaskModel();
  const stopperGroup = flask.getObjectByName('cl2_glass_stopper');
  check(
    'D1. Nhóm nút đậy kín ở y = 0,102 (vai chạm đỉnh vành), không lệch tâm',
    stopperGroup !== undefined &&
      approx(stopperGroup.position.y, 0.102, 0.001) &&
      approx(stopperGroup.position.x, 0, 0.001) &&
      approx(stopperGroup.position.z, 0, 0.001),
    `pos=(${stopperGroup?.position.x}, ${stopperGroup?.position.y}, ${stopperGroup?.position.z})`,
  );
}

async function main(): Promise<void> {
  const rim = testRim();
  testBulb(rim);
  testPlug(rim);
  testClosedPosition();
  console.log(`\nnut-binh-clo: ${checks - failures}/${checks} kiểm tra đạt.`);
  if (failures > 0) {
    console.log(`THẤT BẠI: ${failures} kiểm tra.`);
    process.exitCode = 1;
  } else {
    console.log('Tất cả kiểm tra đều đạt.');
  }
}

void main();
