import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { ThreeEvent, useFrame } from '@react-three/fiber';

export const PAGE_W = 2.42;
export const PAGE_H = 3.22;
const SEG_X = 48;
const SEG_Z = 32;

interface PageMeshProps {
  /** 0 = resting flat on right page, 1 = turned completely to left page */
  turnProgressRef: React.MutableRefObject<number>;
  /** 0..1 corner peel amount when dragging or hovering the outer corner */
  cornerPullRef: React.MutableRefObject<number>;
  /** Base Y elevation above tabletop */
  baseY: number;
  paperMap: THREE.CanvasTexture;
  paperBump: THREE.CanvasTexture;
  visible?: boolean;
  interactiveCorner?: boolean;
  onCornerHover?: (hovering: boolean) => void;
  onCornerDragStart?: (e: ThreeEvent<PointerEvent>) => void;
}

/**
 * High-segment turning leaf with real-time vertex deformation:
 * parabolic spine lift + gravity sag + pointer corner curl + warm subsurface light transmission,
 * casting real-time curved PCF soft shadows onto the spread below.
 */
export const PageMesh: React.FC<PageMeshProps> = ({
  turnProgressRef,
  cornerPullRef,
  baseY,
  paperMap,
  paperBump,
  visible = true,
  interactiveCorner = false,
  onCornerHover,
  onCornerDragStart,
}) => {
  const meshRef = useRef<THREE.Mesh>(null);
  const matRef = useRef<THREE.MeshStandardMaterial>(null);
  const lastState = useRef({ progress: -1, pull: -1 });

  const { geometry, basePositions } = useMemo(() => {
    const geo = new THREE.PlaneGeometry(PAGE_W, PAGE_H, SEG_X, SEG_Z);
    // Shift left edge to spine (x = 0) and lay flat on XZ plane
    geo.translate(PAGE_W / 2, 0, 0);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const base = new Float32Array(pos.array.length);
    base.set(pos.array as Float32Array);
    return { geometry: geo, basePositions: base };
  }, []);

  useEffect(() => {
    return () => {
      geometry.dispose();
    };
  }, [geometry]);

  useFrame(() => {
    if (!visible) return;
    const progress = THREE.MathUtils.clamp(turnProgressRef.current, 0, 1);
    const pull = THREE.MathUtils.clamp(cornerPullRef.current, 0, 1);

    if (
      Math.abs(progress - lastState.current.progress) < 0.0004 &&
      Math.abs(pull - lastState.current.pull) < 0.0004
    ) {
      return;
    }
    lastState.current.progress = progress;
    lastState.current.pull = pull;

    const pos = geometry.attributes.position as THREE.BufferAttribute;
    const arr = pos.array as Float32Array;
    const count = pos.count;

    const baseAngle = progress * Math.PI;
    const turnSin = Math.sin(baseAngle);

    for (let i = 0; i < count; i++) {
      const ix = i * 3;
      const origX = basePositions[ix]; // 0 .. PAGE_W
      const origZ = basePositions[ix + 2]; // -PAGE_H/2 .. +PAGE_H/2

      const u = origX / PAGE_W; // 0 at spine -> 1 at outer fore-edge
      const v = (origZ + PAGE_H / 2) / PAGE_H; // 0 at head -> 1 at bottom corner

      // Parabolic spine lift (gentle arch rising out of the binding gutter)
      const spineArch = Math.sin(u * Math.PI) * 0.068 * (1 - 0.25 * turnSin);

      // Gravity sag & flexible paper lag across the turn arc
      const lagAngle = -0.36 * turnSin * u * u + 0.16 * turnSin * u * (v - 0.35);
      // Pointer corner peel curls the bottom-right corner upward gracefully
      const cornerWeight = Math.max(0, u - 0.32) * Math.max(0, v - 0.28) * 2.1;
      const cornerCurl = pull * cornerWeight * 0.62;

      const theta = THREE.MathUtils.clamp(baseAngle + lagAngle + cornerCurl, 0, Math.PI);
      const gravitySag = -0.11 * turnSin * Math.sin(u * Math.PI);

      // Rotate around spine (Z axis): x' = r * cos(theta), y' = r * sin(theta)
      const x = origX * Math.cos(theta);
      const y = origX * Math.sin(theta) + spineArch + gravitySag + pull * cornerWeight * 0.16;
      // Subtle foreshortening ripple along Z during mid-turn
      const z = origZ - turnSin * u * u * 0.035;

      arr[ix] = x;
      arr[ix + 1] = y;
      arr[ix + 2] = z;
    }

    pos.needsUpdate = true;
    geometry.computeVertexNormals();

    // Warm subsurface cotton-rag light transmission when the leaf lifts into sunlight
    if (matRef.current) {
      const liftGlow = Math.min(1, turnSin * 1.15 + pull * 0.45);
      matRef.current.emissiveIntensity = liftGlow * 0.19;
    }
  });

  if (!visible) return null;

  return (
    <mesh
      ref={meshRef}
      geometry={geometry}
      position={[0, baseY, 0]}
      castShadow
      receiveShadow
      onPointerOver={e => {
        if (!interactiveCorner) return;
        e.stopPropagation();
        onCornerHover?.(true);
      }}
      onPointerOut={() => {
        if (!interactiveCorner) return;
        onCornerHover?.(false);
      }}
      onPointerDown={e => {
        if (!interactiveCorner) return;
        e.stopPropagation();
        onCornerDragStart?.(e);
      }}
    >
      <meshStandardMaterial
        ref={matRef}
        map={paperMap}
        bumpMap={paperBump}
        bumpScale={0.008}
        roughness={0.85}
        metalness={0.0}
        color="#FAF6EE"
        emissive="#FFDDB5"
        emissiveIntensity={0}
        side={THREE.DoubleSide}
      />
    </mesh>
  );
};
