"use client";

/**
 * The showroom wall + reflection environment.
 *
 * The wall is a single shader plane. Lighting that would otherwise need 13+ real lights
 * (downlight pools above each shelf, the soft shadow each shelf casts, and the warm-white spill
 * on hover) is evaluated analytically in the fragment shader — one draw call, no shadow maps.
 */
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Environment, Lightformer } from "@react-three/drei";
import * as THREE from "three";
import { colours, showroomConfig } from "@/lib/showroom/showroomConfig";
import type { ShelfSlot } from "@/lib/showroom/showroomLayout";
import { glowStore } from "@/lib/showroom/glowStore";
import { focusAmount, interactionStore } from "@/lib/showroom/interactionStore";
import { wallIntro } from "@/lib/showroom/showroomIntro";

const MAX_SHELVES = 16;

const vertex = /* glsl */ `
  varying vec2 vWorld;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xy;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const fragment = /* glsl */ `
  uniform vec3 uBase;
  uniform vec3 uShadow;
  uniform vec3 uGlow;
  uniform vec3 uShelves[${MAX_SHELVES}]; // x, y(top surface), glow 0..1
  uniform float uShelfIn[${MAX_SHELVES}]; // entrance: 0 = shelf not there yet (no shadow, no light), 1 = in place
  uniform int uCount;
  uniform float uShelfWidth;
  uniform vec3 uFocus; // x, y of focused shelf, amount 0..1
  uniform float uFocusFloor; // wall brightness far from the focused shelf
  uniform float uFalloff;
  uniform float uPoolGain;
  uniform float uGlowGain;
  varying vec2 vWorld;

  float hash(vec2 p) {
    p = fract(p * vec2(234.34, 435.345));
    p += dot(p, p + 34.23);
    return fract(p.x * p.y);
  }

  float gauss(vec2 d, vec2 s) {
    vec2 q = d / s;
    return exp(-dot(q, q));
  }

  void main() {
    vec2 p = vWorld;

    // Base wall with a gentle vertical falloff (darker toward floor and ceiling)
    float vertical = smoothstep(1.6, 0.0, abs(p.y + 0.12));
    vec3 col = uBase * (uFalloff + (1.0 - uFalloff) * vertical);

    float pools = 0.0;
    float shade = 0.0;
    float glowAmt = 0.0;

    for (int i = 0; i < ${MAX_SHELVES}; i++) {
      if (i >= uCount) break;
      vec3 s = uShelves[i];
      float present = uShelfIn[i];
      vec2 d = p - s.xy;

      // Warm downlight wash centred just above each shelf
      pools += gauss(d - vec2(0.0, 0.14), vec2(0.3, 0.24));

      // Soft shadow the glass casts on the wall directly below it
      float under = gauss(d - vec2(0.0, -0.045), vec2(uShelfWidth * 0.5, 0.05));
      shade += under * present;

      // Light refracted through the slab lands as a faint green-white line just under its shadow
      float caustic = gauss(d - vec2(0.0, -0.034), vec2(uShelfWidth * 0.46, 0.005));
      col += vec3(0.30, 0.42, 0.37) * caustic * 0.07 * present;

      // Light spill: hugs the underside, spreads down and slightly sideways
      float spill = gauss(d - vec2(0.0, -0.05), vec2(uShelfWidth * 0.62, 0.09));
      float core  = gauss(d - vec2(0.0, -0.016), vec2(uShelfWidth * 0.5, 0.018));
      glowAmt += s.z * present * (spill * 0.42 + core * 0.6);
    }

    col *= (1.0 - uPoolGain * 0.45) + uPoolGain * clamp(pools, 0.0, 1.4);
    col = mix(col, uShadow, clamp(shade, 0.0, 1.0) * 0.42);
    col = mix(col, uGlow, clamp(glowAmt * uGlowGain, 0.0, 0.85));

    // Focus: darken the room, keep a soft pool of light around the selected shelf
    float keep = gauss(p - uFocus.xy - vec2(0.0, 0.08), vec2(0.42, 0.3));
    col *= mix(1.0, uFocusFloor + (1.0 - uFocusFloor) * keep, uFocus.z);

    // Plaster grain, fixed to the wall so it pans with the camera
    float n = hash(floor(p * 900.0)) - 0.5;
    col += n * 0.012;

    gl_FragColor = vec4(col, 1.0);
  }
