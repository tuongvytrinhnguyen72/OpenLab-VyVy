/**
 * GasSyringe3D.ts — Xi-lanh thu khí 100 mL (Gas Syringe) cho đợt
 * TÁI SỬ DỤNG SẢN PHẨM (Q9 — Tran quyết làm dụng cụ thu khí H₂/CO₂).
 *
 * Cấu tạo (theo xi-lanh thủy tinh PTN thật):
 *  - Thân xi-lanh thủy tinh Borosilicate trong suốt, nằm ngang, dài
 *    ~13 cm, Ø 30 mm, vạch chia 10 mL (10 vạch).
 *  - Pít-tông trượt bên trong: đầu bịt cao su + cán pít-tông thò ra
 *    đầu +X; vị trí pít-tông theo thể tích khí đã thu (0 mL = đẩy
 *    sát vào trong, 100 mL = kéo ra hết cỡ).
 *  - Đầu nối nhỏ ở đầu -X để gắn vào miệng bình đang sinh khí.
 * Trạng thái đọc từ SceneInstance.instanceState: gasSyringeGasType
 * ('h2' | 'co2' | 'none'), gasSyringeGasMl (0..100).
 */
import * as THREE from 'three';
import type { SceneInstance } from '../../nghiep-vu/kieu-du-lieu';

export const GAS_SYRINGE_MAX_ML = 100;

const GLASS_MAT = (): THREE.MeshPhysicalMaterial =>
  new THREE.MeshPhysicalMaterial({
    color: 0xd6e9f8,
    transparent: true,
    opacity: 0.32,
    roughness: 0.04,
    metalness: 0.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    reflectivity: 1.0,
    envMapIntensity: 1.8,
    ior: 1.52,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

export function buildGasSyringeModel(): THREE.Group {
  const root = new THREE.Group();
  root.name = 'gas-syringe';

  const glass = GLASS_MAT();

  // Thân xi-lanh: ống thủy tinh nằm ngang theo trục X (dài 0,11 m).
  const barrelGeo = new THREE.CylinderGeometry(0.015, 0.015, 0.11, 28);
  barrelGeo.rotateZ(Math.PI / 2);
  const barrel = new THREE.Mesh(barrelGeo, glass);
  barrel.name = 'syringe_barrel';
  barrel.position.set(0, 0.015, 0);
  barrel.castShadow = true;
  barrel.renderOrder = 10;
  root.add(barrel);

  // Vành miệng ở đầu +X (nơi pít-tông đi ra).
  const rimGeo = new THREE.TorusGeometry(0.015, 0.0018, 8, 28);
  const rim = new THREE.Mesh(
    rimGeo,
    new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.35, metalness: 0.6 }),
  );
  rim.position.set(0.055, 0.015, 0);
  rim.rotation.y = Math.PI / 2;
  root.add(rim);

  // Vạch chia 10 mL trên thân (10 vạch, vạch 50 và 100 dài hơn).
  const markMat = new THREE.MeshBasicMaterial({ color: 0x334155, transparent: true, opacity: 0.7 });
  for (let i = 0; i <= 10; i++) {
    const long = i === 5 || i === 10;
    const markGeo = new THREE.TorusGeometry(0.0152, long ? 0.0007 : 0.00045, 6, 28, Math.PI * 0.9);
    const mark = new THREE.Mesh(markGeo, markMat);
    mark.position.set(-0.05 + i * 0.01, 0.015, 0);
    mark.rotation.y = Math.PI / 2;
    mark.rotation.x = -0.45;
    root.add(mark);
  }

  // Đầu nối nhỏ ở đầu -X (gắn vào miệng bình sinh khí).
  const tipGeo = new THREE.CylinderGeometry(0.004, 0.003, 0.02, 16);
  tipGeo.rotateZ(Math.PI / 2);
  const tip = new THREE.Mesh(
    tipGeo,
    new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.4, metalness: 0.4 }),
  );
  tip.name = 'syringe_tip';
  tip.position.set(-0.065, 0.015, 0);
  tip.castShadow = true;
  root.add(tip);

  // Pít-tông: đầu bịt cao su (đĩa) + cán + tay cầm; trượt theo mL khí.
  const plunger = new THREE.Group();
  plunger.name = 'gas_syringe_plunger';
  const sealGeo = new THREE.CylinderGeometry(0.0135, 0.0135, 0.006, 28);
  sealGeo.rotateZ(Math.PI / 2);
  const seal = new THREE.Mesh(
    sealGeo,
    new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.9 }),
  );
  seal.position.set(0, 0, 0);
  plunger.add(seal);
  const rodGeo = new THREE.CylinderGeometry(0.0035, 0.0035, 0.075, 12);
  rodGeo.rotateZ(Math.PI / 2);
  const rod = new THREE.Mesh(
    rodGeo,
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.35, metalness: 0.3 }),
  );
  rod.position.set(0.04, 0, 0);
  plunger.add(rod);
  const handleGeo = new THREE.CylinderGeometry(0.011, 0.011, 0.004, 20);
  handleGeo.rotateZ(Math.PI / 2);
  const handle = new THREE.Mesh(
    handleGeo,
    new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.5, metalness: 0.4 }),
  );
  handle.position.set(0.079, 0, 0);
  plunger.add(handle);
  plunger.position.set(-0.048, 0.015, 0);
  root.add(plunger);

  return root;
}

/** Đồng bộ vị trí pít-tông theo thể tích khí đã thu (gọi khi state đổi). */
export function applyGasSyringeState(
  instanceRoot: THREE.Object3D,
  instance: SceneInstance,
): void {
  const plunger = instanceRoot.getObjectByName('gas_syringe_plunger');
  if (!plunger) return;
  const ml = THREE.MathUtils.clamp(instance.instanceState.gasSyringeGasMl ?? 0, 0, GAS_SYRINGE_MAX_ML);
  // 0 mL: pít-tông đẩy sát vào trong (x = -0,048); 100 mL: kéo ra hết
  // cỡ (x = +0,052) — mỗi 10 mL = 1 cm.
  plunger.position.x = -0.048 + (ml / GAS_SYRINGE_MAX_ML) * 0.1;
}
