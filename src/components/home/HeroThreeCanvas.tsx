import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const HERO_IMAGE_URL = '/images/hero-cv-qr-3d.png';
const HERO_IMAGE_ASPECT = 1024 / 571;

const HERO_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;

  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const HERO_FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D uMap;
  uniform float uOpacity;
  varying vec2 vUv;

  void main() {
    vec4 texel = texture(uMap, vUv);
    vec3 rgb = texel.rgb;

    float maxRB = max(rgb.r, rgb.b);
    float excessGreen = rgb.g - maxRB;

    float alpha = 1.0 - smoothstep(0.18, 0.48, excessGreen);
    if (alpha < 0.015) discard;

    bool isEmeraldAccent = (
      rgb.r < 0.025 &&
      rgb.b > 0.025 &&
      rgb.g < 0.26 &&
      excessGreen < 0.22
    );

    if (!isEmeraldAccent) {
      float spill = smoothstep(0.03, 0.28, excessGreen);
      vec3 despilled = vec3(rgb.r, min(rgb.g, maxRB * 0.96 + 0.004), rgb.b);
      rgb = mix(rgb, despilled, spill);
    }

    gl_FragColor = vec4(rgb, alpha * uOpacity);
    #include <colorspace_fragment>
  }
`;

const SHADOW_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;

  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SHADOW_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  varying vec2 vUv;

  void main() {
    vec2 centered = (vUv - 0.5) * 2.0;
    float radial = length(vec2(centered.x * 0.92, centered.y * 1.15));
    float falloff = 1.0 - smoothstep(0.08, 1.0, radial);
    float alpha = pow(falloff, 2.2) * uOpacity;
    if (alpha < 0.002) discard;

    gl_FragColor = vec4(uColor, alpha);
    #include <colorspace_fragment>
  }
`;

interface AccentItem {
  mesh: THREE.Mesh;
  basePos: THREE.Vector3;
  baseRot: THREE.Euler;
  floatSpeed: number;
  floatAmp: number;
  phase: number;
  rotSpeedX: number;
  rotSpeedY: number;
  parallaxFactor: number;
}

/**
 * Komponen daun Three.js murni untuk showcase hero 3D interaktif dengan shader chroma-key WebGL.
 */
