"use client";

/**
 * Camera rig with two poses:
 *   wall  — framing from a fixed visible wall height; x follows the pan.
 *   focus — dolly in until the selected shoe fills ~62% of the viewport width (the reference
 *           shows the hero shoe large, neighbours still visible and cropped at the edges).
 * Transitions between poses are GSAP tweens on a plain pose object, so they are interruptible
 * (click another shoe mid-flight) and reversible. Reduced motion → near-instant cut.
 */
import { useEffect, useMemo, useRef, useSyncExternalStore } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import gsap from "gsap";
import * as THREE from "three";
import { showroomConfig } from "@/lib/showroom/showroomConfig";
import { computeShelfSlots, contentBounds, contentHalfWidth } from "@/lib/showroom/showroomLayout";
import { panStore } from "@/lib/showroom/panStore";
import { projector } from "@/lib/showroom/projector";
import { glowStore } from "@/lib/showroom/glowStore";
import { focusDrag, interactionStore } from "@/lib/showroom/interactionStore";
import { shoeFootprint } from "./ShoeProduct";

const FOCUS = {
  widthFill: 0.52, // shoe width as a fraction of viewport width (slab then spans ~80%)
  heightFill: 0.5, // never taller than this fraction of viewport height
  shoeScreenY: -0.03, // negative = shoe sits slightly above centre, leaving the lower band for the CTA
  cameraRise: 0.07, // camera slightly above the shoe, looking a touch down onto the glass
  duration: 1.1,
  /** shoe → neighbouring shoe while zoomed in */
  slideDuration: 0.8,
  /** how far the view leans with a drag before it moves on (fraction of the drag, and a cap in metres) */
  lean: 0.22,
  leanMax: 0.05,
};

const lookAt = new THREE.Vector3();

