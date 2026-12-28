"use client";

/**
 * WebGL root for the desktop showroom. Loaded with next/dynamic (ssr: false), so the 3D
 * bundle is never downloaded by phones/tablets, which get a DOM showroom instead (Phase 5).
 */
import { useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { AdaptiveDpr, Preload } from "@react-three/drei";
import * as THREE from "three";
import { computeShelfSlots } from "@/lib/showroom/showroomLayout";
import { colours, showroomConfig } from "@/lib/showroom/showroomConfig";
import { panStore } from "@/lib/showroom/panStore";
import { interactionStore } from "@/lib/showroom/interactionStore";
import { sceneClock } from "@/lib/showroom/sceneClock";
import type { QualityTier } from "@/components/showroom/hooks/useDeviceTier";
import { ShowroomEnvironment } from "./ShowroomEnvironment";
import { ShowroomCamera } from "./ShowroomCamera";
import { ShowroomLighting } from "./ShowroomLighting";
import { ShoeDisplay } from "./ShoeDisplay";
import { wallPhotoUrls, warmShoeTextures } from "./ShoeProduct";
import { INTRO } from "@/lib/showroom/showroomIntro";

interface Props {
  /** stop rendering while the scene is fully covered (category page open) */
  paused?: boolean;
  /** draw every frame (during the page transitions); otherwise frames are drawn only on change */
  live?: boolean;
  tier: QualityTier;
  onReady?: () => void;
  onTransition?: (phase: "in" | "out", progress: number) => void;
}

export default function ShowroomScene({ tier, onReady, onTransition, paused = false, live = false }: Props) {
  const slots = useMemo(() => computeShelfSlots(), []);

  // Reveal the wall only when every shoe photo is ready and has been drawn once — never an
  // empty shelf. (When the home page warmed them up, this is immediate.)
  const onReadyRef = useRef(onReady);
  onReadyRef.current = onReady;
  useEffect(() => {
    let live = true;
    // all shoes together; on a very slow connection don't hold the wall back beyond 1.5 s
    const all = warmShoeTextures(wallPhotoUrls(slots.map((s) => s.category)));
    void Promise.race([all, new Promise((r) => setTimeout(r, INTRO.preloadMaxMs))])
      .then(() => sceneClock.rendered())
      .then(() => sceneClock.rendered())
      .then(() => {
        if (live) onReadyRef.current?.();
      });
    return () => {
      live = false;
    };
  }, [slots]);

  return (
    <Canvas
      dpr={[1, showroomConfig.dpr[tier]]}
      gl={{ antialias: true, powerPreference: "high-performance", alpha: false, stencil: true }}
      camera={{ fov: showroomConfig.camera.fov, position: [0, 0, 4] }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1;
        gl.setClearColor(colours.clear);
      }}
      frameloop={paused ? "never" : live ? "always" : "demand"}
      onPointerMissed={() => {
        // Click on empty wall while focused → back. Ignore the end of a drag.
        if (!panStore.wasDrag()) interactionStore.unfocus();
      }}
    >
      <KeepAwake paused={paused} />
      <ShowroomCamera onTransition={onTransition} />
      <ShowroomLighting />
      <ShowroomEnvironment slots={slots} />
      {slots.map((slot, i) => (
        <ShoeDisplay key={slot.category.slug} slot={slot} index={i} />
      ))}
      <AdaptiveDpr pixelated={false} />
      <Preload all />
    </Canvas>
  );
}

/**
 * Draws frames only while the wall is in motion. Input on the page, store changes and explicit
 * `sceneClock.wake()` calls open a short window of continuous frames; when it closes the last
 * frame stays on screen and nothing is drawn until the next change, so an idle wall costs nothing.
 */
function KeepAwake({ paused }: { paused: boolean }) {
  const invalidate = useThree((s) => s.invalidate);
  const until = useRef(0);

  useEffect(() => {
    const wake = (ms: number) => {
      until.current = Math.max(until.current, performance.now() + ms);
      invalidate();
    };
    sceneClock.setHandler(wake);
    wake(3000); // first frames: textures upload, camera settles on its starting view
    const onInput = () => wake(1600);
    const events = ["pointermove", "pointerdown", "pointerup", "wheel", "keydown", "resize"] as const;
    events.forEach((e) => window.addEventListener(e, onInput, { passive: true }));
    const offFocus = interactionStore.subscribe(() => wake(2600)); // camera dolly + glow settle
    return () => {
      sceneClock.setHandler(null);
      events.forEach((e) => window.removeEventListener(e, onInput));
      offFocus();
    };
  }, [invalidate]);

  // coming back from the category page: render the return trip
  useEffect(() => {
    if (!paused) {
      until.current = Math.max(until.current, performance.now() + 3000);
      invalidate();
    }
  }, [paused, invalidate]);

  useFrame(() => {
    if (performance.now() < until.current) invalidate();
    // this runs just before the frame is drawn: report it once the frame is out
    requestAnimationFrame(() => sceneClock.frameDone());
  });
  return null;
}
