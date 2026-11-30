/**
 * All tunable numbers for the desktop showroom in one place (metres, radians, hex colours).
 * Derived from the reference video analysis — see docs/PHASE-1-BLUEPRINT.md §1.
 */
export const showroomConfig = {
  layout: {
    /** Shelves per row: 5 + 4 + 3 = 12 categories, all visible at once (no panning). */
    rows: [5, 4, 3] as const,
    /** Centre-to-centre spacing between shelves on a row. */
    columnSpacing: 0.5,
    /** Y of each row's glass top surface (room for the tallest shoe — boots — plus its label). */
    rowY: [0.39, 0.02, -0.35] as const,
    /** Rows are centred, so shorter rows sit between the shelves above (a pyramid, not a grid). */
    staggerSecondRow: true,
  },

  shelf: {
    // Thick, clear slab proportions from the product reference photo (slab ≈ 1.45× shoe length)
    width: 0.42,
    depth: 0.2,
    thickness: 0.018,
    /** Shoe stands forward of the slab centre: the photo's sole line is the near side of the shoe. */
    shoeForward: 0.04,
    /** Gap between wall and back edge of the glass. */
    wallGap: 0.004,
  },

  camera: {
    fov: 22,
    /**
     * The camera backs off until the whole wall fits the screen, whatever its shape.
     * Margins are in metres around the shelves; reserveTop is the share of the screen height kept for
     * the page heading (which is sized in vh, so the share holds on any screen).
     */
    fit: { marginX: 0.09, marginTop: 0.03, marginBottom: 0.04, reserveTop: 0.17 },
    /** Camera sits this far above the centre of the wall, looking slightly down onto the glass. */
    rise: 0.15,
    /** Extra pan room past the outermost shelves (only used if the wall is ever wider than the screen). */
    panMargin: 0.04,
    /** 0..1 — how quickly the camera eases toward the pan target each frame. */
    panDamping: 0.085,
  },

  /** Active palette. Switch to "dark" for the original charcoal showroom (also swap the
   *  matching block in app/globals.css so the page chrome follows). */
  theme: "dark" as ThemeName,

  /** Max device-pixel-ratio by quality tier. */
  dpr: { high: 2, medium: 1.5, low: 1 },
} as const;

export type ShowroomConfig = typeof showroomConfig;

export const palettes = {
  light: {
    /** Showroom wall. Lighting in the wall shader brightens it above shelves to near-white. */
    wall: "#dedad6",
    /** Soft shadow each slab casts on the wall below it */
    wallShadow: "#a29c96",
    /** Renderer clear colour (only seen past the wall's edges) */
    clear: "#e6e3df",
    /** Colour of the room the glass reflects */
    envBackground: "#c9c4be",
    glow: "#ffe3c2",
    label: "rgba(40, 35, 31, 0.55)",
    placeholder: "rgba(40, 35, 31, 0.38)",
    /** What other shoes fade toward while one is in focus */
    shoeDim: "#d4d0cb",
    /** Wall brightness away from the focused shelf (1 = no dimming) */
    focusRoomFloor: 0.8,
    /** Wall lighting contrast: brightness at floor/ceiling (1 = flat), and strength of the light pools */
    wallFalloff: 0.9,
    wallPoolGain: 0.1,
    /** Strength of the light spill on the wall */
    glowGain: 0.6,
    /** Glass on a light wall reads by its green-grey edges rather than bright highlights */
    glass: { arris: "92,128,117", body: "120,158,146", end: "78,140,118", highlight: "255,255,255" },
  },
  dark: {
    wall: "#272624", // warm dark grey (Claude dark-mode background, #262624)
    wallShadow: "#141413",
    clear: "#1f1e1d",
    envBackground: "#1a1a19",
    glow: "#ffe3c2", // warm white (~3000 K) shelf lighting
    label: "rgba(255, 255, 255, 0.92)",
    placeholder: "rgba(240, 232, 224, 0.42)",
    shoeDim: "#4a4643",
    focusRoomFloor: 0.32,
    wallFalloff: 0.62,
    wallPoolGain: 0.32,
    glowGain: 0.5,
    glass: { arris: "236,252,246", body: "120,160,148", end: "96,170,146", highlight: "255,255,255" },
  },
} as const;

export type ThemeName = keyof typeof palettes;
export type Palette = (typeof palettes)[ThemeName];

/** Colours for the active theme. */
export const colours: Palette = palettes[showroomConfig.theme];
