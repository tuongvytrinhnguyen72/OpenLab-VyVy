/**
 * Test ổ điện âm sàn SINOAMIGO + chuôi đồng hồ ghim được vào ổ.
 * Chạy bằng: npx tsx kiem-thu/o-dien-am-san.test.ts
 * (File này cũng phải sạch khi `npm run lint`.)
 *
 * Quyết của Tran 13:00 +07 ngày 2026-12-04: ổ âm sàn làm lại theo ảnh —
 * nắp inox 120×120 khắc chìm "SINOAMIGO", mở ra khối ổ bật lên với
 * 2 ổ 3 chấu (hàng trên) + 2 ổ 2 chấu (hàng dưới); chuôi điện đen 2 chấu
 * của đồng hồ đo thời gian kéo tới gần thì bắt dính + ghim được vào ổ
 * 2 chấu, đồng hồ có điện chạy được.
 */

import * as THREE from 'three';

// --- Shim DOM tối thiểu cho builder (texture canvas) — chỉ dùng trong test Node. ---
// Ghi lại mọi lần gán fillStyle để test nắp ổ đọc được màu nền vân inox
// (vòng 6: nền phải đủ tối để không nhầm với tờ giấy trắng).
// Đợt sửa 7: ghi thêm font + fillText để khóa chữ SINOAMIGO đủ lớn
// (64 px) ở mặt trên và KHÔNG có chữ ở mặt dưới.
// Đợt sửa 8: ghi thêm fillRect để khóa sọc vân KHÔNG chồng nhau (sọc
// cũ 420 đường chồng, cách 1,22 px → chìm thành xám phẳng khi thu nhỏ).
const recordedFillStyles: string[] = [];
const recordedFonts: string[] = [];
const recordedFillTexts: string[] = [];
const recordedFillRects: Array<{
  x: number;
  y: number;
  w: number;
  h: number;
  fillStyle: string;
}> = [];
let currentFillStyle = '';
function installDomShim(): void {
  const ctxProxy = new Proxy(
    {},
    {
      get(_t, prop) {
        if (prop === 'measureText') return () => ({ width: 42 });
        if (prop === 'canvas') return undefined;
        if (prop === 'fillText') {
          return (text: unknown) => {
            if (typeof text === 'string') recordedFillTexts.push(text);
            return ctxProxy;
          };
        }
        if (prop === 'fillRect') {
          return (x: unknown, y: unknown, w: unknown, h: unknown) => {
            recordedFillRects.push({
              x: Number(x),
              y: Number(y),
              w: Number(w),
              h: Number(h),
              fillStyle: currentFillStyle,
            });
            return ctxProxy;
          };
        }
        return (..._args: unknown[]) => ctxProxy;
      },
      set(_t, prop, value) {
        if (prop === 'fillStyle' && typeof value === 'string') {
          recordedFillStyles.push(value);
          currentFillStyle = value;
        }
        if (prop === 'font' && typeof value === 'string') {
          recordedFonts.push(value);
        }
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
  buildFloorOutletGroup,
  FLOOR_OUTLET_BLOCK_RAISED_Y_M,
  FLOOR_OUTLET_BLOCK_SUNK_Y_M,
  FLOOR_OUTLET_SIZE_M,
  FLOOR_OUTLET_SOCKET_TOP_Y_M,
  FLOOR_OUTLET_SOCKETS,
} from '../src/phong-lab-3d/phong-lab-am-thanh-3d';
import {
  findNearestOutletSocketAtWorldPoint,
  FLOOR_OUTLET_ID,
  FLOOR_OUTLET_MAX_CORD_REACH_M,
  FLOOR_OUTLET_SCENE_INSTANCE,
} from '../src/phong-lab-3d/dong-ho-bam-gio-so-3d';
import {
  SCOPE_POWER_SOCKET_LOCAL,
  scopePowerSocketWorld,
} from '../src/phong-lab-3d/pham-vi-nguon';

let checks = 0;
let failures = 0;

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

function testLayoutConstants(): void {
  check('F1. Nắp ổ âm sàn 120×120 mm', approx(FLOOR_OUTLET_SIZE_M, 0.12), `got ${FLOOR_OUTLET_SIZE_M}`);
  check('F2. Khối ổ mở thì bật lên mặt sàn (y = 0)', approx(FLOOR_OUTLET_BLOCK_RAISED_Y_M, 0));
  check('F3. Khối ổ đóng nắp thì chìm dưới sàn', FLOOR_OUTLET_BLOCK_SUNK_Y_M < 0, `got ${FLOOR_OUTLET_BLOCK_SUNK_Y_M}`);
  check('F4. Mặt trên mô-đun ổ cắm khi mở là y = 0.034', approx(FLOOR_OUTLET_SOCKET_TOP_Y_M, 0.034));
  check(
    'F5. 2 ổ 3 chấu ở hàng trên (z = -0.022), 2 ổ 2 chấu ở hàng dưới (z = +0.022)',
    approx(FLOOR_OUTLET_SOCKETS.threePinLeft.z, -0.022) &&
      approx(FLOOR_OUTLET_SOCKETS.threePinRight.z, -0.022) &&
      approx(FLOOR_OUTLET_SOCKETS.twoPinLeft.z, 0.022) &&
      approx(FLOOR_OUTLET_SOCKETS.twoPinRight.z, 0.022),
  );
  check(
    'F6. 4 cụm ổ xếp đối xứng 2 bên (x = ±0.02)',
    approx(FLOOR_OUTLET_SOCKETS.threePinLeft.x, -0.02) &&
      approx(FLOOR_OUTLET_SOCKETS.threePinRight.x, 0.02) &&
      approx(FLOOR_OUTLET_SOCKETS.twoPinLeft.x, -0.02) &&
      approx(FLOOR_OUTLET_SOCKETS.twoPinRight.x, 0.02),
  );
  check(
    'F7. Điểm ghim phích dao động kí trùng ổ 3 chấu phải (x = 0.02, y = 0.034, z = -0.022)',
    approx(SCOPE_POWER_SOCKET_LOCAL.x, FLOOR_OUTLET_SOCKETS.threePinRight.x) &&
      approx(SCOPE_POWER_SOCKET_LOCAL.y, FLOOR_OUTLET_SOCKET_TOP_Y_M) &&
      approx(SCOPE_POWER_SOCKET_LOCAL.z, FLOOR_OUTLET_SOCKETS.threePinRight.z),
  );
  check('F8. Tầm với dây đồng hồ tới ổ âm sàn là 0.86 m (0.78 + 0.08 dung sai)', approx(FLOOR_OUTLET_MAX_CORD_REACH_M, 0.86));
  check('F9. Id ổ âm sàn là "floor-outlet"', FLOOR_OUTLET_ID === 'floor-outlet');
  check(
    'F10. Instance giả của ổ âm sàn đặt tại (0.3, 0, 0.28), khóa vị trí, có điện',
    FLOOR_OUTLET_SCENE_INSTANCE.assetId === 'floor-outlet' &&
      FLOOR_OUTLET_SCENE_INSTANCE.transform.positionM[0] === 0.3 &&
      FLOOR_OUTLET_SCENE_INSTANCE.transform.positionM[2] === 0.28 &&
      FLOOR_OUTLET_SCENE_INSTANCE.locked === true,
  );
}

function testBuiltGroup(): void {
  const build = buildFloorOutletGroup();
  check('F11. buildFloorOutletGroup: có khối ổ cắm + nắp bản lề', !!build.socketBlock && !!build.lidPivot);
  check(
    'F12. buildFloorOutletGroup: có đúng 2 neo ổ cắm (2 ổ 2 chấu cho chuôi đồng hồ)',
    build.socketAnchors.length === 2,
    `got ${build.socketAnchors.length}`,
  );
  // Neo ổ cắm phải nằm đúng vị trí 2 cụm ổ 2 chấu (x = ±0.02, z = +0.022).
  const anchorLocal = build.socketAnchors.map((a) => ({ x: a.position.x, z: a.position.z }));
  check(
    'F13. 2 neo ổ cắm trùng vị trí 2 ổ 2 chấu trên mô-đun',
    approx(anchorLocal[0].x, FLOOR_OUTLET_SOCKETS.twoPinLeft.x) &&
      approx(anchorLocal[0].z, FLOOR_OUTLET_SOCKETS.twoPinLeft.z) &&
      approx(anchorLocal[1].x, FLOOR_OUTLET_SOCKETS.twoPinRight.x) &&
      approx(anchorLocal[1].z, FLOOR_OUTLET_SOCKETS.twoPinRight.z),
    `got ${JSON.stringify(anchorLocal)}`,
  );
  const runtime = (build.socketBlock.userData as Record<string, unknown>).powerOutletRuntime as
    | { outlet?: { socketAnchors?: unknown[]; getSocketWorldTransform?: unknown } }
    | undefined;
  check(
    'F14. Khối ổ mang sẵn runtime ổ cắm (socketAnchors + getSocketWorldTransform) để hệ bắt dính nhận ra',
    !!runtime && Array.isArray(runtime.outlet?.socketAnchors) && typeof runtime.outlet?.getSocketWorldTransform === 'function',
  );
  check('F15. buildFloorOutletGroup: có phích tĩnh dao động kí + phích ổ nối dài', !!build.plugGroup && !!build.stripPlugGroup);
}

function testPlugSnapping(): void {
  const build = buildFloorOutletGroup();
  build.group.position.set(0.3, 0, 0.28);
  build.group.updateMatrixWorld(true);
  const floorEntry = {
    instanceId: FLOOR_OUTLET_ID,
    group: build.socketBlock,
    instance: FLOOR_OUTLET_SCENE_INSTANCE,
  };
  const emptyOccupied = new Map<string, string>();

  // Điểm kéo chuôi tới ngay trên ổ 2 chấu phải → bắt dính đúng ổ đó.
  const rightSocket = new THREE.Vector3();
  const rightQuat = new THREE.Quaternion();
  const runtime = (build.socketBlock.userData as Record<string, unknown>).powerOutletRuntime as {
    outlet: { getSocketWorldTransform: (i: number, p: THREE.Vector3, q: THREE.Quaternion) => void };
  };
  runtime.outlet.getSocketWorldTransform(1, rightSocket, rightQuat);
  const nearPoint = rightSocket.clone();
  nearPoint.x += 0.02;
  nearPoint.z -= 0.01;
  const snapped = findNearestOutletSocketAtWorldPoint(nearPoint, [floorEntry], emptyOccupied, 'timer-1');
  check(
    'F16. Kéo chuôi tới gần ổ 2 chấu phải: bắt dính vào ổ âm sàn, đúng ổ số 1',
    !!snapped && snapped.outletId === FLOOR_OUTLET_ID && snapped.socketIndex === 1,
    snapped ? `got ${snapped.outletId}:${snapped.socketIndex}` : 'got null',
  );

  // Điểm kéo tới ngay trên ổ 2 chấu trái → bắt dính ổ số 0.
  const leftSocket = new THREE.Vector3();
  runtime.outlet.getSocketWorldTransform(0, leftSocket, rightQuat);
  const snappedLeft = findNearestOutletSocketAtWorldPoint(leftSocket.clone(), [floorEntry], emptyOccupied, 'timer-1');
  check(
    'F17. Kéo chuôi tới gần ổ 2 chấu trái: bắt dính đúng ổ số 0',
    !!snappedLeft && snappedLeft.outletId === FLOOR_OUTLET_ID && snappedLeft.socketIndex === 0,
    snappedLeft ? `got ${snappedLeft.outletId}:${snappedLeft.socketIndex}` : 'got null',
  );

  // Điểm kéo cách xa ổ 0.2 m → không bắt dính.
  const farPoint = rightSocket.clone();
  farPoint.x += 0.2;
  const notSnapped = findNearestOutletSocketAtWorldPoint(farPoint, [floorEntry], emptyOccupied, 'timer-1');
  check('F18. Kéo chuôi cách ổ 0.2 m: không bắt dính', notSnapped === null);

  // Ổ 2 chấu phải đã có đồng hồ khác cắm → bắt dính sang ổ trái còn trống.
  const occupied = new Map<string, string>([[`${FLOOR_OUTLET_ID}:1`, 'timer-khac']]);
  const snappedOther = findNearestOutletSocketAtWorldPoint(nearPoint, [floorEntry], occupied, 'timer-1');
  check(
    'F19. Ổ phải đã có người cắm: bắt dính sang ổ trái còn trống',
    !!snappedOther && snappedOther.socketIndex === 0,
    snappedOther ? `got socket ${snappedOther.socketIndex}` : 'got null',
  );

  // Điểm ghim phích dao động kí (ổ 3 chấu phải) tính theo tọa độ thế giới.
  const scopeWorld = scopePowerSocketWorld(build.group);
  check(
    'F20. Điểm ghim dao động kí trên ổ âm sàn: (0.32, 0.034, 0.258)',
    approx(scopeWorld.x, 0.32) && approx(scopeWorld.y, 0.034) && approx(scopeWorld.z, 0.258),
    `got (${scopeWorld.x.toFixed(3)}, ${scopeWorld.y.toFixed(3)}, ${scopeWorld.z.toFixed(3)})`,
  );
}

function testLidFaces(): void {
  console.log(
    'G. Nắp ổ đọc rõ là tấm kim loại cả khi đóng lẫn khi mở (vòng 6):',
  );
  recordedFillStyles.length = 0;
  recordedFonts.length = 0;
  recordedFillTexts.length = 0;
  recordedFillRects.length = 0;
  const build = buildFloorOutletGroup();
  const lidTop = build.lidPivot.getObjectByName('FloorOutletLidTop') as
    | THREE.Mesh
    | undefined;
  const lidBottom = build.lidPivot.getObjectByName('FloorOutletLidBottom') as
    | THREE.Mesh
    | undefined;
  check(
    'G1. Nắp có cả mặt trên lẫn mặt dưới (mặt dưới lộ ra khi mở nắp)',
    !!lidTop && !!lidBottom,
    `top=${!!lidTop} bottom=${!!lidBottom}`,
  );
  const topMat = lidTop?.material as THREE.MeshStandardMaterial | undefined;
  const bottomMat = lidBottom?.material as
    | THREE.MeshStandardMaterial
    | undefined;
  check(
    'G2. Hai mặt nắp đều có texture vân inox riêng (không phải thép trơn); mặt trên có chữ, mặt dưới chỉ vân',
    !!topMat?.map && !!bottomMat?.map && topMat.map !== bottomMat?.map,
    `topMap=${!!topMat?.map} bottomMap=${!!bottomMat?.map} khác texture=${topMat?.map !== bottomMat?.map}`,
  );
  check(
    'G3. Vật liệu 2 mặt nắp là kim loại nhưng map đọc được (metalness 0,35, roughness 0,42 — vòng 8 hạ từ 0,55 để vân không bị phản xạ át)',
    !!topMat &&
      approx(topMat.metalness, 0.35) &&
      approx(topMat.roughness, 0.42) &&
      !!bottomMat &&
      approx(bottomMat.metalness, 0.35) &&
      approx(bottomMat.roughness, 0.42),
    `top metalness=${topMat?.metalness} bottom metalness=${bottomMat?.metalness}`,
  );
  check(
    'G4. Mặt trên ngửa lên khi đóng (rotation.x ≈ −π/2), mặt dưới úp xuống (rotation.x ≈ +π/2)',
    !!lidTop &&
      approx(lidTop.rotation.x, -Math.PI / 2, 0.001) &&
      !!lidBottom &&
      approx(lidBottom.rotation.x, Math.PI / 2, 0.001),
    `top rot.x=${lidTop?.rotation.x.toFixed(3)} bottom rot.x=${lidBottom?.rotation.x.toFixed(3)}`,
  );
  check(
    'G5. Mặt trên nằm trên hộp nắp (y ≈ +0,0055), mặt dưới nằm dưới hộp (y ≈ −0,0055) — nhô 1,5 mm chống z-fighting (vòng 7)',
    !!lidTop &&
      approx(lidTop.position.y, 0.0055, 0.0001) &&
      !!lidBottom &&
      approx(lidBottom.position.y, -0.0055, 0.0001),
    `top y=${lidTop?.position.y} bottom y=${lidBottom?.position.y}`,
  );
  // Màu nền vân inox: lần fillStyle đầu tiên trong texture là màu nền
  // (fillRect toàn canvas). Độ sáng tương đối phải tối hơn #a8adb5 của
  // vòng 5 (luminance ≈ 0,42) và tối hơn hẳn giấy trắng (≈ 0,9).
  const baseFill = recordedFillStyles[0] ?? '';
  const hex = /^#([0-9a-f]{6})$/i.exec(baseFill);
  // Độ sáng tương đối chuẩn sRGB (giải gamma trước khi lấy trung bình
  // có trọng số): #a8adb5 vòng 5 ≈ 0,42; giấy trắng ≈ 0,9.
  const linearize = (c: number) =>
    c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  let luminance = 1;
  if (hex) {
    const r = linearize(parseInt(hex[1].slice(0, 2), 16) / 255);
    const g = linearize(parseInt(hex[1].slice(2, 4), 16) / 255);
    const b = linearize(parseInt(hex[1].slice(4, 6), 16) / 255);
    luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }
  check(
    'G6. Nền vân inox đủ tối (luminance < 0,40 — tối hơn #a8adb5 vòng 5, không nhầm giấy trắng)',
    hex !== null && luminance < 0.4,
    `màu nền=${baseFill} luminance=${luminance.toFixed(3)}`,
  );
  // Khi mở nắp (bản lề xoay −1,85 rad), mặt dưới ngửa lên trước:
  // pháp tuyến (0,−1,0) xoay thành (0; ~0,28; ~0,96) — hướng lên +
  // về phía camera, nên camera thấy vân kim loại thay vì tấm trơn.
  const bottomNormal = new THREE.Vector3(0, -1, 0).applyEuler(
    new THREE.Euler(-1.85, 0, 0),
  );
  check(
    'G7. Mở nắp thì mặt dưới ngửa lên trước (pháp tuyến y > 0,2 và z > 0,8)',
    bottomNormal.y > 0.2 && bottomNormal.z > 0.8,
    `pháp tuyến=(${bottomNormal.x.toFixed(2)}, ${bottomNormal.y.toFixed(2)}, ${bottomNormal.z.toFixed(2)})`,
  );
  // Đợt sửa 7: mặt vân có polygonOffset để không bị hộp thép trơn
  // che mất (z-fighting, nhất là trên SwiftShader).
  check(
    'G8. Hai mặt vân bật polygonOffset (factor −2) chống z-fighting với hộp nắp',
    !!topMat?.polygonOffset &&
      topMat.polygonOffsetFactor === -2 &&
      !!bottomMat?.polygonOffset &&
      bottomMat.polygonOffsetFactor === -2,
    `top polygonOffset=${topMat?.polygonOffset} factor=${topMat?.polygonOffsetFactor}`,
  );
  // Hit-proxy vô hình 18×18 cm cho nắp (vùng bấm nhỏ ở góc mặc định).
  const lidHitProxy = build.lidPivot.getObjectByName(
    'FloorOutletLidHitProxy',
  ) as THREE.Mesh | undefined;
  const proxyGeo = lidHitProxy?.geometry as
    | THREE.PlaneGeometry
    | undefined;
  check(
    'G9. Có hit-proxy vô hình cho nắp (18×18 cm, trong lidPivot, cờ isFloorOutletLidHitProxy)',
    !!lidHitProxy &&
      lidHitProxy.userData?.isFloorOutletLidHitProxy === true &&
      !!proxyGeo &&
      approx(proxyGeo.parameters.width, 0.18) &&
      approx(proxyGeo.parameters.height, 0.18),
    `proxy=${!!lidHitProxy} cờ=${lidHitProxy?.userData?.isFloorOutletLidHitProxy}`,
  );
  // Chữ SINOAMIGO mặt trên đủ lớn (72 px) để đọc khi phóng to; mặt
  // dưới không vẽ chữ (chỉ 2 lần fillText SINOAMIGO — 1 lớp sáng +
  // 1 lớp tối của mặt trên; mặt dưới vẽ 0 lần).
  check(
    'G10. Chữ SINOAMIGO mặt trên cỡ 72 px (to hơn 64 px vòng 7, đọc được khi phóng to)',
    recordedFonts.some((f) => f.includes('72px')),
    `fonts=[${recordedFonts.join(' | ')}]`,
  );
  check(
    'G11. Chữ SINOAMIGO chỉ vẽ ở mặt trên (đúng 2 lần fillText), mặt dưới không có chữ',
    recordedFillTexts.filter((t) => t === 'SINOAMIGO').length === 2,
    `fillText SINOAMIGO ×${recordedFillTexts.filter((t) => t === 'SINOAMIGO').length}`,
  );
  // Đợt sửa 8: sọc vân KHÔNG chồng nhau — sọc cũ 420 đường chồng
  // (cách 1,22 px, dày 1–3 px) trung bình hóa thành xám phẳng khi thu
  // nhỏ nên nắp đọc như tấm trơn. Sọc mới: mỗi sọc 1 px, bước 4 px
  // (tối 1 px + nền 1 px + sáng 1 px + nền 1 px), 2 texture (trên +
  // dưới) nên mỗi y xuất hiện tối đa 2 lần, các y cách nhau ≥ 2 px.
  const stripeRects = recordedFillRects.filter((r) => r.h === 1 && r.w === 512);
  const stripeCounts = new Map<number, number>();
  for (const r of stripeRects) {
    stripeCounts.set(r.y, (stripeCounts.get(r.y) ?? 0) + 1);
  }
  const stripeYs = [...stripeCounts.keys()].sort((a, b) => a - b);
  let stripeGapOk = true;
  for (let i = 1; i < stripeYs.length; i++) {
    if (stripeYs[i] - stripeYs[i - 1] < 2) stripeGapOk = false;
  }
  const maxPerY = stripeCounts.size > 0 ? Math.max(...stripeCounts.values()) : 0;
  const hasDarkStripe = stripeRects.some((r) =>
    r.fillStyle.includes('28,36,46'),
  );
  const hasLightStripe = stripeRects.some((r) =>
    r.fillStyle.includes('255,255,255'),
  );
  check(
    'G12. Sọc vân inox không chồng nhau (mỗi sọc 1 px, các y cách nhau ≥ 2 px, đủ 2 loại tối/sáng)',
    stripeRects.length >= 200 &&
      maxPerY <= 2 &&
      stripeGapOk &&
      hasDarkStripe &&
      hasLightStripe,
    `sọc 1 px ×${stripeRects.length}, y riêng biệt ×${stripeYs.length}, tối đa/y=${maxPerY}, cách ≥ 2 px=${stripeGapOk}`,
  );
  // Đợt sửa 8 (lỗi phụ vòng 7 — bấm nắp đang dựng đứng không đóng
  // được): proxy FrontSide bị backface-culling khi nắp mở. Hai mặt
  // vân + proxy đều DoubleSide để bấm/vẽ được cả khi nắp mở.
  const proxyMat = lidHitProxy?.material as
    | THREE.MeshBasicMaterial
    | undefined;
  check(
    'G13. Hai mặt vân + hit-proxy là DoubleSide (bấm được nắp đang dựng đứng)',
    topMat?.side === THREE.DoubleSide &&
      bottomMat?.side === THREE.DoubleSide &&
      proxyMat?.side === THREE.DoubleSide,
    `top side=${topMat?.side} bottom side=${bottomMat?.side} proxy side=${proxyMat?.side}`,
  );
}

testLayoutConstants();
testBuiltGroup();
testPlugSnapping();
testLidFaces();

console.log(`\n${checks - failures}/${checks} checks passed, ${failures} failed.`);
if (failures > 0) {
  process.exit(1);
}
