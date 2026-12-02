import { activeLayout, categories, type Category } from "@/lib/showroom/catalog";
import { showroomConfig } from "./showroomConfig";

export interface ShelfSlot {
  category: Category;
  /** Centre of the glass top surface. */
  position: [number, number, number];
  row: number;
  column: number;
}

/** Positions every category on the wall. Pure function so DOM + 3D share one layout. */
export function computeShelfSlots(list: Category[] = categories): ShelfSlot[] {
  const { columnSpacing, rowY, staggerSecondRow } = showroomConfig.layout;
  const rows = activeLayout.rows;
  const { depth, wallGap } = showroomConfig.shelf;
  const z = wallGap + depth / 2;
  const slots: ShelfSlot[] = [];
  const sorted = [...list].sort((a, b) => a.order - b.order);

  let index = 0;
  rows.forEach((count, row) => {
    // Each row is centred; with stagger on, odd rows of equal length are shifted half a column
    // (rows of different length, e.g. 7 over 6, are naturally staggered by centring alone).
    const widest = Math.max(...rows);
    // Split the half-column offset between the rows (−¼ / +¼) so the wall stays centred.
    const equalRows = rows.length > 1 && rows.every((r) => r === widest);
    const shift = staggerSecondRow && equalRows ? (row % 2 === 1 ? 1 : -1) * (columnSpacing / 4) : 0;
    const startX = -((count - 1) * columnSpacing) / 2 + shift;
    for (let column = 0; column < count && index < sorted.length; column++, index++) {
      slots.push({
        category: sorted[index],
        position: [startX + column * columnSpacing, rowY[row] ?? rowY[0] - row * (rowY[0] - rowY[1]), z],
        row,
        column,
      });
    }
  });
  return slots;
}

/** Horizontal half-extent of all shelves (for camera pan limits). */
export function contentHalfWidth(): number {
  const { columnSpacing } = showroomConfig.layout;
  const rows = activeLayout.rows;
  const widest = Math.max(...rows);
  const equalStagger = showroomConfig.layout.staggerSecondRow && rows.length > 1 && rows.every((r) => r === widest);
  return ((widest - 1) * columnSpacing) / 2 + showroomConfig.shelf.width / 2 + (equalStagger ? columnSpacing / 4 : 0);
}

/** Tallest shoe on the wall (boots ≈ 21 cm) and the label drawn under each shelf, in metres. */
const TALLEST_SHOE = 0.23;
const LABEL_DROP = 0.11;

/** Bounding box of everything on the wall: shelves, shoes and labels. Used to frame the camera. */
export function contentBounds() {
  const slots = computeShelfSlots();
  const half = showroomConfig.shelf.width / 2;
  const xs = slots.map((s) => s.position[0]);
  const ys = slots.map((s) => s.position[1]);
  return {
    minX: Math.min(...xs) - half,
    maxX: Math.max(...xs) + half,
    minY: Math.min(...ys) - LABEL_DROP,
    maxY: Math.max(...ys) + TALLEST_SHOE,
  };
}

export type Direction = "left" | "right" | "up" | "down";

/**
 * The shelf you'd move to from `index` in a direction, in wall order.
 *  left / right — previous / next shelf (continues onto the next row, like reading)
 *  up / down    — the shelf in the row above / below whose position is closest horizontally
 * Returns null at the edge of the wall.
 */
export function neighbourOf(index: number, dir: Direction, slots: ShelfSlot[] = computeShelfSlots()): number | null {
  const here = slots[index];
  if (!here) return null;
  if (dir === "left") return index > 0 ? index - 1 : null;
  if (dir === "right") return index < slots.length - 1 ? index + 1 : null;
  const row = here.row + (dir === "down" ? 1 : -1);
  let best: number | null = null;
  let bestDist = Infinity;
  slots.forEach((s, i) => {
    if (s.row !== row) return;
    const d = Math.abs(s.position[0] - here.position[0]);
    // ties go to the left-hand shelf, so up-then-down returns to where you started
    if (d < bestDist - 1e-6) {
      bestDist = d;
      best = i;
    }
  });
  return best;
}
