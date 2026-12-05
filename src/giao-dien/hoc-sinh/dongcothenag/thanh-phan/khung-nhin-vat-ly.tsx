import { useEffect, useRef, useState, type MutableRefObject } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  formatHeight,
  formatVelocity,
  type SceneId,
  type SceneParams,
} from '../vat-ly/nang-luong';
import type { SceneController } from '../mo-hinh-3d/tro-giup';
import { createCarBridgeScene } from '../mo-hinh-3d/canh-3d/canh-cau-xe';
import { createParagliderScene } from '../mo-hinh-3d/canh-3d/du-luon';
import { createSatelliteScene } from '../mo-hinh-3d/canh-3d/ve-tinh';

interface PhysicsViewportProps {
  activeScene: SceneId;
  params: SceneParams;
  isPlaying: boolean;
  showAnnotations: boolean;
  livePositionsRef: MutableRefObject<Record<SceneId, number>>;
}

const _proj = new THREE.Vector3();

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export function PhysicsViewport({
  activeScene,
  params,
  isPlaying,
  showAnnotations,
  livePositionsRef,
}: PhysicsViewportProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const heightTagRef = useRef<HTMLDivElement>(null);
  const velocityTagRef = useRef<HTMLDivElement>(null);
  const [webglError, setWebglError] = useState(false);

  // Store reactive props in refs so WebGLRenderer is initialized once and never torn down
  const stateRef = useRef({
    activeScene,
    params,
    isPlaying,
    showAnnotations,
    livePositionsRef,
  });
  stateRef.current = { activeScene, params, isPlaying, showAnnotations, livePositionsRef };

  const sceneSwitchTriggerRef = useRef<((id: SceneId) => void) | null>(null);

  useEffect(() => {
    sceneSwitchTriggerRef.current?.(activeScene);
  }, [activeScene]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    document.documentElement.setAttribute('data-gpu', isSoftwareGl ? 'sw' : 'hw');

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);

    // Master scene & studio environment reflection map
    const scene = new THREE.Scene();
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    // Camera & OrbitControls
    const camera = new THREE.PerspectiveCamera(
      46,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.15,
      420
    );

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.065;
    controls.enablePan = false;
    controls.minDistance = 4.2;
    controls.maxDistance = 68;
    controls.maxPolarAngle = Math.PI * 0.49;

    // Shared 3-point balanced lighting rig reconfigured smoothly per scene
    const hemiLight = new THREE.HemisphereLight(0x87cefa, 0x1d4e6f, 0.95);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xfff5e4, 2.3);
    sunLight.castShadow = !isSoftwareGl;
    sunLight.shadow.mapSize.set(1024, 1024);
    sunLight.shadow.bias = -0.0004;
    sunLight.shadow.normalBias = 0.025;
    sunLight.shadow.camera.near = 2;
    sunLight.shadow.camera.far = 160;
    scene.add(sunLight);

    const rimLight = new THREE.DirectionalLight(0x93c5fd, 0.55);
    rimLight.position.set(-24, 14, -22);
    scene.add(rimLight);

    // Build all 3 scenes upfront so switching is instant & silky-smooth
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const controllers: Record<SceneId, SceneController> = {
      car: createCarBridgeScene(maxAniso),
      paraglider: createParagliderScene(maxAniso),
      satellite: createSatelliteScene(maxAniso),
    };

    (Object.keys(controllers) as SceneId[]).forEach((id) => {
      controllers[id].group.visible = false;
      scene.add(controllers[id].group);
    });

    // Camera smooth transition state (cancelled immediately when user orbits)
    const desiredCamPos = new THREE.Vector3();
    const desiredTarget = new THREE.Vector3();
    let isTransitioningCamera = false;

    const handleControlStart = () => {
      isTransitioningCamera = false;
    };
    controls.addEventListener('start', handleControlStart);

    const applySceneConfig = (id: SceneId, snapCamera: boolean) => {
      (Object.keys(controllers) as SceneId[]).forEach((k) => {
        controllers[k].group.visible = k === id;
      });
      const ctrl = controllers[id];
      scene.background = ctrl.background;
      scene.fog = ctrl.fog;
      scene.environmentIntensity = ctrl.envIntensity;

      sunLight.position.copy(ctrl.sunPosition);
      sunLight.color.setHex(ctrl.sunColor);
      sunLight.intensity = ctrl.sunIntensity;
      const b = ctrl.shadowBounds;
      sunLight.shadow.camera.left = -b;
      sunLight.shadow.camera.right = b;
      sunLight.shadow.camera.top = b;
      sunLight.shadow.camera.bottom = -b;
      sunLight.shadow.camera.updateProjectionMatrix();

      hemiLight.color.setHex(ctrl.hemiSky);
      hemiLight.groundColor.setHex(ctrl.hemiGround);
      hemiLight.intensity = ctrl.hemiIntensity;

      // Allow full 360 polar orbit in deep space (satellite), restrict below water in outdoor scenes
      controls.maxPolarAngle = id === 'satellite' ? Math.PI * 0.92 : Math.PI * 0.485;
      controls.minDistance = id === 'satellite' ? 8.5 : id === 'car' ? 4.2 : 4.5;

      desiredCamPos.copy(ctrl.defaultCameraPos);
      desiredTarget.copy(ctrl.defaultTarget);

      if (snapCamera) {
        camera.position.copy(desiredCamPos);
        controls.target.copy(desiredTarget);
        controls.update();
        isTransitioningCamera = false;
      } else {
        isTransitioningCamera = true;
      }
    };

    applySceneConfig(stateRef.current.activeScene, true);
    sceneSwitchTriggerRef.current = (id: SceneId) => {
      applySceneConfig(id, false);
    };

    // Pre-warm shaders on hardware GPU
    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Resize observer
    const handleResize = () => {
      if (!container) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);

    // Project 3D world anchor to screen-space DOM element using compositor-only transform
    const positionTag = (
      el: HTMLDivElement | null,
      worldPos: THREE.Vector3,
      visible: boolean,
      width: number,
      height: number
    ) => {
      if (!el) return;
      if (!visible) {
        el.style.opacity = '0';
        return;
      }
      _proj.copy(worldPos).project(camera);
      // Hide if behind camera
      if (_proj.z > 1) {
        el.style.opacity = '0';
        return;
      }
      const x = (_proj.x * 0.5 + 0.5) * width;
      const y = (-_proj.y * 0.5 + 0.5) * height;
      const clampedX = Math.max(56, Math.min(width - 56, x));
      const clampedY = Math.max(48, Math.min(height - 76, y));
      el.style.opacity = '1';
      el.style.transform = `translate3d(${clampedX.toFixed(1)}px, ${clampedY.toFixed(1)}px, 0) translate(-50%, -50%)`;
    };

    // Animation loop with software WebGL fenceSync pacing
    let frameId = 0;
    let disposed = false;
    let lastTime = performance.now();
    let elapsedSim = 0;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || typeof gl.fenceSync !== 'function') {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const status = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (status === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      // Chặn dt ở 0,05 s (và chặn giá trị âm nếu đồng hồ nhảy): khi tab chạy nền
      // lâu rồi quay lại, hay một khung hình bị lag, xe không nhảy cóc một bước
      // lớn — phần thời gian thừa bị bỏ, xe chỉ chạy chậm hơn thực tế một chút
      // trong nhịp lag đó. Không dùng dt thô vì dt lớn làm dx = v·dt vọt lên.
      const dt = Math.min(Math.max((now - lastTime) / 1000, 0), 0.05);
      lastTime = now;

      const cur = stateRef.current;
      if (cur.isPlaying) {
        elapsedSim += dt;
      }

      // Smooth exponential damping for camera preset transition
      if (isTransitioningCamera) {
        camera.position.x = THREE.MathUtils.damp(camera.position.x, desiredCamPos.x, 5.2, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, desiredCamPos.y, 5.2, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, desiredCamPos.z, 5.2, dt);
        controls.target.x = THREE.MathUtils.damp(controls.target.x, desiredTarget.x, 5.2, dt);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, desiredTarget.y, 5.2, dt);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, desiredTarget.z, 5.2, dt);

        if (
          camera.position.distanceTo(desiredCamPos) < 0.04 &&
          controls.target.distanceTo(desiredTarget) < 0.04
        ) {
          isTransitioningCamera = false;
        }
      }

      controls.update();

      const ctrl = controllers[cur.activeScene];
      const anchors = ctrl.update(dt, elapsedSim, cur.params, cur.isPlaying, cur.showAnnotations);
      cur.livePositionsRef.current[cur.activeScene] = anchors.currentPosition;

      renderer.render(scene, camera);

      const cw = container.clientWidth;
      const ch = container.clientHeight;
      positionTag(heightTagRef.current, anchors.heightWorldPos, cur.showAnnotations, cw, ch);
      positionTag(velocityTagRef.current, anchors.velocityWorldPos, anchors.showVelocity, cw, ch);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      controls.removeEventListener('start', handleControlStart);
      controls.dispose();
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      (Object.keys(controllers) as SceneId[]).forEach((id) => {
        controllers[id].dispose();
      });
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  if (webglError) {
    return (
      <div className="absolute inset-0 flex items-center justify-center bg-slate-950 p-6 text-center">
        <div className="glass-panel max-w-md rounded-2xl p-6 text-slate-200">
          <h2 className="text-lg font-semibold text-white">Không thể khởi tạo đồ họa 3D WebGL</h2>
          <p className="mt-2 text-sm text-slate-300">
            Trình duyệt hiện tại không hỗ trợ WebGL. Vui lòng bật tăng tốc phần cứng hoặc thử trình duyệt khác.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="absolute inset-0 h-full w-full overflow-hidden">
      {/* Isolated empty mount container for WebGLRenderer canvas */}
      <div ref={mountRef} className="h-full w-full cursor-grab active:cursor-grabbing" />

      {/* Projected 3D crisp Vietnamese HUD labels synced via transform3d */}
      <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
        <div
          ref={heightTagRef}
          style={{ opacity: 0 }}
          className="scene-tag absolute top-0 left-0 flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold text-sky-300 transition-opacity duration-150 whitespace-nowrap"
        >
          <span className="inline-block h-2 w-2 rounded-full bg-sky-400" />
          <span className="font-mono-num">h = {formatHeight(activeScene, params.h)}</span>
        </div>

        <div
          ref={velocityTagRef}
          style={{ opacity: 0 }}
          className="scene-tag absolute top-0 left-0 flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold text-orange-300 transition-opacity duration-150 whitespace-nowrap"
        >
          <span className="inline-block h-2 w-2 rounded-full bg-orange-400" />
          <span className="font-mono-num">v = {formatVelocity(activeScene, params.v)}</span>
        </div>
      </div>
    </div>
  );
}
