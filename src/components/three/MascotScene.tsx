import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export type MascotPose = 'greet' | 'study' | 'think';

interface MascotSceneProps {
  variant?: 'hero' | 'compact';
  className?: string;
}

const _vec3 = new THREE.Vector3();

export const MascotScene: React.FC<MascotSceneProps> = ({
  variant = 'hero',
  className = '',
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const poseRef = useRef<MascotPose>('greet');
  const wireframeRef = useRef<boolean>(false);
  const resetCamFnRef = useRef<(() => void) | null>(null);

  const [pose, setPose] = useState<MascotPose>('greet');
  const [wireframe, setWireframe] = useState(false);
  const [contextLost, setContextLost] = useState(false);

  useEffect(() => {
    poseRef.current = pose;
  }, [pose]);

  useEffect(() => {
    wireframeRef.current = wireframe;
  }, [wireframe]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const isSoftwareGl = (() => {
      const probeCanvas = document.createElement('canvas');
      const gl = probeCanvas.getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const width = Math.max(container.clientWidth, 240);
    const height = Math.max(container.clientHeight, 220);

    const scene = new THREE.Scene();
    const bgColor = variant === 'hero' ? 0xecefed : 0xf6f8f7;
    scene.background = new THREE.Color(bgColor);
    scene.fog = new THREE.FogExp2(bgColor, 0.04);

    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 60);
    const defaultCamPos = new THREE.Vector3(0.4, 2.15, 5.2);
    camera.position.copy(defaultCamPos);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setContextLost(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();

    // Studio 3-point complementary lighting: warm ivory key + cool sage fill + brushed copper rim
    const keyLight = new THREE.DirectionalLight(0xfff4ec, 2.35);
    keyLight.position.set(4, 6, 4.5);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.left = -3.2;
    keyLight.shadow.camera.right = 3.2;
    keyLight.shadow.camera.top = 3.2;
    keyLight.shadow.camera.bottom = -3.2;
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 16;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const hemiLight = new THREE.HemisphereLight(0xe8f2ee, 0x1b5e4a, 1.0);
    scene.add(hemiLight);

    const rimLight = new THREE.DirectionalLight(0xff9f7a, 1.35);
    rimLight.position.set(-4.2, 3.5, -4);
    scene.add(rimLight);

    // Materials (complementary Botanical Pine × Brushed Copper × Mineral Porcelain)
    const ceramicMat = new THREE.MeshStandardMaterial({
      color: 0xfdfdfb,
      roughness: 0.34,
      metalness: 0.04,
    });
    const inkFabricMat = new THREE.MeshStandardMaterial({
      color: 0x0f241d,
      roughness: 0.72,
      metalness: 0.08,
    });
    const slateTrimMat = new THREE.MeshStandardMaterial({
      color: 0x1b5e4a,
      roughness: 0.28,
      metalness: 0.45,
    });
    const visorGlassMat = new THREE.MeshPhysicalMaterial({
      color: 0x0e1f19,
      roughness: 0.08,
      metalness: 0.15,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
    });
    const eyeGlowMat = new THREE.MeshStandardMaterial({
      color: 0xfdf0ea,
      emissive: 0xe0633c,
      emissiveIntensity: 1.45,
      roughness: 0.2,
    });
    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xe0633c,
      roughness: 0.22,
      metalness: 0.86,
    });
    const paperMat = new THREE.MeshStandardMaterial({
      color: 0xf6f8f7,
      roughness: 0.85,
      metalness: 0.0,
    });

    const toggleableMaterials = [ceramicMat, inkFabricMat, slateTrimMat, paperMat];

    // Soft radial contact shadow plane
    const shadowCanvas = document.createElement('canvas');
    shadowCanvas.width = 128;
    shadowCanvas.height = 128;
    const sCtx = shadowCanvas.getContext('2d');
    if (sCtx) {
      const grad = sCtx.createRadialGradient(64, 64, 8, 64, 64, 62);
      grad.addColorStop(0, 'rgba(15, 36, 29, 0.38)');
      grad.addColorStop(1, 'rgba(15, 36, 29, 0.0)');
      sCtx.fillStyle = grad;
      sCtx.fillRect(0, 0, 128, 128);
    }
    const shadowTex = new THREE.CanvasTexture(shadowCanvas);
    shadowTex.colorSpace = THREE.SRGBColorSpace;
    const contactShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(2.8, 2.8),
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      })
    );
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.y = 0.01;
    scene.add(contactShadow);

    // Composite Mascot Group (bottom-center grounded at y=0)
    const mascotRoot = new THREE.Group();
    scene.add(mascotRoot);

    // 1. Pedestal Disc (Lathe)
    const pedestalPts = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(1.05, 0),
      new THREE.Vector2(1.08, 0.08),
      new THREE.Vector2(0.95, 0.14),
      new THREE.Vector2(0, 0.14),
    ];
    const pedestalGeo = new THREE.LatheGeometry(pedestalPts, 40);
    const pedestalMesh = new THREE.Mesh(pedestalGeo, slateTrimMat);
    pedestalMesh.receiveShadow = true;
    mascotRoot.add(pedestalMesh);

    // 2. Ceramic Torso (Lathe)
    const torsoPts = [
      new THREE.Vector2(0, 0.16),
      new THREE.Vector2(0.56, 0.16),
      new THREE.Vector2(0.66, 0.55),
      new THREE.Vector2(0.58, 1.05),
      new THREE.Vector2(0.38, 1.25),
      new THREE.Vector2(0, 1.25),
    ];
    const torsoGeo = new THREE.LatheGeometry(torsoPts, 36);
    const torsoMesh = new THREE.Mesh(torsoGeo, ceramicMat);
    torsoMesh.castShadow = true;
    torsoMesh.receiveShadow = true;
    mascotRoot.add(torsoMesh);

    // 3. Navy Academic Scarf Collar
    const collarMesh = new THREE.Mesh(new THREE.TorusGeometry(0.43, 0.09, 18, 36), inkFabricMat);
    collarMesh.rotation.x = Math.PI / 2;
    collarMesh.position.y = 1.22;
    collarMesh.castShadow = true;
    mascotRoot.add(collarMesh);

    // 4. Articulated Head Group
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 1.66, 0);
    mascotRoot.add(headGroup);

    const headGeo = new THREE.SphereGeometry(0.49, 32, 28);
    headGeo.scale(1.08, 0.94, 0.98);
    const headMesh = new THREE.Mesh(headGeo, ceramicMat);
    headMesh.castShadow = true;
    headGroup.add(headMesh);

    // Slate glass visor
    const visorGeo = new THREE.SphereGeometry(0.44, 28, 22, -Math.PI * 0.36, Math.PI * 0.72, Math.PI * 0.28, Math.PI * 0.42);
    const visorMesh = new THREE.Mesh(visorGeo, visorGlassMat);
    visorMesh.rotation.y = Math.PI * 0.5;
    visorMesh.position.set(0, -0.02, 0.08);
    headGroup.add(visorMesh);

    // Expressive eyes inside visor
    const eyeGeo = new THREE.CapsuleGeometry(0.045, 0.06, 6, 12);
    const leftEye = new THREE.Mesh(eyeGeo, eyeGlowMat);
    leftEye.position.set(-0.15, 0.02, 0.44);
    const rightEye = new THREE.Mesh(eyeGeo, eyeGlowMat);
    rightEye.position.set(0.15, 0.02, 0.44);
    headGroup.add(leftEye, rightEye);

    // 5. Scholarly Mortarboard Cap (ExtrudeGeometry with bevel)
    const capShape = new THREE.Shape();
    const s = 0.46;
    capShape.moveTo(-s, -s);
    capShape.lineTo(s, -s);
    capShape.lineTo(s, s);
    capShape.lineTo(-s, s);
    capShape.closePath();

    const capBoardGeo = new THREE.ExtrudeGeometry(capShape, {
      depth: 0.045,
      bevelEnabled: true,
      bevelThickness: 0.015,
      bevelSize: 0.015,
      bevelSegments: 2,
    });
    capBoardGeo.center();
    const capGroup = new THREE.Group();
    capGroup.position.set(0, 0.48, 0);
    capGroup.rotation.set(0.08, Math.PI * 0.25, -0.04);
    headGroup.add(capGroup);

    const capBoard = new THREE.Mesh(capBoardGeo, inkFabricMat);
    capBoard.rotation.x = Math.PI / 2;
    capBoard.castShadow = true;
    capGroup.add(capBoard);

    const capCrown = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.16, 24), inkFabricMat);
    capCrown.position.y = -0.08;
    capGroup.add(capCrown);

    const capButton = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.04, 16), brassMat);
    capButton.position.y = 0.04;
    capGroup.add(capButton);

    // Tassel tube
    const tasselCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.04, 0),
      new THREE.Vector3(0.32, 0.02, 0.12),
      new THREE.Vector3(0.44, -0.18, 0.2),
    ]);
    const tasselMesh = new THREE.Mesh(new THREE.TubeGeometry(tasselCurve, 16, 0.018, 8, false), brassMat);
    capGroup.add(tasselMesh);

    // 6. Articulated Arms
    const armGeo = new THREE.CapsuleGeometry(0.11, 0.38, 8, 16);
    const leftArmGroup = new THREE.Group();
    leftArmGroup.position.set(-0.7, 0.92, 0.06);
    const leftArmMesh = new THREE.Mesh(armGeo, ceramicMat);
    leftArmMesh.position.y = -0.18;
    leftArmMesh.castShadow = true;
    leftArmGroup.add(leftArmMesh);
    mascotRoot.add(leftArmGroup);

    const rightArmGroup = new THREE.Group();
    rightArmGroup.position.set(0.7, 0.92, 0.06);
    const rightArmMesh = new THREE.Mesh(armGeo, ceramicMat);
    rightArmMesh.position.y = -0.18;
    rightArmMesh.castShadow = true;
    rightArmGroup.add(rightArmMesh);
    mascotRoot.add(rightArmGroup);

    // 7. Floating Open Book Prop
    const bookGroup = new THREE.Group();
    bookGroup.position.set(1.12, 1.15, 0.42);
    bookGroup.rotation.set(0.25, -0.45, 0.08);
    mascotRoot.add(bookGroup);

    const coverGeo = new THREE.BoxGeometry(0.56, 0.04, 0.4);
    const coverMesh = new THREE.Mesh(coverGeo, inkFabricMat);
    coverMesh.castShadow = true;
    bookGroup.add(coverMesh);

    const pageLeft = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.03, 0.35), paperMat);
    pageLeft.position.set(-0.13, 0.035, 0);
    pageLeft.rotation.z = 0.08;
    const pageRight = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.03, 0.35), paperMat);
    pageRight.position.set(0.13, 0.035, 0);
    pageRight.rotation.z = -0.08;
    bookGroup.add(pageLeft, pageRight);

    // 8. Architectural Placeholder Blueprint Ring
    const ringPts: THREE.Vector3[] = [];
    const ringRadius = 1.38;
    for (let i = 0; i <= 64; i++) {
      const theta = (i / 64) * Math.PI * 2;
      ringPts.push(new THREE.Vector3(Math.cos(theta) * ringRadius, 0, Math.sin(theta) * ringRadius));
    }
    const ringGeo = new THREE.BufferGeometry().setFromPoints(ringPts);
    const ringMat = new THREE.LineDashedMaterial({
      color: 0xc84b28,
      dashSize: 0.18,
      gapSize: 0.1,
    });
    const placeholderRing = new THREE.Line(ringGeo, ringMat);
    placeholderRing.computeLineDistances();
    placeholderRing.position.y = 0.24;
    mascotRoot.add(placeholderRing);

    // OrbitControls
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 1.15, 0);
    controls.enablePan = false;
    controls.minDistance = 3.2;
    controls.maxDistance = 7.5;
    controls.minPolarAngle = Math.PI * 0.22;
    controls.maxPolarAngle = Math.PI * 0.52;
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.update();

    let resettingCam = false;
    resetCamFnRef.current = () => {
      resettingCam = true;
    };
    const onControlStart = () => {
      resettingCam = false;
    };
    controls.addEventListener('start', onControlStart);

    // WebGL context loss safety
    const onContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    // ResizeObserver
    const ro = new ResizeObserver(() => {
      if (!container) return;
      const w = Math.max(container.clientWidth, 220);
      const h = Math.max(container.clientHeight, 200);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    ro.observe(container);

    // Pre-warm shaders when hardware WebGL
    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const clock = new THREE.Clock();
    let frameId = 0;
    let disposed = false;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (status === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    const tick = () => {
      if (disposed) return;
      const dt = Math.min(clock.getDelta(), 0.05);
      const elapsed = clock.getElapsedTime();

      toggleableMaterials.forEach((m) => {
        if (m.wireframe !== wireframeRef.current) {
          m.wireframe = wireframeRef.current;
        }
      });

      const currentPose = poseRef.current;
      const motionScale = prefersReducedMotion ? 0 : 1;

      // Target kinematics per pose
      const targetHeadRotY =
        currentPose === 'study'
          ? 0.35
          : currentPose === 'think'
          ? -0.25
          : Math.sin(elapsed * 0.9) * 0.14 * motionScale;
      const targetHeadRotX =
        currentPose === 'study' ? 0.18 : currentPose === 'think' ? -0.1 : 0;

      const targetLeftArmZ =
        currentPose === 'greet'
          ? 0.95 + Math.sin(elapsed * 4.2) * 0.22 * motionScale
          : currentPose === 'think'
          ? 0.45
          : 0.22;
      const targetRightArmZ =
        currentPose === 'study' ? -0.65 : currentPose === 'think' ? -1.15 : -0.24;

      headGroup.rotation.y = THREE.MathUtils.damp(headGroup.rotation.y, targetHeadRotY, 6, dt);
      headGroup.rotation.x = THREE.MathUtils.damp(headGroup.rotation.x, targetHeadRotX, 6, dt);
      leftArmGroup.rotation.z = THREE.MathUtils.damp(leftArmGroup.rotation.z, targetLeftArmZ, 7, dt);
      rightArmGroup.rotation.z = THREE.MathUtils.damp(rightArmGroup.rotation.z, targetRightArmZ, 7, dt);

      bookGroup.position.y = 1.15 + Math.sin(elapsed * 2.0) * 0.07 * motionScale;
      bookGroup.rotation.y = -0.45 + Math.sin(elapsed * 1.1) * 0.08 * motionScale;
      placeholderRing.rotation.y += dt * 0.28 * motionScale;

      if (resettingCam) {
        camera.position.lerp(defaultCamPos, 1 - Math.exp(-6 * dt));
        _vec3.set(0, 1.15, 0);
        controls.target.lerp(_vec3, 1 - Math.exp(-6 * dt));
        if (camera.position.distanceTo(defaultCamPos) < 0.02) {
          resettingCam = false;
        }
      }

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = window.requestAnimationFrame(tick);
      }
    };

    tick();

    return () => {
      disposed = true;
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      ro.disconnect();
      controls.removeEventListener('start', onControlStart);
      controls.dispose();
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);

      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh || (obj as THREE.Line).isLine) {
          const mesh = obj as THREE.Mesh;
          mesh.geometry?.dispose();
          if (Array.isArray(mesh.material)) {
            mesh.material.forEach((m) => m.dispose());
          } else {
            mesh.material?.dispose();
          }
        }
      });
      shadowTex.dispose();
      envTex.dispose();
      renderer.dispose();
    };
  }, [variant]);

  return (
    <div
      className={`relative overflow-hidden rounded-xl border border-[#D8DFDC] shadow-[0_12px_32px_rgba(15, 36, 29,0.09)] ${
        variant === 'hero' ? 'bg-[#ECEFED] min-h-[380px] md:min-h-[460px]' : 'bg-[#ECEFED] h-[250px]'
      } ${className}`}
    >
      {/* Isolated WebGL mount container */}
      {contextLost ? (
        <div className="flex h-full min-h-[240px] flex-col items-center justify-center p-6 text-center text-[#0F241D]">
          <p className="font-bold">Khung xem 3D tạm thời không khả dụng trên trình duyệt này</p>
          <p className="mt-1 text-sm text-[#51605A]">
            Linh vật đồng hành TikTeach.
          </p>
        </div>
      ) : (
        <div
          ref={mountRef}
          className="h-full w-full min-h-[240px] cursor-grab active:cursor-grabbing"
          aria-label="Mô hình 3D linh vật TikTeach, có thể xoay bằng chuột"
        />
      )}

      {/* Compact solid-surface bottom dock (zero backdrop-filter over WebGL) */}
      <div className="absolute bottom-3 left-1/2 z-10 flex -translate-x-1/2 items-center gap-1 rounded-[10px] border border-[#D8DFDC] bg-white/95 p-1.5 shadow-sm">
        <button
          type="button"
          onClick={() => setPose('greet')}
          className={`tt-press min-h-[34px] whitespace-nowrap rounded-md px-3 text-sm font-medium ${
            pose === 'greet'
              ? 'bg-[#0F241D] text-white'
              : 'text-[#0F241D] hover:bg-[#ECEFED]'
          }`}
        >
          Chào bạn
        </button>
        <button
          type="button"
          onClick={() => setPose('study')}
          className={`tt-press min-h-[34px] whitespace-nowrap rounded-md px-3 text-sm font-medium ${
            pose === 'study'
              ? 'bg-[#0F241D] text-white'
              : 'text-[#0F241D] hover:bg-[#ECEFED]'
          }`}
        >
          Đọc sách
        </button>
        {variant === 'hero' && (
          <button
            type="button"
            onClick={() => setPose('think')}
            className={`tt-press min-h-[34px] whitespace-nowrap rounded-md px-3 text-sm font-medium ${
              pose === 'think'
                ? 'bg-[#0F241D] text-white'
                : 'text-[#0F241D] hover:bg-[#ECEFED]'
            }`}
          >
            Suy nghĩ
          </button>
        )}
        <button
          type="button"
          onClick={() => setWireframe((w) => !w)}
          aria-pressed={wireframe}
          className={`tt-press min-h-[34px] whitespace-nowrap rounded-md border px-3 text-sm font-medium ${
            wireframe
              ? 'border-[#C84B28] bg-[#FDF0EA] text-[#9A3412]'
              : 'border-[#D8DFDC] text-[#0F241D] hover:bg-[#ECEFED]'
          }`}
        >
          Khung lưới
        </button>
        {variant === 'hero' && (
          <button
            type="button"
            onClick={() => resetCamFnRef.current?.()}
            aria-label="Đặt lại góc nhìn 3D"
            className="tt-press min-h-[34px] whitespace-nowrap rounded-md border border-[#D8DFDC] px-3 text-sm font-medium text-[#0F241D] hover:bg-[#ECEFED]"
          >
            Đặt lại góc
          </button>
        )}
      </div>
    </div>
  );
};
