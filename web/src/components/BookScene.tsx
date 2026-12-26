import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Canvas, ThreeEvent, useFrame, useThree } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import gsap from 'gsap';
import { SPREADS } from '../config/spreads';
import {
  createBookclothTextures,
  createLinenTextures,
  createPaperTextures,
} from '../lib/textures';
import { AudioEngine } from '../lib/AudioEngine';
import { PAGE_H, PAGE_W, PageMesh } from './PageMesh';
import { PaperCutSpread } from './PaperCutSpread';

interface BookSceneProps {
  isOpen: boolean;
  spreadIndex: number;
  tiltInspect: boolean;
  onOpenBook: () => void;
  onChangeSpread: (nextIndex: number) => void;
  renderLeftPage: (spreadIndex: number) => React.ReactNode;
}

const COVER_THICKNESS = 0.065;
const BLOCK_HEIGHT = 0.22;
const PAGE_TOP_Y = COVER_THICKNESS + BLOCK_HEIGHT + 0.008;

interface InnerSceneProps extends BookSceneProps {}

const InnerBookWorld: React.FC<InnerSceneProps> = ({
  isOpen,
  spreadIndex,
  tiltInspect,
  onOpenBook,
  onChangeSpread,
  renderLeftPage,
}) => {
  const { camera } = useThree();
  const bookRootRef = useRef<THREE.Group>(null);
  const frontCoverPivotRef = useRef<THREE.Group>(null);
  const sunLightRef = useRef<THREE.DirectionalLight>(null);
  const hemiLightRef = useRef<THREE.HemisphereLight>(null);

  // Page turning animation & corner-drag refs
  const turnProgressRef = useRef(0);
  const cornerPullRef = useRef(0);
  const [isTurning, setIsTurning] = useState(false);
  const [displayedSpread, setDisplayedSpread] = useState(spreadIndex);
  const [coverHovered, setCoverHovered] = useState(false);
  const [cornerHovered, setCornerHovered] = useState(false);
  const [draggingCorner, setDraggingCorner] = useState(false);
  const dragStartX = useRef(0);
  const prevSpreadRef = useRef(spreadIndex);

  // Procedural OffscreenCanvas textures (zero external assets)
  const linen = useMemo(() => createLinenTextures(), []);
  const cloth = useMemo(() => createBookclothTextures(), []);
  const paper = useMemo(() => createPaperTextures(), []);

  useEffect(() => {
    return () => {
      linen.map.dispose();
      linen.bumpMap.dispose();
      linen.roughnessMap.dispose();
      cloth.frontMap.dispose();
      cloth.frontRoughnessMap.dispose();
      cloth.frontMetalnessMap.dispose();
      cloth.clothMap.dispose();
      cloth.bumpMap.dispose();
      paper.leftMap.dispose();
      paper.rightMap.dispose();
      paper.bumpMap.dispose();
      paper.edgeMap.dispose();
    };
  }, [linen, cloth, paper]);

  // Cursor hint when hovering closed hardcover or draggable page corner
  useEffect(() => {
    if (!isOpen && coverHovered) {
      document.body.style.cursor = 'pointer';
    } else if (draggingCorner) {
      document.body.style.cursor = 'grabbing';
    } else if (cornerHovered) {
      document.body.style.cursor = 'grab';
    } else {
      document.body.style.cursor = 'auto';
    }
    return () => {
      document.body.style.cursor = 'auto';
    };
  }, [isOpen, coverHovered, cornerHovered, draggingCorner]);

  // GSAP interpolation of Directional Sunlight & Ambient Hemisphere Light across the 4 spreads
  useEffect(() => {
    const theme = SPREADS[spreadIndex] || SPREADS[0];
    const sunTarget = new THREE.Color(theme.sunlightColor);
    const ambTarget = new THREE.Color(theme.ambientColor);
    const groundTarget = new THREE.Color(theme.ambientGroundColor);

    if (sunLightRef.current) {
      gsap.to(sunLightRef.current.color, {
        r: sunTarget.r,
        g: sunTarget.g,
        b: sunTarget.b,
        duration: 1.25,
        ease: 'power2.inOut',
      });
      gsap.to(sunLightRef.current, {
        intensity: isOpen ? theme.sunlightIntensity : 1.65,
        duration: 1.25,
        ease: 'power2.inOut',
      });
      gsap.to(sunLightRef.current.position, {
        x: theme.sunPosition[0],
        y: theme.sunPosition[1],
        z: theme.sunPosition[2],
        duration: 1.35,
        ease: 'power2.inOut',
      });
    }

    if (hemiLightRef.current) {
      gsap.to(hemiLightRef.current.color, {
        r: ambTarget.r,
        g: ambTarget.g,
        b: ambTarget.b,
        duration: 1.25,
        ease: 'power2.inOut',
      });
      gsap.to(hemiLightRef.current.groundColor, {
        r: groundTarget.r,
        g: groundTarget.g,
        b: groundTarget.b,
        duration: 1.25,
        ease: 'power2.inOut',
      });
      gsap.to(hemiLightRef.current, {
        intensity: theme.ambientIntensity,
        duration: 1.25,
        ease: 'power2.inOut',
      });
    }
  }, [spreadIndex, isOpen]);

  // GSAP open/close hardcover & camera framing choreography
  useEffect(() => {
    if (frontCoverPivotRef.current) {
      gsap.to(frontCoverPivotRef.current.rotation, {
        z: isOpen ? Math.PI - 0.015 : 0,
        duration: 1.15,
        ease: 'power3.inOut',
      });
    }
    if (bookRootRef.current) {
      gsap.to(bookRootRef.current.position, {
        x: isOpen ? 0 : -PAGE_W * 0.5,
        duration: 1.15,
        ease: 'power3.inOut',
      });
    }

    const camPos = !isOpen
      ? { x: 0.35, y: 4.55, z: 3.15 }
      : tiltInspect
        ? { x: 0.85, y: 3.55, z: 3.45 }
        : { x: 0, y: 4.85, z: 1.68 };

    gsap.to(camera.position, {
      x: camPos.x,
      y: camPos.y,
      z: camPos.z,
      duration: 1.1,
      ease: 'power3.inOut',
    });
  }, [isOpen, tiltInspect, camera]);

  // Page turn animation when spreadIndex changes while open
  useEffect(() => {
    if (!isOpen) {
      setDisplayedSpread(spreadIndex);
      prevSpreadRef.current = spreadIndex;
      return;
    }
    if (prevSpreadRef.current === spreadIndex) return;
    const forward = spreadIndex > prevSpreadRef.current;
    prevSpreadRef.current = spreadIndex;

    setIsTurning(true);
    AudioEngine.playPageRustle(forward ? 1.05 : 0.92);

    turnProgressRef.current = forward ? 0 : 1;
    cornerPullRef.current = 0;

    gsap.to(turnProgressRef, {
      current: forward ? 1 : 0,
      duration: 0.82,
      ease: 'power2.inOut',
      onUpdate: () => {
        // Swap underlying content right at the vertical mid-point of the leaf arc
        const mid = forward ? turnProgressRef.current >= 0.48 : turnProgressRef.current <= 0.52;
        if (mid) setDisplayedSpread(spreadIndex);
      },
      onComplete: () => {
        setDisplayedSpread(spreadIndex);
        turnProgressRef.current = 0;
        setIsTurning(false);
      },
    });
  }, [spreadIndex, isOpen]);

  // Pointer corner drag handling (grab outer bottom-right page corner to peel & flip)
  useEffect(() => {
    if (!draggingCorner) return;
    const onMove = (ev: PointerEvent) => {
      const dx = dragStartX.current - ev.clientX;
      const ratio = THREE.MathUtils.clamp(dx / 320, 0, 1);
      turnProgressRef.current = ratio * 0.85;
      cornerPullRef.current = Math.max(0.25, 1 - ratio);
    };
    const onUp = () => {
      setDraggingCorner(false);
      const reached = turnProgressRef.current;
      if (reached > 0.32 && spreadIndex < SPREADS.length - 1) {
        onChangeSpread(spreadIndex + 1);
      } else {
        AudioEngine.playPageRustle(0.45);
        gsap.to(turnProgressRef, { current: 0, duration: 0.35, ease: 'power2.out' });
        gsap.to(cornerPullRef, { current: 0, duration: 0.35, ease: 'power2.out' });
      }
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [draggingCorner, spreadIndex, onChangeSpread]);

  // Subtle camera lookAt & gallery breathing
  useFrame(state => {
    const targetX = isOpen ? state.pointer.x * (tiltInspect ? 0.14 : 0.05) : 0;
    const targetZ = isOpen ? 0.08 + state.pointer.y * (tiltInspect ? -0.1 : -0.04) : 0;
    camera.lookAt(targetX, 0.18, targetZ);
  });

  const handleCornerHover = (hovering: boolean) => {
    if (draggingCorner || isTurning || !isOpen) return;
    setCornerHovered(hovering && spreadIndex < SPREADS.length - 1);
    gsap.to(cornerPullRef, {
      current: hovering && spreadIndex < SPREADS.length - 1 ? 0.45 : 0,
      duration: 0.32,
      ease: 'power2.out',
    });
  };

  const handleCornerDragStart = (e: ThreeEvent<PointerEvent>) => {
    if (!isOpen || isTurning || spreadIndex >= SPREADS.length - 1) return;
    dragStartX.current = e.clientX;
    setDraggingCorner(true);
    AudioEngine.playPageRustle(0.5);
  };

  const handleCoverClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (!isOpen) {
      AudioEngine.playCoverToggle(true);
      onOpenBook();
    }
  };

  const coverW = PAGE_W + 0.14;
  const coverH = PAGE_H + 0.18;

  // Multi-material array for the front hardcover box:
  // [+x, -x, +y (top/front), -y (inside cover), +z, -z]
  const frontCoverMaterials = useMemo(() => {
    const clothSide = new THREE.MeshStandardMaterial({
      map: cloth.clothMap,
      bumpMap: cloth.bumpMap,
      bumpScale: 0.015,
      roughness: 0.88,
      metalness: 0.02,
    });
    const goldStampedTop = new THREE.MeshStandardMaterial({
      map: cloth.frontMap,
      bumpMap: cloth.bumpMap,
      bumpScale: 0.02,
      roughnessMap: cloth.frontRoughnessMap,
      roughness: 0.85,
      metalnessMap: cloth.frontMetalnessMap,
      metalness: 0.82,
    });
    const endpaperInside = new THREE.MeshStandardMaterial({
      color: '#EAE2D2',
      bumpMap: paper.bumpMap,
      bumpScale: 0.008,
      roughness: 0.9,
      metalness: 0,
    });
    return [clothSide, clothSide, goldStampedTop, endpaperInside, clothSide, clothSide];
  }, [cloth, paper]);

  useEffect(() => {
    return () => {
      frontCoverMaterials.forEach(m => m.dispose());
    };
  }, [frontCoverMaterials]);

  return (
    <>
      {/* Ambient Hemisphere Light smoothly interpolated per spread */}
      <hemisphereLight
        ref={hemiLightRef}
        args={[SPREADS[0].ambientColor, SPREADS[0].ambientGroundColor, SPREADS[0].ambientIntensity]}
      />

      {/* Directional Sunlight casting 2048x2048 PCF soft shadows */}
      <directionalLight
        ref={sunLightRef}
        position={SPREADS[0].sunPosition}
        intensity={SPREADS[0].sunlightIntensity}
        color={SPREADS[0].sunlightColor}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-near={0.5}
        shadow-camera-far={22}
        shadow-camera-left={-5.5}
        shadow-camera-right={5.5}
        shadow-camera-top={5.5}
        shadow-camera-bottom={-5.5}
        shadow-bias={-0.00035}
        shadow-radius={3.5}
      />

      {/* Gentle warm gallery rim fill */}
      <pointLight position={[0, 4.5, -4.2]} intensity={0.35} color="#FFF3DF" />

      {/* Tabletop Surface: Warm raw oatmeal linen (#EAE4D7) with woven bump/roughness & AO vignette */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
        <planeGeometry args={[22, 16]} />
        <meshStandardMaterial
          map={linen.map}
          bumpMap={linen.bumpMap}
          bumpScale={0.012}
          roughnessMap={linen.roughnessMap}
          roughness={0.92}
          metalness={0}
        />
      </mesh>

      {/* Soft Tabletop AO Contact Shadow directly beneath the book */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[isOpen ? 0 : 0, 0.002, 0.04]}>
        <planeGeometry args={[isOpen ? PAGE_W * 2.25 : PAGE_W * 1.32, PAGE_H * 1.2]} />
        <meshBasicMaterial color="#CFC6B4" transparent opacity={0.42} depthWrite={false} />
      </mesh>

      {/* === 3D HARDCOVER BOOK ASSEMBLY === */}
      <group ref={bookRootRef} position={[-PAGE_W * 0.5, 0.005, 0]}>
        {/* Back Cover Board (Right half) */}
        <mesh
          position={[coverW / 2, COVER_THICKNESS / 2, 0]}
          castShadow
          receiveShadow
        >
          <boxGeometry args={[coverW, COVER_THICKNESS, coverH]} />
          <meshStandardMaterial
            map={cloth.clothMap}
            bumpMap={cloth.bumpMap}
            bumpScale={0.015}
            roughness={0.88}
          />
        </mesh>

        {/* Spine Binding Strip with raised fine-press bands */}
        <mesh position={[0, COVER_THICKNESS + BLOCK_HEIGHT * 0.42, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.14, BLOCK_HEIGHT + COVER_THICKNESS * 1.4, coverH]} />
          <meshStandardMaterial
            map={cloth.clothMap}
            bumpMap={cloth.bumpMap}
            bumpScale={0.018}
            roughness={0.86}
          />
        </mesh>

        {/* Cream Cotton Ribbon Bookmark (#F5EFE2) peeking from bottom edge */}
        <group position={[0.04, COVER_THICKNESS + 0.02, coverH / 2 + 0.24]} rotation={[0.02, 0.08, 0]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[0.13, 0.008, 0.58]} />
            <meshStandardMaterial color="#F5EFE2" roughness={0.94} metalness={0} />
          </mesh>
          {/* Decorative stitched ribbon tip */}
          <mesh position={[0, 0.002, 0.25]} rotation={[-Math.PI / 2, 0, Math.PI / 4]}>
            <planeGeometry args={[0.09, 0.09]} />
            <meshStandardMaterial color="#EAE4D7" roughness={0.92} />
          </mesh>
        </group>

        {/* Right Page Block Volume */}
        <mesh
          position={[PAGE_W / 2 + 0.02, COVER_THICKNESS + BLOCK_HEIGHT / 2, 0]}
          castShadow
          receiveShadow
        >
          <boxGeometry args={[PAGE_W, BLOCK_HEIGHT, PAGE_H]} />
          <meshStandardMaterial
            map={paper.edgeMap}
            color="#F5EFE2"
            roughness={0.88}
          />
        </mesh>

        {/* Left Page Block Volume (visible when open) */}
        {isOpen && (
          <mesh
            position={[-PAGE_W / 2 - 0.02, COVER_THICKNESS + BLOCK_HEIGHT / 2, 0]}
            castShadow
            receiveShadow
          >
            <boxGeometry args={[PAGE_W, BLOCK_HEIGHT, PAGE_H]} />
            <meshStandardMaterial
              map={paper.edgeMap}
              color="#F5EFE2"
              roughness={0.88}
            />
          </mesh>
        )}

        {/* Static Left Archival Cotton-Rag Page Sheet */}
        {isOpen && (
          <mesh
            position={[-PAGE_W / 2 - 0.02, PAGE_TOP_Y, 0]}
            rotation={[-Math.PI / 2, 0, 0]}
            receiveShadow
          >
            <planeGeometry args={[PAGE_W, PAGE_H]} />
            <meshStandardMaterial
              map={paper.leftMap}
              bumpMap={paper.bumpMap}
              bumpScale={0.008}
              roughness={0.85}
              color="#FAF6EE"
            />
          </mesh>
        )}

        {/* Static Right Archival Cotton-Rag Page Sheet (underneath diorama) */}
        {isOpen && (
          <mesh
            position={[PAGE_W / 2 + 0.02, PAGE_TOP_Y, 0]}
            rotation={[-Math.PI / 2, 0, 0]}
            receiveShadow
          >
            <planeGeometry args={[PAGE_W, PAGE_H]} />
            <meshStandardMaterial
              map={paper.rightMap}
              bumpMap={paper.bumpMap}
              bumpScale={0.008}
              roughness={0.85}
              color="#FAF6EE"
            />
          </mesh>
        )}

        {/* Interactive Left Page Editorial UI mounted via @react-three/drei <Html transform> */}
        {isOpen && !isTurning && (
          <Html
            transform
            position={[-PAGE_W * 0.5 - 0.02, PAGE_TOP_Y + 0.012, 0]}
            rotation={[-Math.PI / 2, 0, 0]}
            distanceFactor={2.62}
            zIndexRange={[10, 0]}
          >
            <div
              className="w-[465px] h-[618px] overflow-hidden text-[#231F1D] select-text"
              style={{
                padding: '9% 11% 8% 12%',
                boxSizing: 'border-box',
              }}
              onPointerDown={e => e.stopPropagation()}
            >
              {renderLeftPage(displayedSpread)}
            </div>
          </Html>
        )}

        {/* Right Page 4-Layer Paper-Cut Diorama */}
        <PaperCutSpread
          spreadIndex={displayedSpread}
          baseY={PAGE_TOP_Y + 0.003}
          visible={isOpen}
          paperBump={paper.bumpMap}
        />

        {/* Subtle bottom-right corner grab trigger so the recessed diorama stays 100% unobstructed at rest */}
        {isOpen && !isTurning && spreadIndex < SPREADS.length - 1 && (
          <mesh
            position={[PAGE_W - 0.18, PAGE_TOP_Y + 0.082, PAGE_H / 2 - 0.18]}
            rotation={[-Math.PI / 2, 0, 0]}
            onPointerOver={e => {
              e.stopPropagation();
              handleCornerHover(true);
            }}
            onPointerOut={() => handleCornerHover(false)}
            onPointerDown={e => {
              e.stopPropagation();
              handleCornerDragStart(e);
            }}
          >
            <planeGeometry args={[0.42, 0.42]} />
            <meshBasicMaterial color="#C5A059" transparent opacity={cornerHovered ? 0.16 : 0.0} depthWrite={false} />
          </mesh>
        )}

        {/* Animated / Draggable Turning Leaf (PageMesh with real-time vertex physics & PCF soft shadows) */}
        <PageMesh
          turnProgressRef={turnProgressRef}
          cornerPullRef={cornerPullRef}
          baseY={PAGE_TOP_Y + 0.078}
          paperMap={paper.rightMap}
          paperBump={paper.bumpMap}
          visible={isOpen && (isTurning || draggingCorner)}
          interactiveCorner={false}
        />

        {/* Hinged Front Hardcover (clickable to open when closed) */}
        <group
          ref={frontCoverPivotRef}
          position={[0, COVER_THICKNESS + BLOCK_HEIGHT + 0.005, 0]}
        >
          <mesh
            position={[coverW / 2, COVER_THICKNESS / 2, 0]}
            material={frontCoverMaterials}
            castShadow
            receiveShadow
            onClick={handleCoverClick}
            onPointerOver={e => {
              e.stopPropagation();
              if (!isOpen) setCoverHovered(true);
            }}
            onPointerOut={() => setCoverHovered(false)}
          >
            <boxGeometry args={[coverW, COVER_THICKNESS, coverH]} />
          </mesh>
        </group>
      </group>
    </>
  );
};

export const BookScene: React.FC<BookSceneProps> = props => {
  return (
    <div className="relative h-full w-full">
      <Canvas
        shadows="percentage"
        dpr={[1, 2]}
        camera={{ position: [0.35, 4.55, 3.15], fov: 36, near: 0.1, far: 40 }}
        gl={{
          antialias: true,
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.04,
        }}
      >
        <color attach="background" args={['#EAE4D7']} />
        <fog attach="fog" args={['#EAE4D7', 11, 22]} />
        <InnerBookWorld {...props} />
      </Canvas>

      {/* Subtle bottom-right peel hint when open and more pages remain */}
      {props.isOpen && props.spreadIndex < SPREADS.length - 1 && (
        <div className="pointer-events-none fixed bottom-20 right-6 hidden sm:flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.14em] text-[#231F1D]/55">
          <span>Drag corner or press → to turn</span>
        </div>
      )}
    </div>
  );
};
