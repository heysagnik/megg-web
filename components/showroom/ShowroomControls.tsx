"use client";

/**
 * Input → pan / back.
 *  - Wheel (vertical or horizontal), click-drag, ← / → pan the wall.
 *  - Esc returns from focus.
 *  - Zoomed in: drag, swipe/scroll or arrow keys move to the neighbouring shelf (left/right/up/down).
 * A press only becomes a drag after moving DRAG_THRESHOLD px; until then pointer events flow
 * to the 3D scene untouched so hover and click keep working. (Capturing the pointer on
 * press would swallow the scene's click.)
 */
import { useEffect, type RefObject } from "react";
import { panStore } from "@/lib/showroom/panStore";
import { browsing, focusDrag, interactionStore } from "@/lib/showroom/interactionStore";
import { neighbourOf, type Direction } from "@/lib/showroom/showroomLayout";

const DRAG_THRESHOLD = 6;
/** Zoomed in: how far a drag must travel (px) to move to the next shelf. */
const SLIDE_DISTANCE = 70;
/** Zoomed in: accumulated wheel/trackpad delta that counts as one swipe. */
const WHEEL_STEP = 60;
/** A swipe ends once wheel events stop for this long (absorbs trackpad momentum). */
const WHEEL_GESTURE_END_MS = 240;
/** Never take two swipe steps closer together than this (≈ the glide time). */
const MIN_STEP_GAP_MS = 650;

/** Move the zoomed-in view one shelf in a direction (no-op at the wall's edge). */
export function slideFocus(dir: Direction) {
  const f = interactionStore.getFocused();
  if (f === null) return;
  const next = neighbourOf(f, dir);
  if (next !== null) interactionStore.focus(next);
}

export function usePanControls(target: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const el = target.current;
    if (!el) return;

    // Zoomed-in swipe: one step per gesture, however long the trackpad keeps sending momentum.
    let wheelX = 0;
    let wheelY = 0;
    let wheelLocked = false;
    let wheelTimer = 0;
    let lastWheel = 0;
    let lastStep = 0;
    const onFocusWheel = (e: WheelEvent) => {
      // The lock lifts once the gesture (incl. trackpad momentum) has gone quiet…
      window.clearTimeout(wheelTimer);
      wheelTimer = window.setTimeout(() => {
        wheelLocked = false;
      }, WHEEL_GESTURE_END_MS);
      // …while slow, separate scroll ticks still add up (reset only after a real pause)
      const now = performance.now();
      if (now - lastWheel > 700) wheelX = wheelY = 0;
      lastWheel = now;
      if (wheelLocked) return;
      // Shift+wheel on a mouse scrolls sideways
      const dx = e.shiftKey && !e.deltaX ? e.deltaY : e.deltaX;
      const dy = e.shiftKey && !e.deltaX ? 0 : e.deltaY;
      wheelX += dx;
      wheelY += dy;
      if (Math.max(Math.abs(wheelX), Math.abs(wheelY)) < WHEEL_STEP) return;
      if (now - lastStep < MIN_STEP_GAP_MS) return; // one swipe = one shelf, even on slow machines
      lastStep = now;
      wheelLocked = true;
      const goX = Math.abs(wheelX) > Math.abs(wheelY);
      const sign = goX ? wheelX : wheelY;
      wheelX = wheelY = 0;
      if (goX) slideFocus(sign > 0 ? "right" : "left");
      else slideFocus(sign > 0 ? "down" : "up");
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault(); // the showroom is a fixed stage — never scroll the page behind it
      if (interactionStore.getFocused() !== null) return onFocusWheel(e);
      if (panStore.getLimit() === 0) return;
      const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      panStore.nudge(delta * panStore.worldPerPixel * 0.9);
    };

    let pressed = false;
    let startX = 0;
    let startY = 0;
    let lastX = 0;
    let pointerId = -1;

    const onDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      pressed = true;
      startX = lastX = e.clientX;
      startY = e.clientY;
      pointerId = e.pointerId;
      panStore.resetGesture();
    };

    // Zoomed in: drag in any direction; the view leans with the drag, and moves a shelf on release.
    const onFocusMove = (e: PointerEvent) => {
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      if (!panStore.isDragging() && Math.hypot(dx, dy) > DRAG_THRESHOLD) {
        panStore.setDragging(true); // also stops the release counting as a click (which would close the zoom)
        el.setPointerCapture(pointerId);
        el.style.cursor = "grabbing";
      }
      if (panStore.isDragging()) {
        focusDrag.x = dx;
        focusDrag.y = dy;
      }
    };
    const onFocusUp = (e: PointerEvent) => {
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      focusDrag.x = focusDrag.y = 0;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < SLIDE_DISTANCE) return;
      // dragging the wall left brings the shelf on the right into view, like a swipe
      if (Math.abs(dx) > Math.abs(dy)) slideFocus(dx < 0 ? "right" : "left");
      else slideFocus(dy < 0 ? "down" : "up");
    };

    const onMove = (e: PointerEvent) => {
      if (!pressed) return;
      if (interactionStore.getFocused() !== null) return onFocusMove(e);
      if (!panStore.isDragging() && Math.abs(e.clientX - startX) > DRAG_THRESHOLD) {
        panStore.setDragging(true);
        interactionStore.setHoveredShelf(null);
        interactionStore.setHoveredShoe(null);
        el.setPointerCapture(pointerId);
        el.style.cursor = "grabbing";
      }
      if (panStore.isDragging()) {
        panStore.nudge(-(e.clientX - lastX) * panStore.worldPerPixel);
      }
      lastX = e.clientX;
    };
    const onUp = (e: PointerEvent) => {
      if (pressed && panStore.isDragging() && interactionStore.getFocused() !== null) onFocusUp(e);
      pressed = false;
      focusDrag.x = focusDrag.y = 0;
      if (panStore.isDragging()) {
        panStore.setDragging(false);
        if (el.hasPointerCapture(pointerId)) el.releasePointerCapture(pointerId);
        el.style.cursor = "";
      }
    };
    const onKey = (e: KeyboardEvent) => {
      // Category page open: the wall ignores the keyboard (Esc there belongs to the listing's filter panel)
      if (browsing.on) return;
      if (e.key === "Escape") interactionStore.unfocus();
      const f = interactionStore.getFocused();
      if (f !== null) {
        // In focus mode the arrows move to the neighbouring shelf in that direction
        const dir = ({ ArrowRight: "right", ArrowLeft: "left", ArrowUp: "up", ArrowDown: "down" } as const)[
          e.key as "ArrowRight" | "ArrowLeft" | "ArrowUp" | "ArrowDown"
        ];
        if (dir) {
          e.preventDefault();
          slideFocus(dir);
        }
        return;
      }
      if (e.key === "ArrowRight") panStore.nudge(0.44);
      if (e.key === "ArrowLeft") panStore.nudge(-0.44);
    };

    el.addEventListener("wheel", onWheel, { passive: false });
    el.addEventListener("pointerdown", onDown);
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerup", onUp);
    el.addEventListener("pointercancel", onUp);
    window.addEventListener("keydown", onKey);
    return () => {
      el.removeEventListener("wheel", onWheel);
      el.removeEventListener("pointerdown", onDown);
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerup", onUp);
      el.removeEventListener("pointercancel", onUp);
      window.removeEventListener("keydown", onKey);
      window.clearTimeout(wheelTimer);
      focusDrag.x = focusDrag.y = 0;
    };
  }, [target]);
}
