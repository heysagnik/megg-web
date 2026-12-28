"use client";

/**
 * One display unit on the wall: glass shelf + shoe + category name + its hit-zone.
 *
 * Two pointer targets, so the two hover effects are independent (brief §4B / §4C):
 *  - Unit hit-zone (invisible box around shelf + shoe) → shelf illumination
 *  - The shoe plane itself → shoe lift / scale / shadow
 * Click anywhere on the unit → focus (camera dolly). A drag is never treated as a click.
 */
import { memo, useCallback, useMemo, useRef } from "react";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import type { ShelfSlot } from "@/lib/showroom/showroomLayout";
import { colours, showroomConfig } from "@/lib/showroom/showroomConfig";
import { focusAmount, interactionStore } from "@/lib/showroom/interactionStore";
import { panStore } from "@/lib/showroom/panStore";
import { GlassShelf } from "./GlassShelf";
import { ShoeProduct, shoeFootprint } from "./ShoeProduct";
import { labelTexture } from "./three/canvasTextures";
import { INTRO, wallIntro, worldPerPixel } from "@/lib/showroom/showroomIntro";

interface Props {
  slot: ShelfSlot;
  index: number;
}

/** Viewing angle (radians, ≈7°) every shelf should appear to be seen from — the angle at which
 *  the glass top, contact shadow and reflection read clearly, matching the photo angle of the shoes. */
const VIEW_ELEVATION = 0.12;

/** Label centre below the glass top: slab thickness + its under-glow + one even gap. */
const LABEL_DROP = -(showroomConfig.shelf.thickness + 0.046);

function ShoeDisplayImpl({ slot, index }: Props) {
  const [x, y, z] = slot.position;
  const { category } = slot;
  const label = labelTexture(category.order, category.label, colours.label);
  const labelMat = useRef<THREE.MeshBasicMaterial>(null);
  const labelMesh = useRef<THREE.Mesh>(null);
  const labelWidth = 0.44;
  const { width: shelfW, depth } = showroomConfig.shelf;
  const { height: shoeH } = useMemo(() => shoeFootprint(category), [category]);

  const unit = useRef<THREE.Group>(null);

  useFrame(({ camera, size }) => {
    // Wall lettering is for browsing the wall; it steps back entirely in focus mode
    const shown = wallIntro.items[index]?.label ?? 1;
    if (labelMat.current) labelMat.current.opacity = Math.max(0, 1 - focusAmount.current * 2) * shown;
    // entrance: the name rises into place (pixel distance converted at this shelf's depth)
    if (labelMesh.current) {
      const below = wallIntro.motion && shown < 1
        ? INTRO.item.labelRisePx * (1 - shown) * worldPerPixel((camera as THREE.PerspectiveCamera).fov, camera.position.z - z, size.height)
        : 0;
      labelMesh.current.position.y = LABEL_DROP - below;
    }

    // Every row is seen from the same gentle angle above, even rows higher than the camera:
    // tilt the unit by the difference between that angle and the real one. Without this the
    // top row is seen from below (glass top, contact shadow and reflection hidden) and the
    // shoes read as flat cut-outs. The tilt eases out when a shoe is zoomed into.
    const g = unit.current;
    if (!g) return;
    const actual = Math.atan2(camera.position.y - y, camera.position.z - z);
    const correction = THREE.MathUtils.clamp(VIEW_ELEVATION - actual, -0.06, 0.24);
    g.rotation.x = correction * (1 - focusAmount.current);
  });

  const setCursor = (c: string) => {
    document.body.style.cursor = c;
  };

  // No stopPropagation here: the shoe plane behind this zone must still receive its own hover.
  const onUnitOver = useCallback(() => {
    if (panStore.isDragging()) return;
    interactionStore.setHoveredShelf(index);
    setCursor("pointer");
  }, [index]);

  const onUnitOut = useCallback(() => {
    if (interactionStore.getHoveredShelf() === index) interactionStore.setHoveredShelf(null);
    setCursor("");
  }, [index]);

  const onShoeOver = useCallback(() => {
    if (!panStore.isDragging()) interactionStore.setHoveredShoe(index);
  }, [index]);
  const onShoeOut = useCallback(() => interactionStore.setHoveredShoe(null), []);

  const onClick = useCallback((e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (panStore.wasDrag()) return; // finished a drag over this shoe — not a click
    // a click on the zoomed shoe opens its products, same as EXPLORE
    if (interactionStore.getFocused() === index) interactionStore.explore();
    else interactionStore.focus(index);
  }, [index]);

  // Hit-zone: covers the shelf and the space the shoe occupies, slightly generous
  const zoneH = shoeH + 0.06;
  const zoneW = shelfW + 0.04;

  return (
    <group name={`display-${category.slug}`}>
      {/* Shelf + shoe tilt together (see VIEW_ELEVATION) around the centre of the glass top */}
      <group ref={unit} position={[x, y, z]}>
        <GlassShelf index={index} position={[0, 0, 0]} />

        <group position={[0, 0, showroomConfig.shelf.shoeForward]}>
          <ShoeProduct index={index} category={category} onShoeOver={onShoeOver} onShoeOut={onShoeOut} />
        </group>

        {/* Name, centred under the slab's front edge at the same gap on every shelf: it sits in the
            slab's own plane and moves with it, so perspective can't push it off-centre */}
        <mesh ref={labelMesh} position={[0, LABEL_DROP, depth / 2 + 0.004]} raycast={() => null} renderOrder={5}>
          <planeGeometry args={[labelWidth, labelWidth * (96 / 1024)]} />
          <meshBasicMaterial ref={labelMat} map={label} transparent toneMapped={false} depthWrite={false} />
        </mesh>

        <mesh
          position={[0, zoneH / 2 - 0.03, depth / 2 + 0.01]}
          onPointerOver={onUnitOver}
          onPointerOut={onUnitOut}
          onClick={onClick}
        >
          <planeGeometry args={[zoneW, zoneH]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
        </mesh>
      </group>

    </group>
  );
}

export const ShoeDisplay = memo(ShoeDisplayImpl);
