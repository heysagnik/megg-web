"use client";

/**
 * Renders a shoe standing on a shelf, whatever its source:
 *   - ImageVisual  → photographic cut-out on a plane (current)
 *   - ModelVisual  → GLB (future; poster image stands in until that pipeline exists)
 *   - null         → clearly labelled placeholder card (never a substitute shoe)
 *
 * Photos are rendered unlit (MeshBasicMaterial, toneMapped=false) so the product's real
 * colours are reproduced exactly. Hover lift/scale and focus dimming are eased per frame
 * from interactionStore — no React re-renders. On the wall's entrance the shoe fades in and
 * lowers onto its shelf (wallIntro, see lib/showroom/showroomIntro.ts).
 */
import { Component, Suspense, use, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { useMask } from "@react-three/drei";
import * as THREE from "three";
import { localShowroomCopy, type Category, type ShoeView } from "@/lib/showroom/catalog";
import { colours, showroomConfig } from "@/lib/showroom/showroomConfig";
import { dim, hiddenShoe, interactionStore, lift } from "@/lib/showroom/interactionStore";
import { sceneClock } from "@/lib/showroom/sceneClock";
import { INTRO, wallIntro, worldPerPixel } from "@/lib/showroom/showroomIntro";
import { placeholderTexture, radialBlobTexture } from "./three/canvasTextures";
import { shelfMaskId } from "./GlassShelf";

export interface ShoeHandlers {
  onShoeOver?: (e: ThreeEvent<PointerEvent>) => void;
  onShoeOut?: (e: ThreeEvent<PointerEvent>) => void;
}

interface Props extends ShoeHandlers {
  index: number;
  category: Category;
  view?: ShoeView;
}

export interface ShoeFootprint {
  /** visible shoe length / height (world units) */
  width: number;
  height: number;
  /** full plane size including the transparent margin */
  planeW: number;
  planeH: number;
  /** y of the plane centre so the sole line sits exactly at y = 0 */
  centreY: number;
}

/** On-shelf geometry of a category's display, shared with the camera's focus framing. */
export function shoeFootprint(category: Category, view: ShoeView = "side-profile"): ShoeFootprint {
  const v = category.visual;
  if (!v) return { width: 0.26, height: 0.13, planeW: 0.26, planeH: 0.13, centreY: 0.065 };
  const asset = v.kind === "image" ? v.views[view] : v.poster;
  const width = category.shoeLengthCm / 100; // heel-to-toe in the side profile
  const planeW = width / (1 - 2 * asset.padX);
  const planeH = planeW / asset.aspect;
  const height = planeH * (1 - 2 * asset.padY);
  return { width, height, planeW, planeH, centreY: planeH / 2 - asset.padY * planeH };
}

export function ShoeProduct({ index, category, view = "side-profile", ...handlers }: Props) {
  const visual = category.visual;
  if (!visual) return <PlaceholderCard index={index} label={category.label} />;
  const asset = visual.kind === "model" ? visual.poster : visual.views[view];
  const fp = shoeFootprint(category, view);
  return (
    <ShoeErrorBoundary>
      <Suspense fallback={null}>
        <ImageShoe index={index} src={asset.src} thumb={asset.thumb} fp={fp} {...handlers} />
      </Suspense>
    </ShoeErrorBoundary>
  );
}

/* ------------------------------------------------------------------ */

const reflectionVertex = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`;
const reflectionFragment = /* glsl */ `
  uniform sampler2D uMap;
  uniform float uHeight;
  uniform float uPadY;
  uniform float uFade;
  uniform float uStrength;
  varying vec2 vUv;
  void main() {
    vec4 tex = texture2D(uMap, vUv);
    // The plane is flipped (scale.y = -1): uv.y = padY is the sole line on the glass surface.
    float dist = max(0.0, (vUv.y - uPadY) * uHeight);
    float fade = exp(-dist / uFade);
    // Float glass mirrors with a slight green-grey cast and loses some brightness
    vec3 tint = tex.rgb * vec3(0.78, 0.86, 0.83);
    gl_FragColor = vec4(tint, tex.a * fade * uStrength);
    #include <colorspace_fragment>
  }
`;

/** Hover: the shoe rises INTRO.hoverLiftPx on screen and grows a little. */
const LIFT = { scale: 0.04 };
const _shoeWorld = new THREE.Vector3();

/**
 * Light from the shoe enters the slab's top and bounces off its inner faces, so thick glass shows a
 * squashed, softened, green-tinted upside-down image of whatever stands on it inside its front edge.
 * It's the single strongest cue that the slab is solid glass rather than a coloured bar.
 */
const edgeFragment = /* glsl */ `
  uniform sampler2D uMap;
  uniform float uPadY;
  uniform float uStrength;
  uniform float uBlur;
  varying vec2 vUv;
  void main() {
    // top of the edge shows the sole, bottom shows the top of the shoe (mirror, squashed)
    float iy = uPadY + (1.0 - vUv.y) * (1.0 - 2.0 * uPadY);
    vec4 c = vec4(0.0);
    for (int i = -3; i <= 3; i++) c += texture2D(uMap, vec2(vUv.x + float(i) * uBlur, iy));
    c /= 7.0;
    vec3 tint = c.rgb * vec3(0.62, 0.84, 0.76) * 0.85;
    float a = c.a * uStrength * (0.55 + 0.45 * vUv.y);
    gl_FragColor = vec4(tint, a);
    #include <colorspace_fragment>
  }
`;
const DIM_COLOUR = new THREE.Color(colours.shoeDim);

const textureCache = new Map<string, Promise<THREE.Texture>>();
let warnedFallback = false;
/**
 * A shoe photo as a WebGL texture (cached per URL). WebGL may only use another site's image if
 * that site allows it (CORS); if the CDN refuses, the site's own copy is used instead, so the
 * wall never breaks.
 */
function loadShoeTexture(src: string): Promise<THREE.Texture> {
  let p = textureCache.get(src);
  if (!p) {
    const loader = new THREE.TextureLoader();
    p = loader
      .loadAsync(src)
      .catch((err) => {
        const local = localShowroomCopy(src);
        if (!local) throw err;
        if (!warnedFallback) {
          warnedFallback = true;
          console.warn(
            "[showroom] CDN image could not be used by the 3D wall (check the bucket's CORS policy); using the site's copy:",
            src,
          );
        }
        return loader.loadAsync(local);
      })
      .then((t) => {
        t.colorSpace = THREE.SRGBColorSpace;
        t.anisotropy = 8;
        return t;
      });
    textureCache.set(src, p);
  }
  return p;
}

/**
 * Start turning shoe photos into textures ahead of time (the home page calls this while the
 * visitor is still browsing), and/or wait for them: the wall is only revealed once every shoe
 * is ready, so no shelf ever appears empty. Failures resolve too (that shelf stays empty).
 */
export function warmShoeTextures(urls: string[]): Promise<void> {
  return Promise.allSettled(urls.map(loadShoeTexture)).then(() => undefined);
}

/** The photo URL each shelf's shoe is drawn from. */
export function wallPhotoUrls(categories: Category[]): string[] {
  return categories.flatMap((c) => {
    const v = c.visual;
    if (!v) return [];
    return [v.kind === "model" ? v.poster.thumb : v.views["side-profile"].thumb];
  });
}

/** Keeps one missing photo from taking the whole wall down: that shelf just stays empty. */
class ShoeErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: unknown) {
    console.warn("[showroom] shoe image failed to load", error);
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

/** Full-resolution texture for shelf `index`, loaded once it's hovered, zoomed into or next to the zoomed one. */
function useFullTexture(index: number, src: string | null): THREE.Texture | null {
  const [tex, setTex] = useState<THREE.Texture | null>(null);
  useEffect(() => {
    let cancelled = false;
    const check = () => {
      const f = interactionStore.getFocused();
      // hovered, zoomed into, or next to the zoomed shelf (one glide away)
      const near = interactionStore.getHoveredShelf() === index || (f !== null && Math.abs(f - index) <= 1);
      if (tex || !near || !src) return;
      loadShoeTexture(src)
        .then((t) => {
          if (cancelled) return;
          setTex(t);
          sceneClock.wake(400);
        })
        .catch(() => {}); // the wall keeps the image it already shows
    };
    check();
    const off = interactionStore.subscribe(check);
    return () => {
      cancelled = true;
      off();
    };
  }, [index, src, tex]);
  return tex;
}
const WHITE = new THREE.Color("#ffffff");

function ImageShoe({
  index,
  src,
  thumb,
  fp,
  onShoeOver,
  onShoeOut,
}: { index: number; src: string; thumb: string; fp: ShoeFootprint } & ShoeHandlers) {
  const { width, planeW, planeH, centreY } = fp;
  const stencil = useMask(shelfMaskId(index));
  // The wall shows the light 480px image (fast first paint); the full one replaces it the moment
  // this shelf is hovered or zoomed into — by then it's usually already in the browser cache.
  const small = use(loadShoeTexture(thumb));
  const full = useFullTexture(index, src === thumb ? null : src); // nothing to swap when both are one file
  const texture = full ?? small;
  // the scene draws on demand: draw the shoe as soon as its image has arrived
  useEffect(() => sceneClock.wake(1200), [texture]);

  const shoe = useRef<THREE.Group>(null);
  const shoeMat = useRef<THREE.MeshBasicMaterial>(null);
  const shadowWide = useRef<THREE.MeshBasicMaterial>(null);
  const shadowTight = useRef<THREE.Mesh>(null);
  const mirror = useRef<THREE.Mesh>(null);
  const edgeMesh = useRef<THREE.Mesh>(null);
  const { depth: shelfDepth, thickness: shelfH, shoeForward } = showroomConfig.shelf;

  const reflection = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uMap: { value: texture },
          uHeight: { value: planeH },
          uPadY: { value: (planeH / 2 - centreY) / planeH },
          uFade: { value: 0.12 },
          uStrength: { value: 0.9 },
        },
        vertexShader: reflectionVertex,
        fragmentShader: reflectionFragment,
        transparent: true,
        depthWrite: false,
        toneMapped: false,
        side: THREE.DoubleSide, // negative scale flips winding
        ...stencil, // only visible inside this shelf's glass top
      }),
    [texture, planeH, centreY, stencil],
  );

  const edge = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uMap: { value: texture },
          uPadY: { value: (planeH / 2 - centreY) / planeH },
          uStrength: { value: 0.45 },
          uBlur: { value: 0.006 },
        },
        vertexShader: reflectionVertex,
        fragmentShader: edgeFragment,
        transparent: true,
        depthWrite: false,
        toneMapped: false,
      }),
    [texture, planeH, centreY],
  );

  useFrame(({ camera, size }) => {
    const l = lift[index];
    const d = dim[index];
    const shown = wallIntro.items[index]?.shoe ?? 1;
    // pixel-sized moves (hover lift, entrance drop) converted at this shoe's distance from the camera
    let px = 0;
    if (shoe.current) {
      shoe.current.parent?.getWorldPosition(_shoeWorld);
      px = worldPerPixel((camera as THREE.PerspectiveCamera).fov, camera.position.distanceTo(_shoeWorld), size.height);
    }
    const drop = wallIntro.motion ? INTRO.item.shoeDropPx * px * (1 - shown) : 0;
    const rise = INTRO.hoverLiftPx * px * l + drop;
    // While its flying copy is on screen the shoe (and its reflections) leave the shelf
    const here = hiddenShoe.index !== index;
    if (shoe.current) shoe.current.visible = here;
    if (mirror.current) mirror.current.visible = here;
    if (edgeMesh.current) edgeMesh.current.visible = here;
    const s = 1 + LIFT.scale * l;
    if (shoe.current) {
      shoe.current.scale.setScalar(s);
      shoe.current.position.y = rise;
    }
    if (mirror.current) {
      // the reflection follows the shoe: mirrored lift goes down
      mirror.current.scale.set(s, -s, s);
      mirror.current.position.y = -centreY * s - rise;
    }
    if (shoeMat.current) {
      shoeMat.current.color.copy(WHITE).lerp(DIM_COLOUR, d * 0.85);
      shoeMat.current.opacity = shown;
    }
    // Lifted shoe: tighter shadow fades slightly, wide shadow spreads + darkens (higher, softer light)
    if (shadowWide.current) shadowWide.current.opacity = (0.55 - 0.15 * l) * (1 - 0.5 * d) * shown;
    if (shadowTight.current) {
      // contact line: what makes the sole read as resting on the glass; it vanishes on lift
      shadowTight.current.scale.set(1 - 0.1 * l, 1, 1);
      (shadowTight.current.material as THREE.MeshBasicMaterial).opacity = 0.8 * (1 - l) * shown;
    }
    reflection.uniforms.uStrength.value = (0.9 - 0.25 * l) * (1 - 0.6 * d) * shown;
    edge.uniforms.uStrength.value = (0.45 - 0.2 * l) * (1 - 0.7 * d) * shown;
  });

  const blob = radialBlobTexture();
  // The shoe's footprint runs from its near sole edge (z = 0, the photo's sole line) back ~10 cm.
  const footDepth = 0.1;

  return (
    <group>
      {/* Soft occlusion under the whole footprint */}
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.0005, -footDepth / 2]} renderOrder={1} raycast={() => null}>
        <planeGeometry args={[width * 1.05, footDepth * 1.25]} />
        <meshBasicMaterial ref={shadowWide} map={blob} color="#000" transparent opacity={0.55} depthWrite={false} />
      </mesh>
      {/* Tight contact line along the near sole edge */}
      <mesh ref={shadowTight} rotation-x={-Math.PI / 2} position={[0, 0.0007, -0.004]} renderOrder={1} raycast={() => null}>
        <planeGeometry args={[width * 0.94, 0.014]} />
        <meshBasicMaterial map={blob} color="#000" transparent opacity={0.8} depthWrite={false} />
      </mesh>

      {/* The shoe — sole line exactly on the glass; scaled from the sole so it lifts rather than sinks */}
      <group ref={shoe}>
        <mesh position={[0, centreY, 0]} renderOrder={1} onPointerOver={onShoeOver} onPointerOut={onShoeOut}>
          <planeGeometry args={[planeW, planeH]} />
          <meshBasicMaterial ref={shoeMat} map={texture} transparent toneMapped={false} alphaTest={0.01} />
        </mesh>
      </group>

      {/* Shoe seen inside the glass's front edge (internal reflection) */}
      <mesh ref={edgeMesh} position={[0, -shelfH / 2, shelfDepth / 2 - shoeForward + 0.0007]} renderOrder={4} material={edge} raycast={() => null}>
        <planeGeometry args={[planeW, shelfH * 0.82]} />
      </mesh>

      {/* Mirror reflection in the glass top (stencil-clipped to the slab) */}
      <mesh ref={mirror} position={[0, -centreY, 0]} scale={[1, -1, 1]} renderOrder={2} material={reflection} raycast={() => null}>
        <planeGeometry args={[planeW, planeH]} />
      </mesh>
    </group>
  );
}

function PlaceholderCard({ index, label }: { index: number; label: string }) {
  const tex = placeholderTexture(label, colours.placeholder);
  const mat = useRef<THREE.MeshBasicMaterial>(null);
  const w = 0.26;
  const h = w / 2;
  useFrame(() => {
    if (mat.current) mat.current.opacity = (1 - 0.7 * dim[index]) * (wallIntro.items[index]?.shoe ?? 1);
  });
  return (
    <mesh position={[0, h / 2 + 0.012, 0]} renderOrder={1}>
      <planeGeometry args={[w, h]} />
      <meshBasicMaterial ref={mat} map={tex} transparent toneMapped={false} depthWrite={false} />
    </mesh>
  );
}