`;

function srgbVector(hex: string) {
  // Shader outputs display-space colour directly (toneMapped=false), so pass sRGB values as-is.
  const c = new THREE.Color();
  c.setStyle(hex, THREE.SRGBColorSpace);
  return new THREE.Vector3(...c.convertLinearToSRGB().toArray());
}

export function ShowroomEnvironment({ slots }: { slots: ShelfSlot[] }) {
  const material = useRef<THREE.ShaderMaterial>(null);

  const uniforms = useMemo(() => {
    const shelves = Array.from({ length: MAX_SHELVES }, (_, i) => {
      const s = slots[i];
      return new THREE.Vector3(s ? s.position[0] : 0, s ? s.position[1] : 0, 0);
    });
    const { shelf } = showroomConfig;
    return {
      uBase: { value: srgbVector(colours.wall) },
      uShadow: { value: srgbVector(colours.wallShadow) },
      uGlow: { value: srgbVector(colours.glow) },
      uShelves: { value: shelves },
      uShelfIn: { value: Array.from({ length: MAX_SHELVES }, () => 1) },
      uCount: { value: Math.min(slots.length, MAX_SHELVES) },
      uShelfWidth: { value: shelf.width },
      uFocus: { value: new THREE.Vector3(0, 0, 0) },
      uFocusFloor: { value: colours.focusRoomFloor },
      uFalloff: { value: colours.wallFalloff },
      uPoolGain: { value: colours.wallPoolGain },
      uGlowGain: { value: colours.glowGain },
    };
  }, [slots]);

  useFrame(() => {
    const f = interactionStore.getFocused();
    if (f !== null && slots[f]) uniforms.uFocus.value.set(slots[f].position[0], slots[f].position[1], 0);
    uniforms.uFocus.value.z = focusAmount.current;
    const shelves = uniforms.uShelves.value;
    const shelfIn = uniforms.uShelfIn.value;
    for (let i = 0; i < slots.length && i < MAX_SHELVES; i++) {
      shelves[i].z = glowStore.current[i];
      shelfIn[i] = wallIntro.items[i]?.shelf ?? 1;
    }
  });

  return (
    <>
      <mesh position={[0, -0.1, 0]} renderOrder={-1}>
        <planeGeometry args={[9, 4.4]} />
        <shaderMaterial
          ref={material}
          vertexShader={vertex}
          fragmentShader={fragment}
          uniforms={uniforms}
          toneMapped={false}
          depthWrite
        />
      </mesh>

      {/* Studio reflection map for the glass — built from light cards, no HDR download. */}
      <Environment resolution={128} frames={1}>
        <color attach="background" args={[colours.envBackground]} />
        <Lightformer form="rect" intensity={2.2} color="#fff4e8" position={[0, 3, 2]} rotation-x={Math.PI / 2} scale={[8, 1.2, 1]} />
        <Lightformer form="rect" intensity={0.8} color="#ffffff" position={[0, 0.5, 5]} scale={[10, 0.4, 1]} />
        <Lightformer form="rect" intensity={0.5} color="#ffb27a" position={[-5, 0.5, 1]} rotation-y={Math.PI / 2} scale={[3, 1.5, 1]} />
        <Lightformer form="rect" intensity={0.5} color="#ffb27a" position={[5, 0.5, 1]} rotation-y={-Math.PI / 2} scale={[3, 1.5, 1]} />
      </Environment>
    </>
  );
}
