import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import { SPREADS } from '../config/spreads';
import { createDioramaTextures } from '../lib/textures';
import { PAGE_H, PAGE_W } from './PageMesh';

interface PaperCutSpreadProps {
  spreadIndex: number;
  baseY: number;
  visible: boolean;
  paperBump: THREE.CanvasTexture;
}

// Recessed die-cut diorama aperture dimensions on the right page
const WINDOW_W = PAGE_W * 0.72;
const WINDOW_H = PAGE_H * 0.68;
const LAYER_SPACING = 0.015; // Exact 0.015 unit spacing between Z-spaced paper layers
const MAT_THICKNESS = 0.072; // Recessed mat depth enveloping all 4 cut layers

/**
 * 4-Layer Paper-Cut Diorama housed inside a recessed archival die-cut frame
 * on the right-hand page, with 0.015 unit inter-layer spacing, subtle drop shadows,
 * and smooth pointer-tilt parallax.
 */
export const PaperCutSpread: React.FC<PaperCutSpreadProps> = ({
  spreadIndex,
  baseY,
  visible,
  paperBump,
}) => {
  const spread = SPREADS[spreadIndex] || SPREADS[0];
  const layerRefs = useRef<(THREE.Group | null)[]>([null, null, null, null]);
  const backdropRef = useRef<THREE.Mesh>(null);

  // Pre-generate all 4 spread diorama bundles procedurally once via OffscreenCanvas
  const bundles = useMemo(() => SPREADS.map((_, i) => createDioramaTextures(i)), []);

  useEffect(() => {
    return () => {
      bundles.forEach(b => {
        b.backdrop.dispose();
        b.layers.forEach(t => t.dispose());
      });
    };
  }, [bundles]);

  const activeBundle = bundles[spreadIndex] || bundles[0];

  // Smooth mouse-tilt parallax across the 4 paper layers
  useFrame(state => {
    if (!visible) return;
    const px = THREE.MathUtils.clamp(state.pointer.x, -1, 1);
    const py = THREE.MathUtils.clamp(state.pointer.y, -1, 1);

    if (backdropRef.current) {
      backdropRef.current.position.x = THREE.MathUtils.lerp(backdropRef.current.position.x, -px * 0.012, 0.08);
      backdropRef.current.position.z = THREE.MathUtils.lerp(backdropRef.current.position.z, py * 0.012, 0.08);
    }

    for (let i = 0; i < 4; i++) {
      const grp = layerRefs.current[i];
      if (!grp) continue;
      // Deeper layers shift subtly less; foreground layers respond more crisply
      const factor = (i + 1) * 0.018;
      grp.position.x = THREE.MathUtils.lerp(grp.position.x, px * factor, 0.09);
      grp.position.z = THREE.MathUtils.lerp(grp.position.z, -py * factor, 0.09);
    }
  });

  if (!visible) return null;

  const sideMarginW = (PAGE_W - WINDOW_W) / 2;
  const topMarginH = (PAGE_H - WINDOW_H) / 2 - 0.1;
  const bottomMarginH = (PAGE_H - WINDOW_H) / 2 + 0.1;
  const windowCenterZ = -0.1;

  return (
    <group position={[PAGE_W * 0.5, baseY, 0]}>
      {/* Recessed inner floor backdrop */}
      <mesh
        ref={backdropRef}
        position={[0, 0.004, windowCenterZ]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow
      >
        <planeGeometry args={[WINDOW_W + 0.04, WINDOW_H + 0.04]} />
        <meshStandardMaterial
          map={activeBundle.backdrop}
          roughness={0.9}
          metalness={0}
        />
      </mesh>

      {/* 4 Z-spaced paper-cut layers (0.015 unit spacing) with inter-layer drop shadows */}
      {activeBundle.layers.map((tex, idx) => {
        const layerY = 0.004 + LAYER_SPACING * (idx + 1);
        return (
          <group
            key={`${spread.id}-layer-${idx}`}
            ref={el => {
              layerRefs.current[idx] = el;
            }}
            position={[0, layerY, windowCenterZ]}
          >
            {/* Subtle inter-layer contact drop shadow cast onto the paper layer below */}
            <mesh position={[0.014, -0.0045, 0.016]} rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[WINDOW_W, WINDOW_H]} />
              <meshBasicMaterial
                map={tex}
                color="#14100D"
                transparent
                opacity={0.22 + idx * 0.04}
                alphaTest={0.35}
                depthWrite={false}
              />
            </mesh>

            {/* Archival matte cut-paper plane */}
            <mesh rotation={[-Math.PI / 2, 0, 0]} castShadow receiveShadow>
              <planeGeometry args={[WINDOW_W, WINDOW_H]} />
              <meshStandardMaterial
                map={tex}
                bumpMap={paperBump}
                bumpScale={0.005}
                transparent
                alphaTest={0.4}
                roughness={0.86}
                metalness={0}
                side={THREE.DoubleSide}
              />
            </mesh>
          </group>
        );
      })}

      {/* Recessed Die-Cut Archival Mat Frame (4 physical bevel strips surrounding window) */}
      <group position={[0, MAT_THICKNESS / 2, 0]}>
        {/* Top border */}
        <mesh
          position={[0, 0, -PAGE_H / 2 + topMarginH / 2]}
          castShadow
          receiveShadow
        >
          <boxGeometry args={[PAGE_W - 0.08, MAT_THICKNESS, topMarginH]} />
          <meshStandardMaterial color="#FAF6EE" bumpMap={paperBump} bumpScale={0.006} roughness={0.86} />
        </mesh>
        {/* Bottom border */}
        <mesh
          position={[0, 0, PAGE_H / 2 - bottomMarginH / 2]}
          castShadow
          receiveShadow
        >
          <boxGeometry args={[PAGE_W - 0.08, MAT_THICKNESS, bottomMarginH]} />
          <meshStandardMaterial color="#FAF6EE" bumpMap={paperBump} bumpScale={0.006} roughness={0.86} />
        </mesh>
        {/* Left border */}
        <mesh
          position={[-PAGE_W / 2 + sideMarginW / 2 + 0.02, 0, windowCenterZ]}
          castShadow
          receiveShadow
        >
          <boxGeometry args={[sideMarginW - 0.02, MAT_THICKNESS, WINDOW_H + 0.01]} />
          <meshStandardMaterial color="#FAF6EE" bumpMap={paperBump} bumpScale={0.006} roughness={0.86} />
        </mesh>
        {/* Right border */}
        <mesh
          position={[PAGE_W / 2 - sideMarginW / 2 - 0.02, 0, windowCenterZ]}
          castShadow
          receiveShadow
        >
          <boxGeometry args={[sideMarginW - 0.02, MAT_THICKNESS, WINDOW_H + 0.01]} />
          <meshStandardMaterial color="#FAF6EE" bumpMap={paperBump} bumpScale={0.006} roughness={0.86} />
        </mesh>

        {/* Fine gold-ink recessed inner frame hairline */}
        <mesh position={[0, MAT_THICKNESS / 2 + 0.001, windowCenterZ]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.001, 0.0011, 4]} />
          <meshBasicMaterial visible={false} />
        </mesh>
      </group>

      {/* Fine-press plate caption & right-page folio metadata */}
      <Html
        transform
        position={[0, MAT_THICKNESS + 0.006, PAGE_H / 2 - bottomMarginH * 0.48]}
        rotation={[-Math.PI / 2, 0, 0]}
        distanceFactor={3.15}
        style={{ pointerEvents: 'none', userSelect: 'none' }}
      >
        <div className="w-[340px] text-center text-[#231F1D]">
          <div className="flex items-center justify-center gap-2 mb-1">
            <span className="h-px w-6 bg-[#231F1D]/25" />
            <span className="font-mono text-[9.5px] uppercase tracking-[0.18em] text-[#8C5A3C]">
              {spread.phaseName} · {spread.timeLabel}
            </span>
            <span className="h-px w-6 bg-[#231F1D]/25" />
          </div>
          <p className="font-display italic text-[14px] leading-snug text-[#231F1D]/90">
            {spread.dioramaCaption}
          </p>
          <div className="mt-1.5 flex items-center justify-center gap-1.5">
            {spread.layers.map((hex, i) => (
              <span
                key={hex + i}
                className="inline-block h-2 w-2 rounded-full border border-[#231F1D]/20"
                style={{ backgroundColor: hex }}
                title={`Layer ${i}: ${hex}`}
              />
            ))}
          </div>
          <div className="folio-number mt-1.5">{spread.folioRight}</div>
        </div>
      </Html>
    </group>
  );
};