export default function HeroThreeCanvas() {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: true,
        powerPreference: 'high-performance',
      });
    } catch {
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;

    const canvas = renderer.domElement;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.setAttribute('aria-hidden', 'true');
    container.appendChild(canvas);

    const scene = new THREE.Scene();
    const initialWidth = Math.max(container.clientWidth, 1);
    const initialHeight = Math.max(container.clientHeight, 1);
    const camera = new THREE.PerspectiveCamera(34, initialWidth / initialHeight, 0.1, 100);

    const syncViewportSize = (width: number, height: number) => {
      const safeW = Math.max(width, 1);
      const safeH = Math.max(height, 1);
      const aspect = safeW / safeH;

      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(safeW, safeH, false);

      camera.aspect = aspect;
      const vFovHalf = THREE.MathUtils.degToRad(camera.fov * 0.5);
      const minHalfSpanX = 2.15;
      const distForWidth = minHalfSpanX / Math.max(aspect, 0.55) / Math.tan(vFovHalf);
      camera.position.set(0, 0.04, Math.max(6.15, distForWidth));
      camera.updateProjectionMatrix();
    };

    syncViewportSize(initialWidth, initialHeight);

    const hemiLight = new THREE.HemisphereLight(0xffffff, 0xcbd5e1, 1.35);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.65);
    keyLight.position.set(3.5, 4.5, 5.0);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x93c5fd, 0.6);
    rimLight.position.set(-3.2, -1.8, 2.2);
    scene.add(rimLight);

    const heroGroup = new THREE.Group();
    scene.add(heroGroup);

    // Plane 3D melengkung halus agar perspektif miring terasa nyata tanpa mendistorsi QR
    const planeWidth = 5.15;
    const planeHeight = planeWidth / HERO_IMAGE_ASPECT;
    const heroGeometry = new THREE.PlaneGeometry(planeWidth, planeHeight, 48, 32);
    const posAttr = heroGeometry.attributes.position;
    for (let i = 0; i < posAttr.count; i++) {
      const nx = posAttr.getX(i) / (planeWidth * 0.5);
      const ny = posAttr.getY(i) / (planeHeight * 0.5);
      const curveZ = (1.0 - nx * nx) * 0.14 + (1.0 - ny * ny) * 0.04;
      posAttr.setZ(i, curveZ);
    }
    heroGeometry.computeVertexNormals();

    let textureLoaded = false;
    const textureLoader = new THREE.TextureLoader();
    const heroTexture = textureLoader.load(HERO_IMAGE_URL, () => {
      textureLoaded = true;
      if (reducedMotionQuery.matches) {
        heroUniforms.uOpacity.value = 1;
        renderer.render(scene, camera);
      }
    });
    heroTexture.colorSpace = THREE.SRGBColorSpace;
    heroTexture.minFilter = THREE.LinearFilter;
    heroTexture.magFilter = THREE.LinearFilter;
    heroTexture.generateMipmaps = false;
    heroTexture.wrapS = THREE.ClampToEdgeWrapping;
    heroTexture.wrapT = THREE.ClampToEdgeWrapping;

    const heroUniforms = {
      uMap: { value: heroTexture },
      uOpacity: { value: 0 },
    };

    const heroMaterial = new THREE.ShaderMaterial({
      uniforms: heroUniforms,
      vertexShader: HERO_VERTEX_SHADER,
      fragmentShader: HERO_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: true,
      side: THREE.DoubleSide,
      toneMapped: false,
    });

    const heroMesh = new THREE.Mesh(heroGeometry, heroMaterial);
    heroMesh.position.set(0, 0.04, 0);
    heroGroup.add(heroMesh);

    // Bayangan kontak radial lembut di bawah ilustrasi mengambang
    const shadowGeometry = new THREE.PlaneGeometry(4.1, 1.45);
    const shadowUniforms = {
      uColor: { value: new THREE.Color(0x0f172a) },
      uOpacity: { value: 0.14 },
    };
    const shadowMaterial = new THREE.ShaderMaterial({
      uniforms: shadowUniforms,
      vertexShader: SHADOW_VERTEX_SHADER,
      fragmentShader: SHADOW_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
    });
    const shadowMesh = new THREE.Mesh(shadowGeometry, shadowMaterial);
    shadowMesh.position.set(0, -1.36, -0.18);
    shadowMesh.rotation.x = -Math.PI * 0.44;
    scene.add(shadowMesh);

    // Aksen geometris low-poly cobalt (#1D4ED8) dan slate (#94A3B8) di kedalaman Z bertingkat
    const cobaltMaterial = new THREE.MeshStandardMaterial({
      color: 0x1d4ed8,
      roughness: 0.28,
      metalness: 0.08,
    });
    const slateMaterial = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      roughness: 0.38,
      metalness: 0.1,
    });

    const cobaltBoxLargeGeo = new RoundedBoxGeometry(0.25, 0.25, 0.25, 4, 0.055);
    const cobaltBoxSmallGeo = new RoundedBoxGeometry(0.17, 0.17, 0.17, 4, 0.04);
    const slateBoxGeo = new RoundedBoxGeometry(0.21, 0.21, 0.21, 4, 0.048);
    const slateSphereGeo = new THREE.SphereGeometry(0.13, 24, 24);
    const cobaltSphereGeo = new THREE.SphereGeometry(0.09, 20, 20);

    const accentSpecs = [
      {
        geometry: cobaltBoxLargeGeo,
        material: cobaltMaterial,
        pos: new THREE.Vector3(-2.06, 0.94, -0.78),
        rot: new THREE.Euler(0.42, 0.65, 0.18),
        floatSpeed: 0.95,
        floatAmp: 0.075,
        phase: 0.2,
        rotSpeedX: 0.22,
        rotSpeedY: 0.34,
        parallaxFactor: 0.16,
      },
      {
        geometry: slateSphereGeo,
        material: slateMaterial,
        pos: new THREE.Vector3(-1.98, -0.84, -0.36),
        rot: new THREE.Euler(0, 0, 0),
        floatSpeed: 1.12,
        floatAmp: 0.06,
        phase: 1.7,
        rotSpeedX: 0.14,
        rotSpeedY: 0.2,
        parallaxFactor: 0.11,
      },
      {
        geometry: slateBoxGeo,
        material: slateMaterial,
        pos: new THREE.Vector3(1.96, 0.9, -0.9),
        rot: new THREE.Euler(0.3, -0.55, 0.24),
        floatSpeed: 0.88,
        floatAmp: 0.07,
        phase: 2.8,
        rotSpeedX: -0.18,
        rotSpeedY: 0.28,
        parallaxFactor: 0.19,
      },
      {
        geometry: cobaltSphereGeo,
        material: cobaltMaterial,
        pos: new THREE.Vector3(0.3, 1.24, -0.62),
        rot: new THREE.Euler(0, 0, 0),
        floatSpeed: 1.25,
        floatAmp: 0.055,
        phase: 4.1,
        rotSpeedX: 0.15,
        rotSpeedY: 0.15,
        parallaxFactor: 0.14,
      },
      {
        geometry: cobaltBoxSmallGeo,
        material: cobaltMaterial,
        pos: new THREE.Vector3(2.08, -0.76, -0.44),
        rot: new THREE.Euler(-0.35, 0.48, 0.12),
        floatSpeed: 1.05,
        floatAmp: 0.065,
        phase: 5.0,
        rotSpeedX: 0.24,
        rotSpeedY: -0.26,
        parallaxFactor: 0.12,
      },
    ];

    const accentsGroup = new THREE.Group();
    scene.add(accentsGroup);

    const accents: AccentItem[] = accentSpecs.map((spec) => {
      const mesh = new THREE.Mesh(spec.geometry, spec.material);
      mesh.position.copy(spec.pos);
      mesh.rotation.copy(spec.rot);
      accentsGroup.add(mesh);
      return {
        mesh,
        basePos: spec.pos.clone(),
        baseRot: spec.rot.clone(),
        floatSpeed: spec.floatSpeed,
        floatAmp: spec.floatAmp,
        phase: spec.phase,
        rotSpeedX: spec.rotSpeedX,
        rotSpeedY: spec.rotSpeedY,
        parallaxFactor: spec.parallaxFactor,
      };
    });

    const pointer = {
      targetX: 0,
      targetY: 0,
      currentX: 0,
      currentY: 0,
    };

    const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    let isDisposed = false;
    let rafId = 0;
    let lastTime = performance.now();
    let elapsed = 0;

    const handlePointerMove = (event: PointerEvent) => {
      if (reducedMotionQuery.matches) return;
      const rect = container.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const nx = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = ((event.clientY - rect.top) / rect.height) * 2 - 1;
      pointer.targetX = THREE.MathUtils.clamp(nx, -1, 1);
      pointer.targetY = THREE.MathUtils.clamp(ny, -1, 1);
    };

    const handlePointerLeave = () => {
      pointer.targetX = 0;
      pointer.targetY = 0;
    };

    container.addEventListener('pointermove', handlePointerMove, { passive: true });
    container.addEventListener('pointerleave', handlePointerLeave);

    const renderStaticPose = () => {
      heroGroup.position.set(0, 0, 0);
      heroGroup.rotation.set(0, 0, 0);
      shadowMesh.scale.set(1, 1, 1);
      shadowUniforms.uOpacity.value = 0.14;
      heroUniforms.uOpacity.value = textureLoaded ? 1 : 0;

      for (const item of accents) {
        item.mesh.position.copy(item.basePos);
        item.mesh.rotation.copy(item.baseRot);
      }

      renderer.render(scene, camera);
    };

    const tick = (now: number) => {
      if (isDisposed || reducedMotionQuery.matches) return;

      const delta = Math.min((now - lastTime) * 0.001, 0.05);
      lastTime = now;
      elapsed += delta;

      const lerpAlpha = 1 - Math.exp(-5.5 * delta);
      pointer.currentX = THREE.MathUtils.lerp(pointer.currentX, pointer.targetX, lerpAlpha);
      pointer.currentY = THREE.MathUtils.lerp(pointer.currentY, pointer.targetY, lerpAlpha);

      if (textureLoaded && heroUniforms.uOpacity.value < 1) {
        heroUniforms.uOpacity.value = Math.min(1, heroUniforms.uOpacity.value + delta * 3.5);
      }

      const floatY = Math.sin(elapsed * 1.15) * 0.065;
      heroGroup.position.y = floatY;
      heroGroup.rotation.y = pointer.currentX * 0.22;
      heroGroup.rotation.x = pointer.currentY * 0.14;

      const shadowScale = 1.0 - floatY * 0.55;
      shadowMesh.scale.set(shadowScale, shadowScale, 1);
      shadowUniforms.uOpacity.value = 0.14 * (1.0 - floatY * 1.1);

      for (const item of accents) {
        const driftY = Math.sin(elapsed * item.floatSpeed + item.phase) * item.floatAmp;
        item.mesh.position.x = item.basePos.x - pointer.currentX * item.parallaxFactor;
        item.mesh.position.y = item.basePos.y + driftY + pointer.currentY * item.parallaxFactor * 0.7;
        item.mesh.rotation.x = item.baseRot.x + elapsed * item.rotSpeedX;
        item.mesh.rotation.y = item.baseRot.y + elapsed * item.rotSpeedY;
      }

      renderer.render(scene, camera);
      rafId = requestAnimationFrame(tick);
    };

    const startLoop = () => {
      cancelAnimationFrame(rafId);
      if (reducedMotionQuery.matches) {
        renderStaticPose();
        return;
      }
      lastTime = performance.now();
      rafId = requestAnimationFrame(tick);
    };

    const handleMotionPreferenceChange = () => {
      pointer.targetX = 0;
      pointer.targetY = 0;
      pointer.currentX = 0;
      pointer.currentY = 0;
      startLoop();
    };

    reducedMotionQuery.addEventListener('change', handleMotionPreferenceChange);

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const { width, height } = entry.contentRect;
        syncViewportSize(width, height);
        if (reducedMotionQuery.matches) {
          renderStaticPose();
        }
      }
    });
    resizeObserver.observe(container);

    startLoop();

    return () => {
      isDisposed = true;
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      container.removeEventListener('pointermove', handlePointerMove);
      container.removeEventListener('pointerleave', handlePointerLeave);
      reducedMotionQuery.removeEventListener('change', handleMotionPreferenceChange);

      heroGeometry.dispose();
      heroMaterial.dispose();
      heroTexture.dispose();

      shadowGeometry.dispose();
      shadowMaterial.dispose();

      cobaltBoxLargeGeo.dispose();
      cobaltBoxSmallGeo.dispose();
      slateBoxGeo.dispose();
      slateSphereGeo.dispose();
      cobaltSphereGeo.dispose();
      cobaltMaterial.dispose();
      slateMaterial.dispose();

      scene.clear();
      renderer.dispose();
      if (canvas.parentNode === container) {
        container.removeChild(canvas);
      }
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className="w-full h-full min-h-[250px] sm:min-h-[340px] lg:min-h-[480px]"
    />
  );
}
