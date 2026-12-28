"use client";

/**
 * One thick, clear glass slab, modelled on the product reference photo.
 *
 * Built from layered faces rather than real refraction (which costs an extra full render pass
 * and would only refract a flat wall here):
 *   - top surface: near-clear with bright arrises (edges) + a stencil mask so the shoe's mirror
 *     reflection appears only inside the glass top, exactly like a real reflection
 *   - front face: polished top/bottom arrises with a see-through green-grey body
 *   - end faces: strong green (light travelling through the slab's length)
 *   - a faint physical-material box for live environment glints
 *   - hover/focus: warm-white LED line along the bottom arris + warm ends; the spill on the wall
 *     is drawn by the wall shader (ShowroomEnvironment)
 *   - entrance: fades in and widens from the centre (wallIntro, see lib/showroom/showroomIntro.ts)
 */
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Mask, RoundedBox } from "@react-three/drei";
import * as THREE from "three";
import { colours, showroomConfig } from "@/lib/showroom/showroomConfig";
import { glowStore } from "@/lib/showroom/glowStore";
import { dim } from "@/lib/showroom/interactionStore";
import { INTRO, wallIntro } from "@/lib/showroom/showroomIntro";
import { glassEndTexture, glassFrontTexture, glassTopTexture, glowSpillTexture } from "./three/canvasTextures";

interface Props {
  index: number;
  position: [number, number, number];
}

/** Stencil id for a shelf's top surface (1-based; 0 means "no mask"). */
export const shelfMaskId = (index: number) => index + 1;

const noRaycast = () => null;

export function GlassShelf({ index, position }: Props) {
  const { width, depth, thickness } = showroomConfig.shelf;
  const { glow } = colours;

  const front = glassFrontTexture(colours.glass);
  const end = glassEndTexture(colours.glass);
  const top = glassTopTexture(colours.glass);

  const faceMats = useRef<THREE.MeshBasicMaterial[]>([]);
  const endMats = useRef<THREE.MeshBasicMaterial[]>([]);
  const glowMat = useRef<THREE.MeshBasicMaterial>(null);
  const haloMat = useRef<THREE.MeshBasicMaterial>(null);
  const innerMat = useRef<THREE.MeshBasicMaterial>(null);
  const spill = glowSpillTexture();
  const glassMat = useRef<THREE.MeshPhysicalMaterial>(null);
  const slab = useRef<THREE.Group>(null);

  const tints = useMemo(
    () => ({ white: new THREE.Color("#ffffff"), warm: new THREE.Color("#fff0dc"), mix: new THREE.Color() }),
    [],
  );

  useFrame(() => {
    const g = glowStore.current[index] ?? 0;
    const d = dim[index] ?? 0;
    const shown = wallIntro.items[index]?.shelf ?? 1;
    if (slab.current) slab.current.scale.x = wallIntro.motion ? INTRO.item.shelfScaleFrom + (1 - INTRO.item.shelfScaleFrom) * shown : 1;
    const fade = (1 - 0.6 * d) * shown;
    faceMats.current.forEach((m) => {
      if (m) m.opacity = fade;
    });
    endMats.current.forEach((m) => {
      if (!m) return;
      m.opacity = fade;
      m.color.copy(tints.mix.copy(tints.white).lerp(tints.warm, g * 0.75));
    });
    if (glowMat.current) glowMat.current.opacity = g * fade;
    if (haloMat.current) haloMat.current.opacity = 0.75 * g * fade;
    if (innerMat.current) innerMat.current.opacity = 0.55 * g * fade;
    if (glassMat.current) {
      glassMat.current.envMapIntensity = (1.2 + 0.6 * g) * fade;
      glassMat.current.opacity = 0.06 * shown;
    }
  });

  const [x, y, z] = position;
  const h = thickness;
  const register = (list: React.RefObject<THREE.MeshBasicMaterial[]>, i: number) => (m: THREE.MeshBasicMaterial | null) => {
    if (m) list.current[i] = m;
  };

  return (
    <group ref={slab} position={[x, y - h / 2, z]}>
      {/* Stencil: the top surface, so reflections are clipped to the glass */}
      <Mask id={shelfMaskId(index)} position={[0, h / 2, 0]} rotation-x={-Math.PI / 2} renderOrder={0}>
        <planeGeometry args={[width, depth]} />
      </Mask>

      {/* Env-mapped body for live specular glints */}
      <RoundedBox args={[width, h, depth]} radius={0.0025} smoothness={3} renderOrder={2} raycast={noRaycast}>
        <meshPhysicalMaterial
          ref={glassMat}
          color="#d8ece6"
          transparent
          opacity={0.06}
          roughness={0.02}
          metalness={0}
          clearcoat={1}
          clearcoatRoughness={0.01}
          envMapIntensity={1.2}
          depthWrite={false}
        />
      </RoundedBox>

      {/* Top surface (arrises + faint tint) */}
      <mesh position={[0, h / 2 + 0.0002, 0]} rotation-x={-Math.PI / 2} renderOrder={3} raycast={noRaycast}>
        <planeGeometry args={[width, depth]} />
        <meshBasicMaterial ref={register(faceMats, 0)} map={top} transparent toneMapped={false} depthWrite={false} />
      </mesh>

      {/* Front face */}
      <mesh position={[0, 0, depth / 2 + 0.0002]} renderOrder={3} raycast={noRaycast}>
        <planeGeometry args={[width, h]} />
        <meshBasicMaterial ref={register(faceMats, 1)} map={front} transparent toneMapped={false} depthWrite={false} />
      </mesh>

      {/* End faces */}
      {[-1, 1].map((side, i) => (
        <mesh
          key={side}
          position={[(side * width) / 2 + side * 0.0002, 0, 0]}
          rotation-y={(side * Math.PI) / 2}
          renderOrder={3}
          raycast={noRaycast}
        >
          <planeGeometry args={[depth, h]} />
          <meshBasicMaterial ref={register(endMats, i)} map={end} transparent toneMapped={false} depthWrite={false} />
        </mesh>
      ))}

      {/* Hover/focus: light from the LED below fills the glass edge, brightest at the bottom */}
      <mesh position={[0, 0, depth / 2 + 0.0009]} rotation-z={Math.PI} renderOrder={4} raycast={noRaycast}>
        <planeGeometry args={[width * 0.985, h]} />
        <meshBasicMaterial
          ref={innerMat}
          map={spill}
          color={glow}
          transparent
          opacity={0}
          blending={THREE.AdditiveBlending}
          toneMapped={false}
          depthWrite={false}
        />
      </mesh>

      {/* Hover/focus: warm light line along the bottom arris (LED under the glass) */}
      <mesh position={[0, -h / 2 + 0.0012, depth / 2 + 0.0006]} renderOrder={4} raycast={noRaycast}>
        <planeGeometry args={[width * 0.96, 0.0016]} />
        <meshBasicMaterial
          ref={glowMat}
          color={glow}
          transparent
          opacity={0}
          toneMapped={false}
          depthWrite={false}
        />
      </mesh>

      {/* Soft halo just under the slab so the line reads as light, not a stripe */}
      <mesh position={[0, -h / 2 - 0.008, depth / 2 + 0.0004]} renderOrder={4} raycast={noRaycast}>
        <planeGeometry args={[width * 1.02, 0.02]} />
        <meshBasicMaterial
          ref={haloMat}
          map={spill}
          color={glow}
          transparent
          opacity={0}
          toneMapped={false}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
}