export function ShowroomCamera({ onTransition }: { onTransition?: (phase: "in" | "out", progress: number) => void }) {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const size = useThree((s) => s.size);
  const { fov, fit, rise, panMargin, panDamping } = showroomConfig.camera;
  const tanHalf = Math.tan(THREE.MathUtils.degToRad(fov / 2));
  const slots = useMemo(() => computeShelfSlots(), []);
  const bounds = useMemo(() => contentBounds(), []);

  /**
   * Wall framing: back off until every shelf fits both the width and the height of the screen,
   * centred in the space below the page heading.
   */
  const framing = useMemo(() => {
    const aspect = size.width / size.height;
    const top = bounds.maxY + fit.marginTop;
    const bottom = bounds.minY - fit.marginBottom;
    const needW = bounds.maxX - bounds.minX + 2 * fit.marginX;
    // the page heading owns the top `reserveTop` share of the screen: the shelves fit in the rest
    const r = fit.reserveTop;
    const visibleHeight = Math.max((top - bottom) / (1 - r), needW / aspect);
    const centreY = (top + bottom) / 2 + (r * visibleHeight) / 2;
    return {
      visibleHeight,
      distance: visibleHeight / 2 / tanHalf,
      lookY: centreY,
      camY: centreY + rise,
    };
  }, [size.width, size.height, bounds, fit, rise, tanHalf]);
  const frame = useRef(framing);
  frame.current = framing;

  /** Mutable pose the camera follows each frame. */
  const pose = useRef({ x: 0, y: framing.camY, z: framing.distance, lx: 0, ly: framing.lookY });
  const tween = useRef<gsap.core.Tween | null>(null);
  const placed = useRef(false);
  const lean = useRef({ x: 0, y: 0 });
  const mode = useRef<"wall" | "focus" | "transition">("wall");

  const focused = useSyncExternalStore(interactionStore.subscribe, interactionStore.getFocused, () => null);

  useEffect(() => {
    camera.fov = fov;
    camera.near = 0.02;
    camera.far = 30;
    camera.updateProjectionMatrix();
  }, [camera, fov]);

  useEffect(() => {
    const aspect = size.width / size.height;
    const halfVisibleWidth = (framing.visibleHeight / 2) * aspect;
    panStore.setLimit(contentHalfWidth() + panMargin - halfVisibleWidth); // 0 when the wall fits
    panStore.worldPerPixel = (halfVisibleWidth * 2) / size.width;
  }, [size.width, size.height, framing, panMargin]);

  // Let the DOM ask where a shelf's shoe image is on screen (for the flying shoe)
  const gl = useThree((st) => st.gl);
  useEffect(() => {
    const v = new THREE.Vector3();
    projector.rectOf = (i: number) => {
      const slot = slots[i];
      if (!slot) return null;
      const fp = shoeFootprint(slot.category);
      const [x, y, z] = slot.position;
      const zz = z + showroomConfig.shelf.shoeForward;
      const canvas = gl.domElement.getBoundingClientRect();
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      for (const [cx, cy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        v.set(x + (cx * fp.planeW) / 2, y + fp.centreY + (cy * fp.planeH) / 2, zz).project(camera);
        const sx = canvas.left + ((v.x + 1) / 2) * canvas.width;
        const sy = canvas.top + ((1 - v.y) / 2) * canvas.height;
        minX = Math.min(minX, sx); maxX = Math.max(maxX, sx);
        minY = Math.min(minY, sy); maxY = Math.max(maxY, sy);
      }
      return new DOMRect(minX, minY, maxX - minX, maxY - minY);
    };
    return () => {
      projector.rectOf = () => null;
    };
  }, [camera, gl, slots]);

  // React to focus changes
  const prevFocused = useRef<number | null>(null);
  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // Moving between zoomed-in shoes is a shorter, direct glide along the wall (no zoom out)
    const sliding = prevFocused.current !== null && focused !== null;
    prevFocused.current = focused;
    const duration = reduced ? 0.01 : sliding ? FOCUS.slideDuration : FOCUS.duration;
    tween.current?.kill();

    if (focused !== null) {
      const slot = slots[focused];
      const { width, height } = shoeFootprint(slot.category);
      const aspect = size.width / size.height;
      const distW = width / FOCUS.widthFill / aspect / 2 / tanHalf;
      const distH = height / FOCUS.heightFill / 2 / tanHalf;
      const dist = Math.max(distW, distH);
      const visibleH = 2 * dist * tanHalf;
      const [sx, sy, sz] = slot.position;
      const shoeCentreY = sy + height / 2;
      const ly = shoeCentreY + FOCUS.shoeScreenY * visibleH;

      panStore.setEnabled(false);
      mode.current = "transition";
      tween.current = gsap.to(pose.current, {
        x: sx,
        lx: sx,
        y: ly + FOCUS.cameraRise,
        z: sz + showroomConfig.shelf.shoeForward + dist,
        ly,
        duration,
        ease: sliding ? "power2.inOut" : "power3.inOut",
        onUpdate() {
          if (!sliding) onTransition?.("in", this.progress());
        },
        onComplete() {
          mode.current = "focus";
        },
      });
    } else if (placed.current) {
      // Return to the wall at the position of the shoe we were looking at
      const returnX = THREE.MathUtils.clamp(pose.current.x, -panStore.getLimit(), panStore.getLimit());
      panStore.setTarget(returnX);
      mode.current = "transition";
      tween.current = gsap.to(pose.current, {
        x: returnX,
        lx: returnX,
        y: frame.current.camY,
        z: frame.current.distance,
        ly: frame.current.lookY,
        duration: reduced ? 0.01 : FOCUS.duration * 0.9,
        ease: "power3.inOut",
        onUpdate() {
          onTransition?.("out", this.progress());
        },
        onComplete() {
          mode.current = "wall";
          panStore.setEnabled(true);
        },
      });
    }
    return () => {
      tween.current?.kill();
    };
    // size intentionally excluded: resize during focus re-frames on next focus change
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focused]);

  useFrame((_, dt) => {
    const step = Math.min(dt, 1 / 20);
    const p = pose.current;

    if (!placed.current && panStore.getLimit() >= 0) {
      p.x = p.lx = panStore.getTarget();
      placed.current = true;
    }

    if (mode.current === "wall") {
      const k = 1 - Math.pow(1 - panDamping, step * 60);
      p.x = THREE.MathUtils.lerp(p.x, panStore.getTarget(), k);
      p.lx = p.x;
      // keeps framing correct after a resize
      p.z = frame.current.distance;
      p.y = frame.current.camY;
      p.ly = frame.current.lookY;
    }

    // Lean with a drag while zoomed in (eases back to 0 when released)
    const perPx = (2 * Math.max(p.z, 0.2) * tanHalf) / size.height;
    const tx = THREE.MathUtils.clamp(-focusDrag.x * perPx * FOCUS.lean, -FOCUS.leanMax, FOCUS.leanMax);
    const ty = THREE.MathUtils.clamp(focusDrag.y * perPx * FOCUS.lean, -FOCUS.leanMax, FOCUS.leanMax);
    const kl = 1 - Math.exp(-14 * step);
    lean.current.x += (tx - lean.current.x) * kl;
    lean.current.y += (ty - lean.current.y) * kl;
    const ox = lean.current.x;
    const oy = lean.current.y;

    camera.position.set(p.x + ox, p.y + oy, p.z);
    camera.lookAt(lookAt.set(p.lx + ox, p.ly + oy, 0));
    panStore.report(p.x);
    glowStore.step(step);
    interactionStore.step(step);
  });

  return null;
}
