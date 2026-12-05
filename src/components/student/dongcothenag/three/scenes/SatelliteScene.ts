import * as THREE from 'three';
import type { SceneParams } from '../../physics/energy';
import {
  disposeHierarchy,
  PhysicsAnnotations,
  type LabelAnchors,
  type SceneController,
} from '../helpers';
import {
  createEarthTextures,
  createGoldFoilTexture,
  createSolarPanelTexture,
} from '../textures';

const _satPos = new THREE.Vector3();
const _satWorldPos = new THREE.Vector3();
const _surfaceWorldPos = new THREE.Vector3();
const _tangentDir = new THREE.Vector3();
const _radialDir = new THREE.Vector3();
const _velOrigin = new THREE.Vector3();
const _origin = new THREE.Vector3(0, 0, 0);

/**
 * Scene 3: Artificial Satellite orbiting 3D Planet Earth with Fresnel atmosphere & deep starfield
 */
export function createSatelliteScene(maxAnisotropy: number): SceneController {
  const group = new THREE.Group();

  const earthRadius = 4.2;

  // =========================================================================
  // DEEP SPACE STARFIELD (2,400 multi-temperature stars)
  // =========================================================================
  const starCount = 2400;
  const starPositions = new Float32Array(starCount * 3);
  const starColors = new Float32Array(starCount * 3);
  const palette = [
    new THREE.Color(0xffffff),
    new THREE.Color(0xcbe8ff),
    new THREE.Color(0xfff1d6),
    new THREE.Color(0xa5d8ff),
  ];

  for (let i = 0; i < starCount; i++) {
    // Spherical shell distribution r = 68..145
    const u = Math.abs(Math.sin(i * 12.9898 + 0.1) * 43758.5453) % 1;
    const v = Math.abs(Math.sin(i * 78.233 + 0.7) * 24634.6345) % 1;
    const w = Math.abs(Math.sin(i * 39.425 + 1.3) * 19384.2123) % 1;
    const theta = u * Math.PI * 2;
    const phi = Math.acos(2 * v - 1);
    const r = 72 + w * 75;

    starPositions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPositions[i * 3 + 1] = r * Math.cos(phi);
    starPositions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

    const col = palette[i % palette.length];
    const brightness = 0.55 + (i % 7) * 0.07;
    starColors[i * 3] = col.r * brightness;
    starColors[i * 3 + 1] = col.g * brightness;
    starColors[i * 3 + 2] = col.b * brightness;
  }

  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
  starGeo.setAttribute('color', new THREE.BufferAttribute(starColors, 3));
  const starMat = new THREE.PointsMaterial({
    size: 0.42,
    vertexColors: true,
    transparent: true,
    opacity: 0.92,
    sizeAttenuation: true,
    depthWrite: false,
  });
  const starField = new THREE.Points(starGeo, starMat);
  group.add(starField);

  // =========================================================================
  // 3D PLANET EARTH (Continents/Oceans + Cloud Shell + Fresnel Atmosphere)
  // =========================================================================
  const earthGroup = new THREE.Group();
  earthGroup.rotation.z = THREE.MathUtils.degToRad(23.4); // Axial tilt
  group.add(earthGroup);

  const earthTex = createEarthTextures(maxAnisotropy);

  const earthMat = new THREE.MeshStandardMaterial({
    map: earthTex.dayMap,
    roughnessMap: earthTex.roughnessMap,
    roughness: 1.0, // Multiplied by roughnessMap (~0.28 ocean, ~0.84 land)
    metalness: 0.08,
    emissive: new THREE.Color(0xffd27d),
    emissiveMap: earthTex.emissiveMap,
    emissiveIntensity: 0.65,
  });

  const earthMesh = new THREE.Mesh(new THREE.SphereGeometry(earthRadius, 56, 42), earthMat);
  earthMesh.receiveShadow = true;
  earthMesh.castShadow = true;
  earthGroup.add(earthMesh);

  // Swirling semi-transparent cloud sphere
  const cloudMat = new THREE.MeshStandardMaterial({
    map: earthTex.cloudMap,
    transparent: true,
    opacity: 0.86,
    roughness: 0.9,
    metalness: 0.0,
    depthWrite: false,
  });
  const cloudMesh = new THREE.Mesh(new THREE.SphereGeometry(earthRadius * 1.018, 48, 36), cloudMat);
  earthGroup.add(cloudMesh);

  // Fresnel Glowing Blue Atmosphere Shell (ShaderMaterial, AdditiveBlending)
  const sunDirWorld = new THREE.Vector3(28, 12, 18).normalize();
  const atmosMat = new THREE.ShaderMaterial({
    uniforms: {
      uSunDir: { value: sunDirWorld },
      uGlowColor: { value: new THREE.Color(0x38bdf8) },
      uRimColor: { value: new THREE.Color(0x60a5fa) },
    },
    vertexShader: `
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uSunDir;
      uniform vec3 uGlowColor;
      uniform vec3 uRimColor;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      void main() {
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        float ndotv = max(0.0, dot(viewDir, vWorldNormal));
        float fresnel = pow(1.0 - ndotv, 3.2);
        float sunLit = smoothstep(-0.35, 0.65, dot(vWorldNormal, uSunDir));
        float intensity = fresnel * (0.35 + 0.85 * sunLit);
        vec3 col = mix(uRimColor, uGlowColor, sunLit);
        gl_FragColor = vec4(col * intensity * 1.45, intensity * 0.92);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.FrontSide,
  });
  const atmosMesh = new THREE.Mesh(new THREE.SphereGeometry(earthRadius * 1.09, 48, 36), atmosMat);
  group.add(atmosMesh);

  // Outer subtle back-side halo rim
  const outerHaloMat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(0x38bdf8) },
      uSunDir: { value: sunDirWorld },
    },
    vertexShader: `
      varying vec3 vNormal;
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform vec3 uSunDir;
      varying vec3 vNormal;
      varying vec3 vWorldPos;
      void main() {
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        float rim = pow(max(0.0, 0.72 - dot(viewDir, -vNormal)), 3.0);
        float sunMask = smoothstep(-0.3, 0.7, dot(vNormal, uSunDir));
        gl_FragColor = vec4(uColor * (0.28 + 0.72 * sunMask), rim * 0.55);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.BackSide,
  });
  const outerHalo = new THREE.Mesh(new THREE.SphereGeometry(earthRadius * 1.18, 40, 32), outerHaloMat);
  group.add(outerHalo);

  // =========================================================================
  // INCLINED ORBIT PLANE + DASHED ORBIT PATH
  // =========================================================================
  const orbitPlane = new THREE.Group();
  orbitPlane.rotation.z = THREE.MathUtils.degToRad(18);
  orbitPlane.rotation.x = THREE.MathUtils.degToRad(12);
  group.add(orbitPlane);

  const orbitSegments = 128;
  const orbitPts: THREE.Vector3[] = [];
  for (let i = 0; i <= orbitSegments; i++) {
    const a = (i / orbitSegments) * Math.PI * 2;
    orbitPts.push(new THREE.Vector3(Math.cos(a), 0, Math.sin(a)));
  }
  const orbitGeo = new THREE.BufferGeometry().setFromPoints(orbitPts);
  const orbitMat = new THREE.LineDashedMaterial({
    color: 0x7dd3fc,
    dashSize: 0.085,
    gapSize: 0.055,
    transparent: true,
    opacity: 0.72,
  });
  const orbitLine = new THREE.Line(orbitGeo, orbitMat);
  orbitLine.computeLineDistances();
  orbitPlane.add(orbitLine);

  // =========================================================================
  // ARTIFICIAL SATELLITE (Hexagonal Gold Foil Bus, Twin Blue Solar Wings, Dish)
  // =========================================================================
  const satelliteGroup = new THREE.Group();
  orbitPlane.add(satelliteGroup);

  const { map: goldMap, bumpMap: goldBump } = createGoldFoilTexture(maxAnisotropy);
  const goldFoilMat = new THREE.MeshPhysicalMaterial({
    color: 0xf5c542,
    map: goldMap,
    bumpMap: goldBump,
    bumpScale: 0.035,
    metalness: 0.92,
    roughness: 0.28,
    anisotropy: 0.6,
    envMapIntensity: 1.5,
  });
  const solarTex = createSolarPanelTexture(maxAnisotropy);
  const solarPanelMat = new THREE.MeshPhysicalMaterial({
    map: solarTex,
    roughness: 0.2,
    metalness: 0.45,
    clearcoat: 0.85,
    clearcoatRoughness: 0.12,
    envMapIntensity: 1.4,
  });
  const frameMetalMat = new THREE.MeshStandardMaterial({
    color: 0xdbe4ee,
    metalness: 0.85,
    roughness: 0.26,
  });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    metalness: 0.75,
    roughness: 0.42,
  });
  const dishMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    metalness: 0.35,
    roughness: 0.35,
    side: THREE.DoubleSide,
  });

  // 1. Hexagonal Gold-Wrapped Satellite Bus
  const busGeo = new THREE.CylinderGeometry(0.46, 0.46, 0.78, 6);
  const busMesh = new THREE.Mesh(busGeo, goldFoilMat);
  busMesh.castShadow = true;
  satelliteGroup.add(busMesh);

  // Top & bottom metallic structural endplates
  const capGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.06, 6);
  const topCap = new THREE.Mesh(capGeo, darkMetalMat);
  topCap.position.y = 0.41;
  const botCap = new THREE.Mesh(capGeo, darkMetalMat);
  botCap.position.y = -0.41;
  satelliteGroup.add(topCap, botCap);

  // 2. Twin Photovoltaic Solar Wings extending along +/- Z
  [-1, 1].forEach((side) => {
    const wingGrp = new THREE.Group();
    wingGrp.position.set(0, 0, side * 0.46);

    // Support boom & yoke
    const boom = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.45, 8), frameMetalMat);
    boom.rotation.x = Math.PI / 2;
    boom.position.z = side * 0.22;
    wingGrp.add(boom);

    // Two articulated solar wing segments per side
    for (let seg = 0; seg < 2; seg++) {
      const segZ = side * (0.98 + seg * 1.12);
      const panelBacking = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.036, 1.04), frameMetalMat);
      panelBacking.position.z = segZ;

      const panelFaceTop = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.99), solarPanelMat);
      panelFaceTop.rotation.x = -Math.PI / 2;
      panelFaceTop.position.set(0, 0.022, segZ);

      const panelFaceBot = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.99), solarPanelMat);
      panelFaceBot.rotation.x = Math.PI / 2;
      panelFaceBot.position.set(0, -0.022, segZ);

      wingGrp.add(panelBacking, panelFaceTop, panelFaceBot);
    }

    // Slight sun-tracking tilt
    wingGrp.rotation.z = 0.28;
    satelliteGroup.add(wingGrp);
  });

  // 3. Parabolic High-Gain Dish Antenna (LatheGeometry) facing Earth (nadir = -X local)
  const dishPoints = [
    new THREE.Vector2(0.01, 0),
    new THREE.Vector2(0.14, 0.03),
    new THREE.Vector2(0.28, 0.1),
    new THREE.Vector2(0.4, 0.21),
  ];
  const dishGeo = new THREE.LatheGeometry(dishPoints, 24);
  const dishGrp = new THREE.Group();
  dishGrp.position.set(-0.48, 0.12, 0);
  dishGrp.rotation.z = Math.PI / 2; // Open dish faces -X (toward Earth)

  const dishMesh = new THREE.Mesh(dishGeo, dishMat);
  const feedHorn = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.05, 0.24, 8), goldFoilMat);
  feedHorn.position.y = 0.18;
  const feedTip = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 10), darkMetalMat);
  feedTip.position.y = 0.3;
  dishGrp.add(dishMesh, feedHorn, feedTip);
  satelliteGroup.add(dishGrp);

  // 4. Optical Earth-Observation Sensor Lens + Telemetry Whip Antennas
  const lensHousing = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.22, 14), darkMetalMat);
  lensHousing.rotation.z = Math.PI / 2;
  lensHousing.position.set(-0.46, -0.2, 0);
  satelliteGroup.add(lensHousing);

  const lensGlass = new THREE.Mesh(
    new THREE.CylinderGeometry(0.095, 0.095, 0.04, 14),
    new THREE.MeshPhysicalMaterial({ color: 0x38bdf8, roughness: 0.05, metalness: 0.2, clearcoat: 1 })
  );
  lensGlass.rotation.z = Math.PI / 2;
  lensGlass.position.set(-0.56, -0.2, 0);
  satelliteGroup.add(lensGlass);

  // Upper telemetry antennas + subtle status beacon
  const whip = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.02, 0.65, 6), frameMetalMat);
  whip.position.set(0.18, 0.72, 0.12);
  whip.rotation.z = -0.18;
  const whipTip = new THREE.Mesh(
    new THREE.SphereGeometry(0.042, 8, 8),
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x38bdf8, emissiveIntensity: 1.8 })
  );
  whipTip.position.set(0.24, 1.04, 0.12);
  satelliteGroup.add(whip, whipTip);

  // Thruster nozzle on outward side (+X)
  const thruster = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.22, 12, 1, true), darkMetalMat);
  thruster.rotation.z = Math.PI / 2;
  thruster.position.set(0.55, 0, 0);
  satelliteGroup.add(thruster);

  // 3D Physics Annotations (radial h line from Earth surface to satellite + tangential v arrow)
  const annotations = new PhysicsAnnotations();
  group.add(annotations.group);

  let orbitAngle = THREE.MathUtils.degToRad(37);
  let lastPosRev = 0;
  let currentOrbitRadius = 6.2;
  const heightLabelPos = new THREE.Vector3();
  const velocityLabelPos = new THREE.Vector3();

  return {
    group,
    defaultCameraPos: new THREE.Vector3(0.5, 8.8, 17.8),
    defaultTarget: new THREE.Vector3(0, 0, 0),
    background: new THREE.Color(0x030612),
    fog: null,
    sunPosition: new THREE.Vector3(28, 12, 18),
    sunColor: 0xfff8eb,
    sunIntensity: 2.8,
    hemiSky: 0x334e7b,
    hemiGround: 0x050814,
    hemiIntensity: 0.34,
    envIntensity: 0.85,
    shadowBounds: 18,
    update: (
      dt: number,
      _elapsed: number,
      params: SceneParams,
      isPlaying: boolean,
      showAnnotations: boolean
    ): LabelAnchors => {
      // Smoothly map orbital height h (200..2000 km) to orbit radius (5.45..9.35 world units)
      const targetRadius = THREE.MathUtils.mapLinear(params.h, 200, 2000, 5.45, 9.35);
      currentOrbitRadius = THREE.MathUtils.damp(currentOrbitRadius, targetRadius, 5.5, dt);

      // Update orbit dashed ring scale dynamically
      orbitLine.scale.setScalar(currentOrbitRadius);

      // Apply manual satellite orbital position scrub immediately (works both while playing & paused)
      if (params.positionRev !== lastPosRev) {
        orbitAngle = THREE.MathUtils.degToRad(params.position);
        lastPosRev = params.positionRev;
      }

      if (isPlaying) {
        // Earth axial rotation + faster drifting cloud layer
        earthMesh.rotation.y += dt * 0.085;
        cloudMesh.rotation.y += dt * 0.115;
        starField.rotation.y += dt * 0.004;

        // Angular velocity proportional to v / r
        const angularSpeed = (params.v / 7600) * 0.58 * (6.2 / currentOrbitRadius);
        orbitAngle = (orbitAngle + angularSpeed * dt) % (Math.PI * 2);
      }

      // Place satellite on orbit ring in orbitPlane local coords
      _satPos.set(Math.cos(orbitAngle) * currentOrbitRadius, 0, Math.sin(orbitAngle) * currentOrbitRadius);
      satelliteGroup.position.copy(_satPos);
      // Orient satellite so its local -X (dish & camera) faces Earth's center (0,0,0)
      satelliteGroup.rotation.y = -orbitAngle;

      // Ensure world matrices are fresh for exact 3D annotation alignment
      orbitPlane.updateMatrixWorld(true);
      satelliteGroup.getWorldPosition(_satWorldPos);

      // Radial direction outward from Earth's center to satellite
      _radialDir.copy(_satWorldPos).normalize();
      _surfaceWorldPos.copy(_radialDir).multiplyScalar(earthRadius);

      // Radial height line h from Earth's surface straight out to satellite
      annotations.updateHeight(_surfaceWorldPos, _satWorldPos, showAnnotations, false, heightLabelPos);

      // Instantaneous orbital velocity tangent vector in orbitPlane -> world space
      _tangentDir.set(-Math.sin(orbitAngle), 0, Math.cos(orbitAngle)).normalize();
      _tangentDir.applyQuaternion(orbitPlane.quaternion).normalize();

      _velOrigin.copy(_satWorldPos).addScaledVector(_tangentDir, 0.72);
      const arrowLen = THREE.MathUtils.mapLinear(params.v, 0, 10500, 0, 4.6);
      annotations.updateVelocity(_velOrigin, _tangentDir, arrowLen, showAnnotations, velocityLabelPos);

      // Keep Earth center untouched
      void _origin;

      return {
        heightWorldPos: heightLabelPos,
        velocityWorldPos: velocityLabelPos,
        showVelocity: showAnnotations && params.v > 50,
        currentPosition: ((THREE.MathUtils.radToDeg(orbitAngle) % 360) + 360) % 360,
      };
    },
    dispose: () => {
      annotations.dispose();
      disposeHierarchy(group);
    },
  };
}
