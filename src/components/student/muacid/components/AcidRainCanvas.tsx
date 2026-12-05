import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  buildForest,
  buildIndustrialComplex,
  buildMonumentAndBridge,
  buildSkyAndClouds,
} from '../scene/models';
import { buildParticleSystems } from '../scene/particles';
import { buildTerrainAndWater } from '../scene/terrain';
import { createProceduralTextures } from '../scene/textures';
import {
  CAMERA_PRESETS,
  CameraPresetId,
  LABEL_ANCHORS,
  SimulationTelemetry,
} from '../types/simulation';

interface AcidRainCanvasProps {
  emissionLevel: number; // 0..100
  timeSpeed: number; // 0.5..3
  isPlaying: boolean;
  showLabels: boolean;
  cameraPreset: CameraPresetId;
  cameraTriggerId: number;
  resetTriggerId: number;
  onTelemetry: (telemetry: SimulationTelemetry) => void;
}

const _projVec = new THREE.Vector3();
const _skyZenithClean = new THREE.Color('#2080df');
const _skyZenithStorm = new THREE.Color('#3b4e66');
const _skyHorizonClean = new THREE.Color('#bce4ff');
const _skyHorizonStorm = new THREE.Color('#8093a8');
const _zenithCurrent = new THREE.Color();
const _horizonCurrent = new THREE.Color();

