/**
 * One 3D showroom scene for the whole site visit (laptops/desktops).
 *
 * The scene lives in the root layout (ShowroomSceneHost), not in the showroom page, so it can be
 * built while the visitor is still on the home page and survives page changes. When the showroom
 * page opens it borrows the already-built canvas (moves it into its own stage) and hands it back
 * when it closes — the wall is on screen the instant the page opens, with nothing left to set up.
 *
 * While no page is using it the scene is paused: nothing is drawn, the graphics card rests.
 */
import type { QualityTier } from "@/components/showroom/hooks/useDeviceTier";

export interface SceneProps {
  tier: QualityTier;
  paused: boolean;
  live: boolean;
  onTransition?: (phase: "in" | "out", progress: number) => void;
}

interface State {
  /** catalogue the scene is built for (null: none requested yet) */
  catalogId: string | null;
  /** every shoe of that catalogue is uploaded and drawn once */
  ready: boolean;
  /** a showroom page is showing the scene */
  inUse: boolean;
  /** bumps whenever the host's canvas node is (re)created — pages attach after it exists */
  nodeId: number;
  props: SceneProps;
}

const IDLE: SceneProps = { tier: "high", paused: true, live: false };

let state: State = { catalogId: null, ready: false, inUse: false, nodeId: 0, props: IDLE };
const listeners = new Set<() => void>();
const set = (patch: Partial<State>) => {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
};

/** The host's DOM node holding the canvas, and where it is parked while unused. */
let node: HTMLElement | null = null;
let parking: HTMLElement | null = null;

export const sceneHost = {
  getState: () => state,
  subscribe(fn: () => void) {
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  },

  /** Build (or keep) the scene for this catalogue. Safe to call repeatedly. */
  request(catalogId: string, tier?: QualityTier) {
    if (state.catalogId === catalogId) return;
    set({ catalogId, ready: false, props: { ...state.props, ...(tier ? { tier } : null) } });
  },
  /** called by the scene once every shoe is in */
  markReady(catalogId: string) {
    if (state.catalogId === catalogId) set({ ready: true });
  },

  /** props from the page using the scene */
  setProps(props: SceneProps) {
    set({ props });
  },

  registerNode(el: HTMLElement | null, park: HTMLElement | null) {
    node = el;
    parking = park;
    set({ nodeId: state.nodeId + 1 });
  },

  /** move the canvas into the page's stage */
  attach(target: HTMLElement): boolean {
    if (!node) return false;
    if (node.parentElement !== target) target.appendChild(node);
    set({ inUse: true });
    return true;
  },
  /** give the canvas back to its parking spot (paused) */
  detach() {
    if (node && parking && node.parentElement !== parking) parking.appendChild(node);
    set({ inUse: false, props: { ...state.props, paused: true, live: false, onTransition: undefined } });
  },
};
