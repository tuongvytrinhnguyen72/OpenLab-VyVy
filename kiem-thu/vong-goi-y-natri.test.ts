/**
 * Test vòng gợi ý gắp natri HỔ PHÁCH quanh miệng lọ natri.
 * Chạy bằng: npx tsx kiem-thu/vong-goi-y-natri.test.ts
 * (File này cũng phải sạch khi `npm run lint`.)
 *
 * Bối cảnh (lỗi Preview vòng 3, 05/12/2026): sau khi kéo kẹp tới sát lọ
 * đã mở nắp, vòng hiện ra quanh THÂN lọ là vòng XANH LƠ (vòng chọn chung
 * nằm bẹp dưới mặt bàn), không phải hổ phách, không ôm miệng lọ — chỉ
 * thấy chấm cam nhỏ ở đầu kẹp. Nguyên nhân: vòng phẳng cũ đặt cao hơn
 * miệng lọ 1 cm (y = 0,1208) lại chỉ nhìn rõ từ trên xuống; nhịp nhấp
 * nháy scale sai trục (x, y, 1) nên không "thở" đúng.
 *
 * Sửa: vòng phẳng hạ về đúng mặt miệng (y = 0,1115) + thêm vòng xuyến 3D
 * 'na_pickup_torus' (torus r = 0,040 m, ống 4,5 mm) ôm quanh miệng lọ ở
 * y = 0,113 — nhìn rõ từ MỌI góc; nhịp scale sửa thành (x, 1, z) cho
 * vòng phẳng và đều cho torus; khi vòng hổ phách hiện thì vòng chọn
 * xanh trên lọ bị ẩn (logic ở vòng lặp render, kiểm chứng bằng Preview).
 *
 * Gồm:
 *  A. Vòng phẳng: đúng miệng lọ, màu hổ phách, ẩn mặc định.
 *  B. Vòng xuyến 3D: ôm miệng lọ (r = 0,040 m > thân lọ), màu hổ phách,
 *     ẩn mặc định.
 *  C. Điều kiện hiện vòng (sodiumPickupRingVisible): nắp mở + (đang kéo
 *     kẹp vào slot / kẹp trống đang chọn / kẹp trống ở gần < 0,175 m);
 *     nắp đóng thì không hiện dù kẹp ở gần.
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
import { buildSodiumBottleModel } from '../src/phong-lab-3d/natri-clo-3d';
import { sodiumPickupRingVisible } from '../src/nghiep-vu/kep-gap-gap-natri';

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

function testFlatRing(): void {
  console.log('A. Vòng phẳng hổ phách ở đúng mặt miệng lọ:');
  const bottle = buildSodiumBottleModel();
  const ring = bottle.getObjectByName('na_pickup_ring');
  const mesh = ring instanceof THREE.Mesh ? ring : null;
  const geo = mesh?.geometry as THREE.RingGeometry | undefined;
  const mat = mesh?.material as THREE.MeshBasicMaterial | undefined;
  check(
    'A1. Có vòng phẳng na_pickup_ring, vành 0,026–0,05 m, màu hổ phách 0xf59e0b',
    geo !== undefined &&
      approx(geo.parameters.innerRadius, 0.026, 0.001) &&
      approx(geo.parameters.outerRadius, 0.05, 0.001) &&
      mat !== undefined &&
      mat.color.getHex() === 0xf59e0b,
    `inner=${geo?.parameters.innerRadius} outer=${geo?.parameters.outerRadius} color=${mat?.color.getHexString()}`,
  );
  check(
    'A2. Vòng phẳng ở đúng mặt miệng lọ (y = 0,1115, miệng lọ 0,11) và ẩn mặc định',
    ring !== undefined &&
      approx(ring.position.y, 0.1115, 0.001) &&
      ring.visible === false,
    `y=${ring?.position.y.toFixed(4)} visible=${ring?.visible}`,
  );
  check(
    'A3. Vòng phẳng không bắt tia bấm (nonPickable) để không chặn bấm lọ',
    ring !== undefined && ring.userData.nonPickable === true,
  );
}

function testTorus(): void {
  console.log('B. Vòng xuyến 3D ôm miệng lọ:');
  const bottle = buildSodiumBottleModel();
  const torus = bottle.getObjectByName('na_pickup_torus');
  const mesh = torus instanceof THREE.Mesh ? torus : null;
  const geo = mesh?.geometry as THREE.TorusGeometry | undefined;
  const mat = mesh?.material as THREE.MeshBasicMaterial | undefined;
  check(
    'B1. Có vòng xuyến na_pickup_torus, r = 0,040 m, ống 4,5 mm, màu hổ phách',
    geo !== undefined &&
      approx(geo.parameters.radius, 0.04, 0.001) &&
      approx(geo.parameters.tube, 0.0045, 0.0005) &&
      mat !== undefined &&
      mat.color.getHex() === 0xf59e0b,
    `r=${geo?.parameters.radius} tube=${geo?.parameters.tube} color=${mat?.color.getHexString()}`,
  );
  check(
    'B2. Vòng xuyến nằm ngang ôm miệng lọ (y = 0,113, xoay π/2) và ẩn mặc định',
    torus !== undefined &&
      approx(torus.position.y, 0.113, 0.001) &&
      approx(torus.rotation.x, Math.PI / 2, 0.001) &&
      torus.visible === false,
    `y=${torus?.position.y.toFixed(4)} rotX=${torus?.rotation.x.toFixed(3)} visible=${torus?.visible}`,
  );
  check(
    'B3. Vòng xuyến rộng hơn thân lọ nên ôm NGOÀI miệng, không chìm trong lọ',
    geo !== undefined && geo.parameters.radius > 0.036,
    `r=${geo?.parameters.radius} (thân lọ ~0,036 m)`,
  );
}

function testVisibilityRule(): void {
  console.log('C. Điều kiện hiện vòng hổ phách:');
  check(
    'C1. Nắp mở + kẹp trống ở gần (< 0,175 m) → hiện vòng',
    sodiumPickupRingVisible({
      capOpen: true,
      draggingHere: false,
      tongsSelectedEmpty: false,
      tongsNear: true,
    }) === true,
  );
  check(
    'C2. Nắp mở + đang kéo kẹp vào đúng slot gắp → hiện vòng',
    sodiumPickupRingVisible({
      capOpen: true,
      draggingHere: true,
      tongsSelectedEmpty: false,
      tongsNear: false,
    }) === true,
  );
  check(
    'C3. Nắp mở + kẹp trống đang được chọn → hiện vòng',
    sodiumPickupRingVisible({
      capOpen: true,
      draggingHere: false,
      tongsSelectedEmpty: true,
      tongsNear: false,
    }) === true,
  );
  check(
    'C4. Nắp ĐÓNG + kẹp ở gần → KHÔNG hiện vòng',
    sodiumPickupRingVisible({
      capOpen: false,
      draggingHere: false,
      tongsSelectedEmpty: false,
      tongsNear: true,
    }) === false,
  );
  check(
    'C5. Nắp mở nhưng kẹp không ở gần/không chọn/không kéo → KHÔNG hiện vòng',
    sodiumPickupRingVisible({
      capOpen: true,
      draggingHere: false,
      tongsSelectedEmpty: false,
      tongsNear: false,
    }) === false,
  );
}

async function main(): Promise<void> {
  testFlatRing();
  testTorus();
  testVisibilityRule();
  console.log(`\nvong-goi-y-natri: ${checks - failures}/${checks} kiểm tra đạt.`);
  if (failures > 0) {
    console.log(`THẤT BẠI: ${failures} kiểm tra.`);
    process.exitCode = 1;
  } else {
    console.log('Tất cả kiểm tra đều đạt.');
  }
}

void main();