export const AcidRainCanvas: React.FC<AcidRainCanvasProps> = ({
  emissionLevel,
  timeSpeed,
  isPlaying,
  showLabels,
  cameraPreset,
  cameraTriggerId,
  resetTriggerId,
  onTelemetry,
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const labelRefs = useRef<Record<string, HTMLDivElement | null>>({});

  // Mutable simulation bridge refs so React state updates never recreate the WebGL scene
  const controlStateRef = useRef({
    emissionLevel,
    timeSpeed,
    isPlaying,
    showLabels,
  });
  controlStateRef.current = { emissionLevel, timeSpeed, isPlaying, showLabels };

  const onTelemetryRef = useRef(onTelemetry);
  onTelemetryRef.current = onTelemetry;

  const cameraTransitionRef = useRef<{
    active: boolean;
    position: THREE.Vector3;
    target: THREE.Vector3;
  }>({
    active: false,
    position: new THREE.Vector3(...CAMERA_PRESETS.overview.position),
    target: new THREE.Vector3(...CAMERA_PRESETS.overview.target),
  });

  const simAccumulatorRef = useRef({
    cloudAcidity: 0.52,
    damageLevel: 0.08,
    lakeAcidification: 0.06,
    rainPh: 4.3,
    lakePh: 6.7,
  });

  // Trigger camera preset transition when requested
  useEffect(() => {
    const preset = CAMERA_PRESETS[cameraPreset];
    cameraTransitionRef.current.position.set(...preset.position);
    cameraTransitionRef.current.target.set(...preset.target);
    cameraTransitionRef.current.active = true;
  }, [cameraPreset, cameraTriggerId]);

  // Reset accumulated environmental damage immediately on Reset
  useEffect(() => {
    if (resetTriggerId === 0) return;
    simAccumulatorRef.current = {
      cloudAcidity: 0,
      damageLevel: 0,
      lakeAcidification: 0,
      rainPh: 6.2,
      lakePh: 7.0,
    };
    onTelemetryRef.current({
      rainPh: 6.2,
      lakePh: 7.0,
      cloudAcidity: 0,
      damageLevel: 0,
      activeStage: 1,
    });
  }, [resetTriggerId]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    // 1. Software WebGL probe (rendering cost only, never changes scene content)
    const isSoftwareGl = (() => {
      try {
        const probeCanvas = document.createElement('canvas');
        const gl = probeCanvas.getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return false;
      }
    })();

    // 2. Renderer Setup (crisp tone mapping & retina pixel ratio on GPUs)
    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.04;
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

    // 3. Scene, Distant Horizon Fog (zero haze over hero diorama!), & Gradient Sky Dome
    const scene = new THREE.Scene();
    scene.background = _skyHorizonClean.clone();
    // Linear horizon fog starting at 48m keeps the entire main diorama (10-42m) 100% razor-sharp
    scene.fog = new THREE.Fog('#bce4ff', 48, 120);

    const skyDomeGeo = new THREE.SphereGeometry(148, 32, 20);
    const skyDomeMat = new THREE.ShaderMaterial({
      uniforms: {
        uTopColor: { value: _skyZenithClean.clone() },
        uHorizonColor: { value: _skyHorizonClean.clone() },
      },
      vertexShader: `
        varying vec3 vWorldPosition;
        void main() {
          vec4 worldPos = modelMatrix * vec4(position, 1.0);
          vWorldPosition = worldPos.xyz;
          gl_Position = projectionMatrix * viewMatrix * worldPos;
        }
      `,
      fragmentShader: `
        uniform vec3 uTopColor;
        uniform vec3 uHorizonColor;
        varying vec3 vWorldPosition;
        void main() {
          float h = normalize(vWorldPosition).y;
          float t = pow(clamp(h, 0.0, 1.0), 0.58);
          vec3 col = mix(uHorizonColor, uTopColor, t);
          gl_FragColor = vec4(col, 1.0);
        }
      `,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    });
    const skyDome = new THREE.Mesh(skyDomeGeo, skyDomeMat);
    scene.add(skyDome);

    const camera = new THREE.PerspectiveCamera(
      44,
      container.clientWidth / Math.max(1, container.clientHeight),
      0.2,
      260
    );
    camera.position.set(...CAMERA_PRESETS.overview.position);

    // 4. Studio Environment Map (RoomEnvironment via PMREM, balanced so matte surfaces stay vivid)
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    scene.environmentIntensity = 0.48;
    pmremGenerator.dispose();

    // 5. Crisp High-Contrast Three-Point Warm/Cool Lighting Rig
    const hemiLight = new THREE.HemisphereLight('#9cd8ff', '#3a4f2d', 0.72);
    hemiLight.position.set(0, 32, 0);
    scene.add(hemiLight);

    const sunKeyLight = new THREE.DirectionalLight('#fff6e0', 2.45);
    sunKeyLight.position.set(16, 22, 10);
    sunKeyLight.castShadow = !isSoftwareGl;
    sunKeyLight.shadow.mapSize.width = 2048;
    sunKeyLight.shadow.mapSize.height = 2048;
    sunKeyLight.shadow.camera.near = 2;
    sunKeyLight.shadow.camera.far = 58;
    const d = 17.5;
    sunKeyLight.shadow.camera.left = -d;
    sunKeyLight.shadow.camera.right = d;
    sunKeyLight.shadow.camera.top = d;
    sunKeyLight.shadow.camera.bottom = -d;
    sunKeyLight.shadow.radius = 1.15;
    sunKeyLight.shadow.bias = -0.0004;
    sunKeyLight.shadow.normalBias = 0.018;
    scene.add(sunKeyLight);

    const rimLight = new THREE.DirectionalLight('#7dd3fc', 0.82);
    rimLight.position.set(-14, 12, -16);
    scene.add(rimLight);

    // 6. OrbitControls (smooth damping on GPU; disabled on SoftwareGL; user drag cancels preset lerp)
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.minDistance = 6.5;
    controls.maxDistance = 42;
    controls.minPolarAngle = 0.18;
    controls.maxPolarAngle = Math.PI / 2 - 0.06;
    controls.target.set(...CAMERA_PRESETS.overview.target);
    controls.update();

    const cancelTransition = () => {
      cameraTransitionRef.current.active = false;
    };
    controls.addEventListener('start', cancelTransition);

    // 7. Build Procedural Scene Modules
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const textures = createProceduralTextures(maxAniso);
    const terrainRig = buildTerrainAndWater(textures);
    const industrialRig = buildIndustrialComplex(textures);
    const forestRig = buildForest(textures);
    const structuresRig = buildMonumentAndBridge(textures);
    const skyRig = buildSkyAndClouds(textures);
    const particleRig = buildParticleSystems(
      industrialRig.chimneyTips,
      industrialRig.coolingTowerTip,
      textures
    );

    scene.add(
      terrainRig.group,
      industrialRig.group,
      forestRig.group,
      structuresRig.group,
      skyRig.group,
      particleRig.group
    );

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // 8. Resize Handler
    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth;
      const h = Math.max(1, container.clientHeight);
      if (w === 0 || h === 0) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    };
    window.addEventListener('resize', handleResize);
    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);

    // 9. Animation Loop with Software-WebGL afterDraw Pacing
    let frameId = 0;
    let disposed = false;
    let lastNow = performance.now();
    let simElapsed = 0;
    let lastTelemetryPush = 0;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function updateProjectedLabels() {
      const show = controlStateRef.current.showLabels;
      const width = container!.clientWidth;
      const height = container!.clientHeight;

      for (let i = 0; i < LABEL_ANCHORS.length; i++) {
        const anchor = LABEL_ANCHORS[i];
        const el = labelRefs.current[anchor.id];
        if (!el) continue;

        if (!show) {
          el.style.opacity = '0';
          continue;
        }

        _projVec.set(anchor.worldPosition[0], anchor.worldPosition[1], anchor.worldPosition[2]);
        _projVec.project(camera);

        const isBehind = _projVec.z > 1 || _projVec.z < -1;
        const sx = (_projVec.x + 1) * 0.5 * width;
        const sy = (-_projVec.y + 1) * 0.5 * height;
        const outOfBounds = sx < 40 || sx > width - 40 || sy < 30 || sy > height - 55;

        if (isBehind || outOfBounds) {
          el.style.opacity = '0';
        } else {
          el.style.opacity = '1';
          el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%)`;
        }
      }
    }

    function tick() {
      if (disposed) return;

      const now = performance.now();
      const rawDt = Math.min((now - lastNow) / 1000, 0.1);
      lastNow = now;

      const { emissionLevel: emPct, timeSpeed: spd, isPlaying: playing } = controlStateRef.current;
      const emissionNorm = THREE.MathUtils.clamp(emPct / 100, 0, 1);

      // Smooth exponential damping for camera preset transitions
      const camTrans = cameraTransitionRef.current;
      if (camTrans.active) {
        camera.position.x = THREE.MathUtils.damp(camera.position.x, camTrans.position.x, 5.5, rawDt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, camTrans.position.y, 5.5, rawDt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, camTrans.position.z, 5.5, rawDt);

        controls.target.x = THREE.MathUtils.damp(controls.target.x, camTrans.target.x, 5.5, rawDt);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, camTrans.target.y, 5.5, rawDt);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, camTrans.target.z, 5.5, rawDt);

        const distPos = camera.position.distanceTo(camTrans.position);
        const distTgt = controls.target.distanceTo(camTrans.target);
        if (distPos < 0.04 && distTgt < 0.04) {
          camTrans.active = false;
        }
      }

      controls.update();

      // Advance simulation physics & chemistry when playing
      const simDt = playing ? rawDt * spd : 0;
      simElapsed += simDt;

      const acc = simAccumulatorRef.current;
      if (simDt > 0) {
        const targetCloudAcidity = emissionNorm;
        const cloudRate = emissionNorm > acc.cloudAcidity ? 0.55 : 0.35;
        acc.cloudAcidity = THREE.MathUtils.damp(acc.cloudAcidity, targetCloudAcidity, cloudRate, simDt);

        const targetRainPh = THREE.MathUtils.lerp(6.2, 3.5, Math.pow(acc.cloudAcidity, 0.85));
        acc.rainPh = THREE.MathUtils.damp(acc.rainPh, targetRainPh, 2.0, simDt);

        if (acc.cloudAcidity > 0.16) {
          const dmgSpeed = (acc.cloudAcidity - 0.12) * 0.05;
          acc.damageLevel = THREE.MathUtils.clamp(acc.damageLevel + dmgSpeed * simDt, 0, 1);
          const lakeTarget = THREE.MathUtils.clamp(acc.cloudAcidity * 0.96, 0, 1);
          acc.lakeAcidification = THREE.MathUtils.damp(acc.lakeAcidification, lakeTarget, 0.07, simDt);
        } else {
          acc.damageLevel = THREE.MathUtils.clamp(acc.damageLevel - 0.035 * simDt, 0, 1);
          acc.lakeAcidification = THREE.MathUtils.damp(acc.lakeAcidification, 0, 0.09, simDt);
        }

        acc.lakePh = THREE.MathUtils.lerp(7.0, 4.1, acc.lakeAcidification);
      }

      const rainIntensity = THREE.MathUtils.clamp(0.18 + acc.cloudAcidity * 0.82, 0.18, 1);

      // Update crisp sky gradient & distant horizon fog (never hazes out the diorama)
      _zenithCurrent.copy(_skyZenithClean).lerp(_skyZenithStorm, acc.cloudAcidity * 0.85);
      _horizonCurrent.copy(_skyHorizonClean).lerp(_skyHorizonStorm, acc.cloudAcidity * 0.85);

      skyDomeMat.uniforms.uTopColor.value.copy(_zenithCurrent);
      skyDomeMat.uniforms.uHorizonColor.value.copy(_horizonCurrent);
      (scene.background as THREE.Color).copy(_horizonCurrent);
      if (scene.fog instanceof THREE.Fog) {
        scene.fog.color.copy(_horizonCurrent);
        scene.fog.near = THREE.MathUtils.lerp(50, 44, acc.cloudAcidity);
        scene.fog.far = THREE.MathUtils.lerp(122, 108, acc.cloudAcidity);
      }
      sunKeyLight.intensity = THREE.MathUtils.lerp(2.5, 1.72, acc.cloudAcidity);

      // Update 3D Scene Modules
      industrialRig.updateEmission(emissionNorm, simElapsed);
      skyRig.updateSky(acc.cloudAcidity, emissionNorm, simElapsed);
      terrainRig.updateEnvironment(
        simElapsed,
        acc.damageLevel,
        acc.lakeAcidification,
        rainIntensity,
        acc.cloudAcidity
      );
      forestRig.updateForest(acc.damageLevel, simElapsed);
      structuresRig.updateDamage(acc.damageLevel);

      if (simDt > 0) {
        particleRig.updateParticles(simDt, simElapsed, emissionNorm, acc.cloudAcidity, rainIntensity);
      }

      renderer.render(scene, camera);
      updateProjectedLabels();

      // Throttled telemetry push (~8 Hz) to React HUD
      if (now - lastTelemetryPush > 125) {
        lastTelemetryPush = now;
        const cyclePhase = (simElapsed * 0.35) % 3;
        const activeStage: 1 | 2 | 3 =
          emissionNorm < 0.05 ? 3 : cyclePhase < 1 ? 1 : cyclePhase < 2 ? 2 : 3;

        onTelemetryRef.current({
          rainPh: acc.rainPh,
          lakePh: acc.lakePh,
          cloudAcidity: acc.cloudAcidity,
          damageLevel: acc.damageLevel,
          activeStage,
        });
      }

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    // Initial particle placement so frame 1 is populated even if paused
    particleRig.updateParticles(
      0.016,
      0.5,
      controlStateRef.current.emissionLevel / 100,
      simAccumulatorRef.current.cloudAcidity,
      0.6
    );
    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', handleResize);
      resizeObserver.disconnect();
      controls.removeEventListener('start', cancelTransition);
      controls.dispose();
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);

      skyDomeGeo.dispose();
      skyDomeMat.dispose();
      terrainRig.dispose();
      industrialRig.dispose();
      forestRig.dispose();
      structuresRig.dispose();
      skyRig.dispose();
      particleRig.dispose();
      textures.dispose();
      envTex.dispose();
      renderer.dispose();

      if (renderer.domElement.parentElement === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  const getToneDotColor = (tone: (typeof LABEL_ANCHORS)[number]['tone']) => {
    switch (tone) {
      case 'gas':
        return 'bg-orange-400';
      case 'vapor':
        return 'bg-sky-400';
      case 'acid':
        return 'bg-yellow-400';
      case 'forest':
        return 'bg-emerald-400';
      case 'structure':
        return 'bg-amber-200';
      case 'water':
        return 'bg-cyan-400';
    }
  };

  return (
    <div className="relative w-full h-full overflow-hidden">
      {/* Dedicated WebGL Mount Container */}
      <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

      {/* Projected 3D Vietnamese Annotations (crisp contrast, no backdrop-filter over WebGL) */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden z-10">
        {LABEL_ANCHORS.map((anchor) => (
          <div
            key={anchor.id}
            ref={(el) => {
              labelRefs.current[anchor.id] = el;
            }}
            style={{ opacity: 0, willChange: 'transform, opacity' }}
            className="absolute top-0 left-0 transition-opacity duration-200"
          >
            <div className="flex flex-col items-center">
              <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#09111f]/92 border border-white/30 shadow-[0_6px_18px_rgba(2,6,23,0.45)] text-white text-[11px] sm:text-xs font-semibold tracking-tight whitespace-nowrap">
                <span className={`w-2 h-2 rounded-sm shrink-0 ${getToneDotColor(anchor.tone)}`} />
                <span>{anchor.text}</span>
              </div>
              <div className="w-px h-2.5 bg-white/75" />
              <div className="w-1.5 h-1.5 rounded-full bg-white border border-slate-900/70" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
