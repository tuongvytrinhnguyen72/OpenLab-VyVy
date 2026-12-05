import * as THREE from 'three';
import type { SceneParams } from '../vat-ly/nang-luong';

export interface LabelAnchors {
  heightWorldPos: THREE.Vector3;
  velocityWorldPos: THREE.Vector3;
  showVelocity: boolean;
  currentPosition: number;
}

export interface SceneController {
  group: THREE.Group;
  defaultCameraPos: THREE.Vector3;
  defaultTarget: THREE.Vector3;
  background: THREE.Color;
  fog: THREE.Fog | THREE.FogExp2 | null;
  sunPosition: THREE.Vector3;
  sunColor: number;
  sunIntensity: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  envIntensity: number;
  shadowBounds: number;
  update: (
    dt: number,
    elapsed: number,
    params: SceneParams,
    isPlaying: boolean,
    showAnnotations: boolean
  ) => LabelAnchors;
  dispose: () => void;
}

/**
 * Gradient sky dome mesh for daytime outdoor scenes
 */
export function createSkyDome(topColor: number, horizonColor: number, bottomColor: number): THREE.Mesh {
  const geo = new THREE.SphereGeometry(220, 32, 20);
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTopColor: { value: new THREE.Color(topColor) },
      uHorizonColor: { value: new THREE.Color(horizonColor) },
      uBottomColor: { value: new THREE.Color(bottomColor) },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uTopColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uBottomColor;
      varying vec3 vWorldPos;
      void main() {
        float h = normalize(vWorldPos).y;
        vec3 col;
        if (h >= 0.0) {
          float t = pow(clamp(h, 0.0, 1.0), 0.55);
          col = mix(uHorizonColor, uTopColor, t);
        } else {
          float t = clamp(-h * 3.0, 0.0, 1.0);
          col = mix(uHorizonColor, uBottomColor, t);
        }
        gl_FragColor = vec4(col, 1.0);
      }
    `,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = -10;
  return mesh;
}

/**
 * Animated PBR Water Surface using onBeforeCompile for realistic waves & sunlight shimmer
 */
export interface AnimatedWaterResult {
  mesh: THREE.Mesh;
  update: (elapsed: number) => void;
}

export function createAnimatedWater(options: {
  size: number;
  segments: number;
  color: number;
  deepColor: number;
  waveHeight: number;
  waveScale: number;
}): AnimatedWaterResult {
  const geo = new THREE.PlaneGeometry(options.size, options.size, options.segments, options.segments);
  geo.rotateX(-Math.PI / 2);

  const uniforms = {
    uTime: { value: 0 },
    uWaveHeight: { value: options.waveHeight },
    uWaveScale: { value: options.waveScale },
    uDeepColor: { value: new THREE.Color(options.deepColor) },
  };

  const mat = new THREE.MeshStandardMaterial({
    color: options.color,
    roughness: 0.16,
    metalness: 0.25,
    envMapIntensity: 1.35,
  });

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uWaveHeight = uniforms.uWaveHeight;
    shader.uniforms.uWaveScale = uniforms.uWaveScale;
    shader.uniforms.uDeepColor = uniforms.uDeepColor;

    shader.vertexShader =
      `
      uniform float uTime;
      uniform float uWaveHeight;
      uniform float uWaveScale;
      varying float vWaveElev;
      varying vec2 vWorldXZ;
      ` + shader.vertexShader;

    shader.vertexShader = shader.vertexShader.replace(
      '#include <beginnormal_vertex>',
      `
      #include <beginnormal_vertex>
      float wx = position.x * uWaveScale;
      float wz = position.z * uWaveScale;
      float dWaveX = cos(wx * 1.3 + uTime * 1.6) * 1.3 * uWaveScale * uWaveHeight
                   + cos((wx * 0.7 - wz * 0.9) + uTime * 1.15) * 0.7 * uWaveScale * uWaveHeight * 0.65;
      float dWaveZ = -sin(wz * 1.1 - uTime * 1.35) * 1.1 * uWaveScale * uWaveHeight * 0.75
                   - cos((wx * 0.7 - wz * 0.9) + uTime * 1.15) * 0.9 * uWaveScale * uWaveHeight * 0.65;
      objectNormal = normalize(vec3(-dWaveX, 1.0, -dWaveZ));
      `
    );

    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `
      #include <begin_vertex>
      float w1 = sin(position.x * uWaveScale * 1.3 + uTime * 1.6) * uWaveHeight;
      float w2 = cos(position.z * uWaveScale * 1.1 - uTime * 1.35) * uWaveHeight * 0.75;
      float w3 = sin((position.x * 0.7 - position.z * 0.9) * uWaveScale + uTime * 1.15) * uWaveHeight * 0.65;
      float elev = w1 + w2 + w3;
      transformed.y += elev;
      vWaveElev = elev;
      vWorldXZ = position.xz;
      `
    );

    shader.fragmentShader =
      `
      uniform vec3 uDeepColor;
      uniform float uTime;
      varying float vWaveElev;
      varying vec2 vWorldXZ;
      ` + shader.fragmentShader;

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <color_fragment>',
      `
      #include <color_fragment>
      float crest = smoothstep(-0.18, 0.22, vWaveElev);
      float shimmer = sin(vWorldXZ.x * 0.8 + uTime * 2.1) * cos(vWorldXZ.y * 0.85 - uTime * 1.7);
      diffuseColor.rgb = mix(uDeepColor, diffuseColor.rgb, crest * 0.85 + 0.15);
      diffuseColor.rgb += vec3(0.05, 0.08, 0.1) * max(0.0, shimmer) * crest;
      `
    );
  };

  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;

  return {
    mesh,
    update: (elapsed: number) => {
      uniforms.uTime.value = elapsed;
    },
  };
}

/**
 * Reusable 3D Physics Annotations:
 * - Velocity Vector Arrow (orange-amber)
 * - Height Dimension Guide Line (sky-blue dashed line + end markers + datum ring)
 */
const _dir = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _quat = new THREE.Quaternion();
const _mid = new THREE.Vector3();

export class PhysicsAnnotations {
  public readonly group = new THREE.Group();

  // Velocity vector components
  private readonly velGroup = new THREE.Group();
  private readonly velShaft: THREE.Mesh;
  private readonly velHead: THREE.Mesh;

  // Height line components
  private readonly heightGroup = new THREE.Group();
  private readonly heightLine: THREE.Line;
  private readonly heightPositions: Float32Array;
  private readonly topCap: THREE.Mesh;
  private readonly bottomCap: THREE.Mesh;
  private readonly datumRing: THREE.Mesh;

  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];

  constructor() {
    // 1. Velocity Arrow (Orange #f97316)
    const velMat = new THREE.MeshStandardMaterial({
      color: 0xf97316,
      emissive: 0xea580c,
      emissiveIntensity: 0.45,
      roughness: 0.3,
      metalness: 0.15,
    });
    this.materials.push(velMat);

    const shaftGeo = new THREE.CylinderGeometry(0.075, 0.075, 1, 12);
    shaftGeo.translate(0, 0.5, 0); // Base at Y=0, extends to Y=1
    this.geometries.push(shaftGeo);
    this.velShaft = new THREE.Mesh(shaftGeo, velMat);

    const headGeo = new THREE.ConeGeometry(0.22, 0.55, 16);
    headGeo.translate(0, 0.275, 0);
    this.geometries.push(headGeo);
    this.velHead = new THREE.Mesh(headGeo, velMat);

    this.velGroup.add(this.velShaft, this.velHead);
    this.group.add(this.velGroup);

    // 2. Height Guide Line (Sky Blue #38bdf8)
    this.heightPositions = new Float32Array(6); // 2 points * 3 coords
    const lineGeo = new THREE.BufferGeometry();
    lineGeo.setAttribute('position', new THREE.BufferAttribute(this.heightPositions, 3));
    this.geometries.push(lineGeo);

    const lineMat = new THREE.LineDashedMaterial({
      color: 0x38bdf8,
      dashSize: 0.32,
      gapSize: 0.2,
      transparent: true,
      opacity: 0.95,
    });
    this.materials.push(lineMat);

    this.heightLine = new THREE.Line(lineGeo, lineMat);
    this.heightLine.frustumCulled = false;

    const capMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.55,
      roughness: 0.25,
    });
    this.materials.push(capMat);

    const capGeo = new THREE.ConeGeometry(0.15, 0.36, 12);
    this.geometries.push(capGeo);
    this.topCap = new THREE.Mesh(capGeo, capMat);
    this.bottomCap = new THREE.Mesh(capGeo, capMat);

    const ringGeo = new THREE.RingGeometry(0.45, 0.64, 32);
    ringGeo.rotateX(-Math.PI / 2);
    this.geometries.push(ringGeo);

    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.materials.push(ringMat);
    this.datumRing = new THREE.Mesh(ringGeo, ringMat);

    this.heightGroup.add(this.heightLine, this.topCap, this.bottomCap, this.datumRing);
    this.group.add(this.heightGroup);
  }

  public updateVelocity(
    origin: THREE.Vector3,
    direction: THREE.Vector3,
    length: number,
    visible: boolean,
    outLabelPos: THREE.Vector3
  ): void {
    const active = visible && length > 0.15;
    this.velGroup.visible = active;
    if (!active) {
      outLabelPos.copy(origin);
      return;
    }

    _dir.copy(direction).normalize();
    _quat.setFromUnitVectors(_up, _dir);

    this.velGroup.position.copy(origin);
    this.velGroup.quaternion.copy(_quat);

    const headLen = 0.55;
    const shaftLen = Math.max(0.25, length - headLen);
    this.velShaft.scale.set(1, shaftLen, 1);
    this.velHead.position.set(0, shaftLen, 0);

    // Label sits cleanly slightly above the midpoint/tip of arrow
    outLabelPos.copy(origin).addScaledVector(_dir, shaftLen + headLen * 0.65);
    outLabelPos.y += 0.45;
  }

  public updateHeight(
    bottom: THREE.Vector3,
    top: THREE.Vector3,
    visible: boolean,
    showDatumRing: boolean,
    outLabelPos: THREE.Vector3
  ): void {
    this.heightGroup.visible = visible;
    if (!visible) {
      outLabelPos.copy(top);
      return;
    }

    const dist = bottom.distanceTo(top);
    if (dist < 0.05) {
      this.heightGroup.visible = false;
      return;
    }

    this.heightPositions[0] = bottom.x;
    this.heightPositions[1] = bottom.y;
    this.heightPositions[2] = bottom.z;
    this.heightPositions[3] = top.x;
    this.heightPositions[4] = top.y;
    this.heightPositions[5] = top.z;

    const posAttr = this.heightLine.geometry.getAttribute('position') as THREE.BufferAttribute;
    posAttr.needsUpdate = true;
    this.heightLine.computeLineDistances();

    _dir.subVectors(top, bottom).normalize();
    _quat.setFromUnitVectors(_up, _dir);

    this.topCap.position.copy(top).addScaledVector(_dir, -0.18);
    this.topCap.quaternion.copy(_quat);

    this.bottomCap.position.copy(bottom).addScaledVector(_dir, 0.18);
    this.bottomCap.quaternion.setFromUnitVectors(_up, _dir.clone().negate());

    this.datumRing.visible = showDatumRing;
    if (showDatumRing) {
      this.datumRing.position.copy(bottom);
      this.datumRing.position.y += 0.06;
    }

    _mid.lerpVectors(bottom, top, 0.5);
    outLabelPos.copy(_mid);
  }

  public dispose(): void {
    this.geometries.forEach((g) => g.dispose());
    this.materials.forEach((m) => m.dispose());
  }
}

/**
 * Helper to recursively dispose all geometries & materials in a THREE.Group
 */
export function disposeHierarchy(root: THREE.Object3D): void {
  const disposedGeos = new Set<THREE.BufferGeometry>();
  const disposedMats = new Set<THREE.Material>();

  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh || obj instanceof THREE.Line || obj instanceof THREE.Points) {
      if (obj.geometry && !disposedGeos.has(obj.geometry)) {
        obj.geometry.dispose();
        disposedGeos.add(obj.geometry);
      }
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      mats.forEach((mat) => {
        if (mat && !disposedMats.has(mat)) {
          disposedMats.add(mat);
          // Dispose any textures attached to material
          const mAny = mat as unknown as Record<string, unknown>;
          for (const key of ['map', 'roughnessMap', 'metalnessMap', 'normalMap', 'bumpMap', 'emissiveMap', 'alphaMap']) {
            const tex = mAny[key];
            if (tex instanceof THREE.Texture) {
              tex.dispose();
            }
          }
          mat.dispose();
        }
      });
    }
  });
}
