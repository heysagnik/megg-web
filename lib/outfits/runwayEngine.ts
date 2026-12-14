/* RunwayEngine — the imperative controller behind the Shop-by-Outfit runway.
   Ported from the "Try the Look" runway: ring / classic carousel maths, springs,
   autoplay, drag, cursor and the "View look" popup. Differences from the
   original: the ring's looks stand closer together, with graded depth blur
   (sharp front look, softer with every slot back), and no bag, size pickers or pins — every piece
   links out to its product page.
   It never touches React state. */

type Mode = 'ring' | 'classic';

type Body = {
  el: HTMLElement;
  hit: HTMLButtonElement;
  a: number; // body number 0..N-1
  w: number;
  // classic-line spring state
  x: number;
  g: number;
  v: number;
  goal: number;
  from: number;
  trip: boolean;
  blur: number; // last applied blur (px), so the style is only written on change
};

type Drag = {
  id: number;
  x0: number;
  y0: number;
  t: number;
  active: boolean;
  samples: { x: number; time: number }[];
};

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const mod = (a: number, n: number) => ((a % n) + n) % n;
const TAU = Math.PI * 2;

/** Bodies on the ring: 16 slots. Fewer than 8 looks are repeated to fill them;
 * 8 or more each stand once (spare slots stay empty at the back). */
const RING_MIN_BODIES = 16;
/** Gap between neighbours as a fraction of a full turn (1/16 = 22.5°): smaller = closer. */
const RING_SLOT_ANGLE = TAU / 16;
/** Depth blur: px added per slot away from the front look, and its ceiling. */
const RING_BLUR_PER_SLOT = 1.5;
const RING_BLUR_MAX = 7;
/**
 * Phones and tablets (below this width) get the compact ring: the front look
 * centred and larger, neighbours close behind it, the outer ones cropped by
 * the screen edges. Wider screens keep the full ring with the side panel.
 */
const COMPACT_MAX_W = 1023;
const COMPACT_SLOT_ANGLE = TAU / 12;
const COMPACT_RADIUS = 0.62; // × stage width: smaller = neighbours overlap more
const COMPACT_PERSPECTIVE = 0.7; // × stage width: smaller = steeper depth
const COMPACT_FRONT_SCALE = 1.12;
const COMPACT_BLUR_PER_SLOT = 2.5;
// Phones: a stiffer spring so a swipe lands quickly.
const COMPACT_STIFFNESS = 1.5;
/** Popup close: how long the look takes to fly back onto the runway. */
const UNZOOM_MS = 420;
/** The intro waits for the visible looks' images (so the ring never walks in half-empty), but no longer than this. */
const REVEAL_WAIT_MS = 1200;
/** Phones/tablets: looks either side of the front one that are on screen at the start. */
const REVEAL_NEAR = 3;
/** Spring settle threshold (in slots): well under a pixel, so the ring stops as soon as the eye does. */
const SETTLE = 0.004;
/** Wheel/trackpad: a gesture ends after this long without events (its momentum counts as the same gesture). */
const WHEEL_GESTURE_GAP_MS = 220;
/** Wheel/trackpad: horizontal travel that turns the ring (one look per gesture). */
const WHEEL_STEP = 24;
// Swipe/drag: light to start, one look per gesture.
/** Sideways travel (px) before the ring takes over from page scrolling. */
const DRAG_START_PX = 5;
/** How much more sideways than vertical a gesture must be to count as a swipe. */
const DRAG_AXIS_RATIO = 1.05;
/** The ring moves this much faster than the finger/pointer, so a short drag shows the next look coming. */
const DRAG_GAIN_TOUCH = 1.35;
const DRAG_GAIN_MOUSE = 1.8;
/** On release, a drag this far (px) or this fast (px/ms) moves to the next look. */
const SWIPE_MIN_PX = 16;
const SWIPE_MIN_SPEED = 0.15;
/** Space (px) kept between the outermost looks and the stage's side edges. */
const RING_SIDE_PAD = 32;

export class RunwayEngine {
  private readonly el: HTMLElement;
  private readonly ac = new AbortController();
  private stage!: HTMLElement;
  private actors!: HTMLElement;
  private heroes: HTMLElement[] = [];
  private bodies: Body[] = [];
  private ticks: HTMLElement[] = [];
  private panels: HTMLElement[] = [];
  private panel!: HTMLElement;
  private live!: HTMLElement;
  private pieces!: HTMLElement;
  private autoBtn!: HTMLElement;
  private cursor!: HTMLElement;
  private lb!: HTMLElement;
  private lbStage!: HTMLElement;

  // settings (read from data attributes)
  private n = 0;
  private N = 0;
  private K = 95;
  private lag = 0.04;
  private speed = 5000;
  private reduce = false;
  private start = 1.15;
  private ar = 0.5625; // model photo width / height
  private mAx = 0.3; // phone line: x of the front look, as a fraction of the stage

  // carousel state
  private index = -1;
  private target = 0;
  private cur = 0;
  private vel = 0;
  private mode: Mode = 'ring';
  private mobile: boolean | null = null;
  private W = 0;
  private H = 0;
  private fs = 1;
  private unit = 120;
  private still = false;
  private raf = 0;
  private last = 0;
  private visible = false;
  private revealed = false;
  private vh = 0;
  private vw = 0;

  // interaction state
  private drag: Drag | null = null;
  private dragging = false;
  private suppressUntil = 0;
  private wheelAcc = 0;
  private wheelLast = 0;
  private wheelUsed = false;
  private playing = false;
  private engaged = false;
  private panelHover = false;
  private zoomed = false;
  private zoomHero: HTMLElement | null = null;
  /** The runway body hidden while the closing popup flies back onto it. */
  private unzoomBody: HTMLElement | null = null;

  // timers / observers
  private timer = 0;
  private lbTimer = 0;
  private resizeTimer = 0;
  private observers: { disconnect(): void }[] = [];

  // cursor
  private cRaf = 0;
  private cx = 0;
  private cy = 0;
  private ctx = 0;
  private cty = 0;
  private cOn = false;

  constructor(el: HTMLElement) {
    this.el = el;
  }

  /* ------------------------------------------------------------------ */
  /* Lifecycle                                                           */
  /* ------------------------------------------------------------------ */

  init(): void {
    const el = this.el;
    const q = <T extends HTMLElement>(s: string) => el.querySelector<T>(s)!;
    const qa = <T extends HTMLElement>(s: string) => Array.from(el.querySelectorAll<T>(s));
    const signal = this.ac.signal;

    this.stage = q('[data-rw-stage]');
    this.actors = q('[data-rw-actors]');
    this.heroes = qa('[data-rw-hero]');
    this.ticks = qa('[data-rw-tick]');
    this.panels = qa('[data-rw-panel]');
    this.panel = q('.rw__panel');
    this.live = q('[data-rw-live]');
    this.pieces = q('[data-rw-pieces]');
    this.autoBtn = q('[data-rw-auto]');
    this.cursor = q('[data-rw-cursor]');
    this.lb = q('[data-rw-lb]');
    this.lbStage = q('[data-rw-lb-stage]');

    const feel = el.dataset.feel ?? 'balanced';
    this.K = feel === 'snappy' ? 160 : feel === 'relaxed' ? 70 : 125;
    this.lag = feel === 'snappy' ? 0.025 : feel === 'relaxed' ? 0.06 : 0.04;
    this.speed = Number(el.dataset.speed) || 5000;
    this.ar = Number(el.dataset.ar) || 0.5625;
    this.reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.start = this.reduce ? 0 : 1.15;

    // Bodies: the originals plus clones so the ring is always full.
    const originals = qa('[data-rw-model]');
    this.n = originals.length;
    // A body's look is (body % n), so N must be a multiple of n: repeat only small sets.
    this.N = this.n * 2 >= RING_MIN_BODIES ? this.n : this.n * Math.ceil(RING_MIN_BODIES / this.n);
    const all = [...originals];
    for (let a = this.n; a < this.N; a++) {
      const clone = originals[a % this.n].cloneNode(true) as HTMLElement;
      clone.setAttribute('data-rw-clone', '');
      this.actors.appendChild(clone);
      all.push(clone);
    }
    this.bodies = all.map((bodyEl, a) => {
      bodyEl.dataset.body = String(a);
      return {
        el: bodyEl,
        hit: bodyEl.querySelector<HTMLButtonElement>('.rw__hit')!,
        a,
        w: 0,
        x: 0, g: 0, v: 0, goal: 0, from: 0, trip: false,
        blur: 0,
      };
    });
    this.cur = -this.start;

    // Images appear in one step once decoded (clones share their look's image).
    const decoded = new Map(
      [...el.querySelectorAll<HTMLImageElement>('[data-model-image]')].map((img) => [img, this.decode(img)] as const),
    );

    // Custom cursor: only for a real mouse.
    if (matchMedia('(hover: hover) and (pointer: fine)').matches) el.classList.add('rw--cursor');

    el.classList.add('rw--js');
    this.measure();
    this.setIndex(0);

    // The intro waits only for the looks on screen at the start (all on wide screens,
    // the front one and its neighbours on phones/tablets); the rest fade in as they decode.
    const onScreen = this.bodies
      .slice(0, this.n)
      .filter((b) => !this.mobile || Math.min(b.a, this.n - b.a) <= REVEAL_NEAR)
      .map((b) => decoded.get(b.el.querySelector<HTMLImageElement>('[data-model-image]')!) ?? Promise.resolve());
    const ready = Promise.race([Promise.all(onScreen), new Promise((ok) => setTimeout(ok, REVEAL_WAIT_MS))]);

    /* ---- listeners ---- */
    const on = <K extends keyof HTMLElementEventMap>(
      t: EventTarget, type: K, fn: (e: HTMLElementEventMap[K]) => void, opts: AddEventListenerOptions = {},
    ) => t.addEventListener(type, fn as EventListener, { ...opts, signal });

    on(el, 'click', (e) => {
      if (performance.now() < this.suppressUntil) {
        e.stopPropagation();
        e.preventDefault();
      }
    }, { capture: true });
    on(el, 'click', this.onClick);
    on(el, 'keydown', this.onEscape);

    on(this.stage, 'pointerdown', this.onDown);
    on(this.stage, 'pointermove', this.onMove);
    on(this.stage, 'pointerup', this.onUp);
    on(this.stage, 'pointercancel', this.onUp);
    on(this.stage, 'pointerleave', () => {
      this.cOn = false;
      this.cursor.classList.remove('is-on', 'is-link', 'is-view', 'is-arrow', 'is-left');
    });
    on(this.stage, 'wheel', this.onWheel, { passive: false });
    on(this.stage, 'keydown', (e) => {
      if (e.target !== this.stage) return;
      if (e.key === 'ArrowRight') { e.preventDefault(); this.next(); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); this.prev(); }
    });

    on(this.panel, 'pointerenter', (e) => {
      if (e.pointerType === 'mouse') this.panelHover = true;
    });
    on(this.panel, 'pointerleave', () => {
      if (!this.panelHover) return;
      this.panelHover = false;
      this.restartBar();
    });
    on(this.panel, 'click', (e) => {
      if ((e.target as Element).closest('button, a, input, select, label')) this.engage();
    }, { capture: true });
    on(this.panel, 'pointerover', (e) => {
      if (e.pointerType !== 'mouse') return;
      const card = (e.target as Element).closest<HTMLElement>('[data-rw-card]');
      if (card) this.hot(Number(card.dataset.rwCard));
    });
    on(this.panel, 'pointerout', (e) => {
      const card = (e.target as Element).closest<HTMLElement>('[data-rw-card]');
      if (card && !card.contains(e.relatedTarget as Node | null)) this.clearHot();
    });

    on(window, 'resize', () => {
      clearTimeout(this.resizeTimer);
      this.resizeTimer = window.setTimeout(() => this.measure(), 120);
    });
    document.addEventListener('visibilitychange', () => this.kick(), { signal });

    /* ---- observers ---- */
    const ro = new ResizeObserver(() => this.measure());
    ro.observe(this.stage);
    const io = new IntersectionObserver((entries) => {
      this.visible = entries[entries.length - 1].isIntersecting;
      this.kick();
    }, { threshold: 0 });
    io.observe(el);
    this.observers.push(ro, io);

    // Intro reveal
    if (this.reduce) {
      this.reveal();
    } else {
      const rio = new IntersectionObserver((entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        rio.disconnect();
        void ready.then(() => {
          if (!this.ac.signal.aborted) requestAnimationFrame(() => requestAnimationFrame(() => this.reveal()));
        });
      }, { threshold: 0, rootMargin: '0px 0px -22% 0px' });
      rio.observe(el);
      this.observers.push(rio);
    }

    if (el.dataset.autoplay === 'true' && !this.reduce) this.play(true);
  }

  destroy(): void {
    this.ac.abort();
    cancelAnimationFrame(this.raf);
    cancelAnimationFrame(this.cRaf);
    clearTimeout(this.timer);
    clearTimeout(this.lbTimer);
    clearTimeout(this.resizeTimer);
    this.observers.forEach((o) => o.disconnect());
    this.observers = [];
    this.lbStage.replaceChildren();
    this.bodies.forEach((b) => b.el.hasAttribute('data-rw-clone') && b.el.remove());
    this.bodies = [];
    this.ticks.forEach((t) => t.classList.remove('is-run'));
    this.el.classList.remove(
      'rw--js', 'is-revealed', 'rw--still', 'rw--zoom', 'rw--cursor',
      'is-playing', 'is-dragging',
    );
  }

  private reveal(): void {
    this.el.classList.add('is-revealed');
    this.revealed = true;
    this.kick();
  }

  /** Show the image once decoded; resolves then (or if it fails to load). */
  private decode(img: HTMLImageElement): Promise<void> {
    return new Promise<void>((resolve) => {
      const done = () => {
        img.classList.add('is-decoded');
        resolve();
      };
      const run = () => img.decode().then(done, () => (img.naturalWidth ? done() : resolve()));
      if (img.complete) run();
      else {
        img.addEventListener('load', run, { once: true, signal: this.ac.signal });
        img.addEventListener('error', () => resolve(), { once: true, signal: this.ac.signal });
      }
    });
  }

  /* ------------------------------------------------------------------ */
  /* Measure                                                             */
  /* ------------------------------------------------------------------ */

  private headerHeight(): number {
    let h = 0;
    document
      .querySelectorAll<HTMLElement>('body > header')
      .forEach((node) => {
        if (node.contains(this.el) || node.offsetParent === null) return;
        h += node.getBoundingClientRect().height;
      });
    return h;
  }

  private measure(): void {
    const el = this.el;
    const w = window.innerWidth;
    const mobile = w <= COMPACT_MAX_W;

    if (mobile !== this.mobile) {
      const first = this.mobile === null;
      this.mobile = mobile;
      this.mode = ((mobile ? el.dataset.mstyle : el.dataset.style) === 'ring' ? 'ring' : 'classic') as Mode;
      const offset = first ? this.start : 0;
      this.cur = this.target - offset;
      this.vel = 0;
      this.bodies.forEach((b) => {
        b.goal = this.place(b.a);
        b.x = b.g = b.goal + offset;
        b.v = 0;
        b.trip = false;
      });
    }

    let frameH: number;
    if (mobile) {
      if (this.vw !== w || Math.abs(window.innerHeight - this.vh) >= 160) {
        this.vw = w;
        this.vh = window.innerHeight;
      }
      frameH = (this.vh * clamp(Number(el.dataset.mheightVh) || 100, 50, 120)) / 100;
    } else {
      const header = el.dataset.fit === 'true' ? this.headerHeight() : 0;
      frameH = Math.max(380, window.innerHeight - header);
    }
    el.style.setProperty('--rw-frame-h', `${Math.round(frameH)}px`);

    const rect = this.stage.getBoundingClientRect();
    const W = (this.W = rect.width);
    const H = (this.H = rect.height);
    if (!W || !H) return;

    let modelH: number;
    let hx: number;
    let hy: number;
    if (this.mode === 'ring') {
      this.fs = mobile ? COMPACT_FRONT_SCALE : 1.08;
      modelH = Math.max(200, Math.round((H - 34 - 18) / this.fs));
      hx = 0.5 * W;
      hy = 34;
      this.unit = Math.max(mobile ? 90 : 120, 0.3 * W);
    } else {
      this.fs = 1;
      modelH = Math.max(200, Math.round(H - (mobile ? 24 : 36) - 18));
      if (mobile) {
        // Outfit photos are wider than cut-out models: keep the front look to
        // ~66% of the screen and clear of the left edge, so the line stays visible.
        modelH = Math.max(200, Math.min(modelH, Math.round((0.66 * W) / this.ar)));
        this.mAx = Math.max(0.3, (16 + (modelH * this.ar) / 2) / W);
      }
      const c = this.line();
      hx = c.ax * W;
      hy = c.ay;
      this.unit = Math.max(mobile ? 90 : 120, W * c.sx * 1.6);
    }
    const st = this.stage.style;
    st.setProperty('--rw-fs', String(this.fs));
    st.setProperty('--rw-model-h', `${modelH}px`);
    st.setProperty('--rw-hx', `${hx.toFixed(1)}px`);
    st.setProperty('--rw-hy', `${hy}px`);
    el.style.setProperty('--rw-ax', `${((hx / W) * 100).toFixed(2)}%`);

    this.bodies.forEach((b) => (b.w = b.el.offsetWidth));
    if (this.zoomed) this.sizeLb();
    this.renderAll();
    this.kick();
  }

  /* ------------------------------------------------------------------ */
  /* Rendering                                                           */
  /* ------------------------------------------------------------------ */

  private put(s: Body, x: number, bottom: number, scale: number, opacity: number, z: number, blur = 0): void {
    const half = (s.w * scale) / 2;
    if (x + half < -4 || x - half > this.W + 4) opacity = 0;
    const st = s.el.style;
    // Half-pixel steps: the blur eases with the motion, yet the filter is
    // only rewritten when the step changes (not every frame).
    const b = opacity < 0.01 ? s.blur : Math.round(blur * 2) / 2;
    if (b !== s.blur) {
      s.blur = b;
      st.filter = b ? `blur(${b}px)` : '';
    }
    st.transform = `translate3d(${x.toFixed(2)}px, ${(-bottom).toFixed(2)}px, 0) translateX(-50%) scale(${scale.toFixed(4)})`;
    st.opacity = opacity.toFixed(3);
    st.zIndex = String(z);
    st.visibility = opacity < 0.01 || s.el === this.unzoomBody ? 'hidden' : 'visible';
    st.pointerEvents = opacity < 0.5 ? 'none' : 'auto';
  }

  private renderAll(): void {
    if (!this.W) return;
    if (this.mode === 'ring') this.renderRing();
    else this.bodies.forEach((s) => this.renderLine(s));
  }

  private renderRing(): void {
    const { W, H, N, fs } = this;
    const m = !!this.mobile;
    const cx = 0.5 * W;
    const P = (m ? COMPACT_PERSPECTIVE : 1.65) * W;
    const floor = H - 34;
    const horizon = 0.36 * H;
    // Desktop: more bodies than slots tighten the spacing so the ring never wraps onto itself.
    const step = m ? COMPACT_SLOT_ANGLE : Math.min(RING_SLOT_ANGLE, TAU / Math.max(N, RING_MIN_BODIES));
    const half = N / 2;
    // Compact: a fixed radius, the outer looks may run off the screen edge.
    const R = m
      ? COMPACT_RADIUS * W
      : this.ringRadius(0.62 * W, P, Math.min(Math.PI / 2, (half - 0.25) * step));
    for (const s of this.bodies) {
      // Signed slots from the front, wrapped by body count (not angle), so the
      // looks stay packed in front and the one passing behind swaps sides.
      let d = mod(s.a - this.cur, N);
      if (d > half) d -= N;
      const phi = d * step;
      const z = R * (1 - Math.cos(phi));
      const persp = P / (P + z);
      const sl = Math.abs(phi) / step;
      const scale = persp * (1 + (fs - 1) * clamp(1 - sl, 0, 1));
      const x = cx + R * Math.sin(phi) * persp;
      const feet = horizon + (floor - horizon) * persp;
      let opacity = clamp((Math.cos(phi) + 0.55) / 0.3, 0, 1) * clamp((half - Math.abs(d)) / 0.75, 0, 1);
      // past half a turn a body would land on another one's spot: keep it hidden
      if (Math.abs(phi) > Math.PI) opacity = 0;
      if (this.still && sl < 0.02) opacity = 0; // the identical hero stands here
      const blur = Math.min(RING_BLUR_MAX, (m ? COMPACT_BLUR_PER_SLOT : RING_BLUR_PER_SLOT) * Math.max(0, sl - 0.2));
      this.put(s, x, H - feet, scale, opacity, Math.round(scale * 1000), blur);
    }
  }

  /**
   * Largest radius (up to `max`) that keeps the outermost looks, at angle
   * `edge`, inside the stage with the side padding. A couple of passes
   * settle the perspective term, which itself depends on the radius.
   */
  private ringRadius(max: number, P: number, edge: number): number {
    const room = this.W / 2 - RING_SIDE_PAD;
    const halfW = Math.max(0, ...this.bodies.map((b) => b.w)) / 2;
    const sin = Math.sin(edge);
    const lift = 1 - Math.cos(edge);
    let R = max;
    for (let i = 0; i < 3; i++) {
      const persp = P / (P + R * lift);
      R = Math.min(max, Math.max(0, (room - halfW * persp) / (sin * persp)));
    }
    return R;
  }

  private line() {
    return this.mobile
      ? { ax: this.mAx, ay: 22, sx: 0.32, sy: 22, sr: 0.76, ex: 0.55, d: 4 }
      : { ax: 0.4, ay: 36, sx: 0.125, sy: 58, sr: 0.76, ex: 0.38, d: 5 };
  }

  /** Place in line for body a: 0 is the front, negatives walk out past the camera. */
  private place(a: number): number {
    const v = mod(a - this.target, this.N);
    return v > this.N - 1 ? v - this.N : v;
  }

  private renderLine(s: Body): void {
    const c = this.line();
    const W = this.W;
    let k = s.x;
    let e = -1;
    if (s.trip) {
      const span = Math.abs(s.goal - s.from) || 1;
      const u = clamp(Math.abs(s.x - s.from) / span, 0, 1);
      if (s.goal > s.from) {
        // front → back: leave past the camera, rejoin from two places further back
        const e0 = Math.max(0, -s.from);
        if (u < 0.5) e = e0 + (1.4 - e0) * 2 * u;
        else k = s.goal + 2 * (1 - u);
      } else {
        // back → front: drop off the back, enter from the camera side
        const e1 = Math.max(0, -s.goal);
        if (u < 0.5) k = s.from + 2 * u;
        else e = e1 + (1.4 - e1) * 2 * (1 - u);
      }
    } else if (k < 0) {
      e = Math.min(-k, 1.4);
    }

    const atFront = this.still && !s.trip && Math.abs(s.x) < 0.02;
    if (e >= 0) {
      const opacity = atFront ? 0 : Math.max(0, 1 - 1.05 * e);
      this.put(s, W * (c.ax - c.ex * e), c.ay - 22 * e, 1 + 0.14 * e, opacity, 1100);
      return;
    }
    let opacity = k <= c.d - 1 ? 1 - 0.13 * k : Math.max(0, 0.61 * (c.d - k));
    if (atFront) opacity = 0;
    this.put(
      s,
      W * (c.ax + c.sx * k),
      c.ay + c.sy * k,
      Math.pow(c.sr, k),
      opacity,
      1000 - Math.round(10 * k),
    );
  }

  /* ------------------------------------------------------------------ */
  /* Loop                                                                */
  /* ------------------------------------------------------------------ */

  private kick(): void {
    if (this.raf || !this.visible || !this.revealed || document.hidden) return;
    this.raf = requestAnimationFrame(this.frame);
  }

  private frame = (now: number): void => {
    this.raf = 0;
    // Real elapsed time (up to 0.1s), split into small steps: a phone drawing at a
    // low frame rate still moves at full speed instead of in slow motion.
    const dt = this.last ? Math.min(0.1, (now - this.last) / 1000) : 1 / 60;
    this.last = now;
    const steps = Math.max(3, Math.ceil(dt / 0.006));
    const h = dt / steps;
    const K = this.mobile ? this.K * COMPACT_STIFFNESS : this.K;
    const C = 2 * Math.sqrt(K);
    let settled = true;

    if (this.mode === 'ring') {
      if (this.reduce) {
        this.cur = this.target;
        this.vel = 0;
      } else {
        for (let i = 0; i < steps; i++) {
          const acc = -K * (this.cur - this.target) - C * this.vel;
          this.vel += acc * h;
          this.cur += this.vel * h;
        }
      }
      // at rest once the remaining drift is well under a pixel
      if (Math.abs(this.cur - this.target) <= SETTLE && Math.abs(this.vel) <= SETTLE) {
        this.cur = this.target;
        this.vel = 0;
      } else settled = false;
    } else {
      for (const s of this.bodies) {
        const goal = this.place(s.a);
        if (Math.abs(goal - s.goal) > this.N / 2) {
          s.trip = true;
          s.from = s.x;
        }
        s.goal = goal;
        if (this.reduce) {
          s.x = s.g = goal;
          s.v = 0;
          s.trip = false;
          continue;
        }
        const tau = this.dragging ? 0.016 : s.trip ? 0.1 : 0.03 + this.lag * Math.min(Math.max(goal, 0), 4);
        s.g += (goal - s.g) * (1 - Math.exp(-dt / tau));
        for (let i = 0; i < steps; i++) {
          const acc = -K * (s.x - s.g) - C * s.v;
          s.v += acc * h;
          s.x += s.v * h;
        }
        if (s.trip && Math.abs(s.x - goal) < 0.02) s.trip = false;
        if (Math.abs(s.x - goal) <= 0.0006 && Math.abs(s.v) <= 0.0006 && Math.abs(s.g - goal) <= 0.0006) {
          s.x = s.g = goal;
          s.v = 0;
          s.trip = false;
        } else settled = false;
      }
    }

    if (settled && !this.dragging) {
      this.setStill(true);
      this.renderAll();
      this.last = 0;
      return;
    }
    this.setStill(false);
    this.renderAll();
    if (this.visible && !document.hidden) this.raf = requestAnimationFrame(this.frame);
    else this.last = 0;
  };

  private setStill(v: boolean): void {
    if (v === this.still) return;
    this.still = v;
    this.el.classList.toggle('rw--still', v);
  }

  /* ------------------------------------------------------------------ */
  /* Navigation                                                          */
  /* ------------------------------------------------------------------ */

  private next(): void { this.moveTo(Math.round(this.target) + 1); }
  private prev(): void { this.moveTo(Math.round(this.target) - 1); }

  private go(i: number): void {
    let d = mod(i - this.index, this.n);
    if (d > this.n / 2) d -= this.n;
    this.moveTo(Math.round(this.target) + d);
  }

  private moveTo(T: number): void {
    this.target = T;
    this.setStill(false);
    this.setIndex(mod(T, this.n));
  }

  /** Signed distance of body a from the front, in -N/2..N/2. */
  private rank(a: number): number {
    let k = mod(a - Math.round(this.target), this.N);
    if (k > this.N / 2) k -= this.N;
    return k;
  }

  private setIndex(i: number): void {
    const first = this.index < 0;
    const prev = this.index;
    const changed = i !== prev;
    this.index = i;
    this.kick();

    const reach = this.mode === 'ring' ? 2 : 3;
    for (const b of this.bodies) {
      const k = this.rank(b.a);
      const near = this.mode === 'ring' ? k !== 0 && Math.abs(k) <= reach : k > 0 && k <= reach;
      b.hit.tabIndex = near ? 0 : -1;
      if (near) b.el.removeAttribute('aria-hidden');
      else b.el.setAttribute('aria-hidden', 'true');
    }
    if (!changed) return;

    if (!first) {
      this.closeZoom();
      this.finishUnzoom();
    }
    this.el.style.setProperty('--rw-progress', ((i + 1) / this.n).toFixed(3));

    this.heroes.forEach((hero, j) => {
      hero.classList.toggle('is-on', j === i);
      hero.classList.toggle('was', j === prev);
      hero.setAttribute('aria-hidden', String(j !== i));
      const zoom = hero.querySelector<HTMLElement>('[data-rw-zoom]');
      if (zoom) zoom.tabIndex = j === i ? 0 : -1;
    });

    if (!first) this.live.textContent = this.heroes[i].dataset.label ?? '';

    this.ticks.forEach((tick, j) => {
      tick.setAttribute('aria-current', String(j === i));
      tick.classList.toggle('is-past', j < i);
    });

    const active = this.panels[i];
    this.panels.forEach((p, j) => (p.hidden = j !== i));
    if (!first) {
      this.panels.forEach((p) => p.classList.remove('is-in'));
      void active.offsetWidth;
      active.classList.add('is-in');
    }
    this.pieces.textContent = active.dataset.rwPiecesText ?? '';
    if (!first) this.replay(this.pieces, 'is-swap');

    this.clearHot();
    this.restartBar();
  }

  private replay(node: HTMLElement, cls: string): void {
    node.classList.remove(cls);
    void node.offsetWidth;
    node.classList.add(cls);
  }

  /* ------------------------------------------------------------------ */
  /* Autoplay                                                            */
  /* ------------------------------------------------------------------ */

  private play(on: boolean): void {
    this.playing = on;
    this.el.classList.toggle('is-playing', on);
    this.autoBtn.setAttribute('aria-pressed', String(on));
    this.restartBar();
  }

  private restartBar(): void {
    clearTimeout(this.timer);
    this.ticks.forEach((t) => t.classList.remove('is-run'));
    if (!this.playing || this.index < 0) return;
    const tick = this.ticks[this.index];
    void tick.offsetWidth;
    tick.classList.add('is-run');
    this.timer = window.setTimeout(() => {
      const free =
        this.playing && this.visible && !this.dragging && !document.hidden &&
        !this.panelHover && !this.zoomed && !this.engaged;
      if (free) this.next();
      else this.restartBar();
    }, this.speed);
  }

  /** The shopper is working with products: autoplay stops for good. */
  private engage(): void {
    this.engaged = true;
    if (this.playing) this.play(false);
  }

  /* ------------------------------------------------------------------ */
  /* Pointer, wheel, cursor                                              */
  /* ------------------------------------------------------------------ */

  private onDown = (e: PointerEvent): void => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    this.drag = {
      id: e.pointerId,
      x0: e.clientX,
      y0: e.clientY,
      t: this.target,
      active: false,
      samples: [{ x: e.clientX, time: e.timeStamp }],
    };
  };

  private onMove = (e: PointerEvent): void => {
    if (e.pointerType === 'mouse') this.moveCursor(e);
    const d = this.drag;
    if (!d || e.pointerId !== d.id) return;
    if (e.pointerType === 'mouse' && e.buttons === 0) {
      this.onUp(e);
      return;
    }
    const dx = e.clientX - d.x0;
    const dy = e.clientY - d.y0;
    if (!d.active) {
      if (Math.abs(dx) > DRAG_START_PX && Math.abs(dx) > DRAG_AXIS_RATIO * Math.abs(dy)) {
        d.active = true;
        this.dragging = true;
        this.el.classList.add('is-dragging');
        this.cursor.classList.remove('is-link', 'is-view', 'is-arrow');
        try { this.stage.setPointerCapture(d.id); } catch { /* pointer already gone */ }
      } else if (Math.abs(dy) > 10) {
        this.drag = null; // leave it to vertical page scroll
        return;
      } else return;
    }
    d.samples.push({ x: e.clientX, time: e.timeStamp });
    if (d.samples.length > 6) d.samples.shift();
    // one gesture, one look: the ring follows the finger up to the next look and no further
    const from = Math.round(d.t);
    const gain = e.pointerType === 'mouse' ? DRAG_GAIN_MOUSE : DRAG_GAIN_TOUCH;
    this.target = clamp(d.t - (dx * gain) / this.unit, from - 1, from + 1);
    this.setStill(false);
    this.kick();
  };

  private onUp = (e: PointerEvent): void => {
    const d = this.drag;
    if (!d || e.pointerId !== d.id) return;
    this.drag = null;
    if (!d.active) return;
    this.dragging = false;
    this.el.classList.remove('is-dragging');
    this.cursor.classList.remove('is-arrow');
    try { this.stage.releasePointerCapture(d.id); } catch { /* not captured */ }
    this.suppressUntil = performance.now() + 60;

    const a = d.samples[0];
    const b = d.samples[d.samples.length - 1];
    const vx = b.time > a.time ? (b.x - a.x) / (b.time - a.time) : 0; // px per ms
    const dx = e.clientX - d.x0;
    const from = Math.round(d.t);

    // one swipe or drag, one look (every screen)
    if (Math.abs(dx) > SWIPE_MIN_PX || Math.abs(vx) > SWIPE_MIN_SPEED) this.moveTo(from - (dx > 0 ? 1 : -1));
    else this.moveTo(from);
  };

  private onWheel = (e: WheelEvent): void => {
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
    e.preventDefault();
    // One look per gesture: a trackpad flick keeps sending (momentum) events for a
    // while; they all belong to the same gesture and must not step the ring again.
    const now = performance.now();
    if (now - this.wheelLast > WHEEL_GESTURE_GAP_MS) {
      this.wheelUsed = false;
      this.wheelAcc = 0;
    }
    this.wheelLast = now;
    if (this.wheelUsed) return;
    this.wheelAcc += e.deltaX;
    if (Math.abs(this.wheelAcc) > WHEEL_STEP) {
      if (this.wheelAcc > 0) this.next();
      else this.prev();
      this.wheelUsed = true;
    }
  };

  private moveCursor(e: PointerEvent): void {
    if (!this.el.classList.contains('rw--cursor')) return;
    const r = this.stage.getBoundingClientRect();
    this.ctx = e.clientX - r.left;
    this.cty = e.clientY - r.top;
    if (!this.cOn) {
      this.cOn = true;
      this.cx = this.ctx;
      this.cy = this.cty;
      this.cursor.style.transform = `translate3d(${this.cx}px, ${this.cy}px, 0)`;
      this.cursor.classList.add('is-on');
    }
    const t = e.target as Element;
    const free = !this.dragging;
    const look = free ? t.closest<HTMLElement>('.rw__hit') : null;
    this.cursor.classList.toggle('is-view', free && !!t.closest('.rw__zoom'));
    this.cursor.classList.toggle('is-link', !!look);
    // Arrow toward where the ring will go: the side of the look under the
    // pointer, or the way it is being dragged.
    let dir = 0;
    if (look) {
      const b = look.getBoundingClientRect();
      dir = b.left + b.width / 2 < r.left + r.width / 2 ? -1 : 1;
    } else if (this.dragging && Math.abs(e.movementX) > 0.5) {
      dir = e.movementX < 0 ? -1 : 1;
    }
    if (dir) {
      this.cursor.classList.add('is-arrow');
      this.cursor.classList.toggle('is-left', dir < 0);
    } else if (!this.dragging) {
      this.cursor.classList.remove('is-arrow');
    }
    if (!this.cRaf) this.cRaf = requestAnimationFrame(this.cursorFrame);
  }

  private cursorFrame = (): void => {
    this.cRaf = 0;
    const f = this.reduce ? 1 : 0.18;
    this.cx += (this.ctx - this.cx) * f;
    this.cy += (this.cty - this.cy) * f;
    const rest = Math.hypot(this.ctx - this.cx, this.cty - this.cy);
    if (rest < 0.2) {
      this.cx = this.ctx;
      this.cy = this.cty;
    }
    this.cursor.style.transform = `translate3d(${this.cx.toFixed(2)}px, ${this.cy.toFixed(2)}px, 0)`;
    if (rest >= 0.2) this.cRaf = requestAnimationFrame(this.cursorFrame);
  };

  /* ------------------------------------------------------------------ */
  /* Click and key routers                                              */
  /* ------------------------------------------------------------------ */

  private onClick = (e: MouseEvent): void => {
    const t = e.target as Element;
    const hit = <T extends HTMLElement = HTMLElement>(s: string) => t.closest<T>(s);
    let m: HTMLElement | null;

    if (hit('[data-rw-zoom-close]')) return this.closeZoom();
    if (this.zoomed && (t === this.lb || t === this.lbStage)) return this.closeZoom();
    if (hit('[data-rw-zoom]')) return this.openZoom();
    if (hit('[data-rw-next]')) return this.next();
    if (hit('[data-rw-prev]')) return this.prev();
    if ((m = hit('[data-rw-tick]'))) return this.go(Number(m.dataset.rwTick));
    if (hit('[data-rw-auto]')) {
      if (!this.playing) this.engaged = false;
      return this.play(!this.playing);
    }
    if ((m = hit('[data-rw-go]'))) {
      const body = m.closest<HTMLElement>('[data-rw-model]');
      const k = this.rank(Number(body?.dataset.body ?? 0));
      if (k !== 0 && Math.abs(k) < this.N / 2) this.moveTo(Math.round(this.target) + k);
      else if (k === 0) this.openZoom();
      return;
    }
  };

  private onEscape = (e: KeyboardEvent): void => {
    if (e.key === 'Escape') this.closeZoom();
  };

  /* ------------------------------------------------------------------ */
  /* Panel hover highlight                                               */
  /* ------------------------------------------------------------------ */

  private clearHot(): void {
    this.el.querySelectorAll('.is-hot').forEach((n) => n.classList.remove('is-hot'));
  }

  private hot(n: number): void {
    this.clearHot();
    this.panels[this.index]?.querySelector(`[data-rw-card="${n}"]`)?.classList.add('is-hot');
  }

  /* ------------------------------------------------------------------ */
  /* "View look" popup                                                   */
  /* ------------------------------------------------------------------ */

  private flipAt(wrap: HTMLElement, hero: HTMLElement): string {
    const a = hero.querySelector('.rw__figure')!.getBoundingClientRect();
    const b = wrap.querySelector('.rw__figure')!.getBoundingClientRect();
    if (!b.height) return '';
    return `translate3d(${a.left - b.left}px, ${a.bottom - b.bottom}px, 0) scale(${a.height / b.height})`;
  }

  private sizeLb(): void {
    const wrap = this.lbStage.querySelector<HTMLElement>('.rw__lb-model');
    if (!wrap) return;
    const h = Math.max(160, Math.min(this.lbStage.clientHeight, this.lbStage.clientWidth / this.ar));
    wrap.style.setProperty('--rw-model-h', `${h}px`);
    wrap.querySelectorAll('img').forEach((img) => (img.sizes = `${Math.round(h * this.ar)}px`));
  }

  private openZoom(): void {
    if (this.zoomed) return;
    const hero = this.heroes[this.index];
    const morph = hero?.querySelector('.rw__morph');
    if (!hero || !morph) return;
    this.finishUnzoom();
    this.engage();
    this.clearHot();

    const wrap = document.createElement('div');
    wrap.className = 'rw__lb-model';
    Array.from(morph.children).forEach((child) => wrap.appendChild(child.cloneNode(true)));
    wrap.querySelector('.rw__zoom')?.remove();
    wrap.querySelectorAll('img').forEach((img) => {
      img.loading = 'eager';
      this.decode(img);
    });
    wrap.style.setProperty('--rw-foot', hero.style.getPropertyValue('--rw-foot') || '0');
    this.lbStage.replaceChildren(wrap);
    this.sizeLb();

    const number = String(this.index + 1).padStart(2, '0');
    this.lb.querySelector('[data-rw-lb-kicker]')!.textContent = `${this.lb.dataset.word ?? 'Look'} ${number}`;
    this.lb.querySelector('[data-rw-lb-name]')!.textContent = hero.dataset.name ?? '';

    // FLIP: start on her runway spot, then grow into the popup.
    if (!this.reduce) {
      wrap.style.transition = 'none';
      wrap.style.transformOrigin = '0 100%';
      wrap.style.transform = this.flipAt(wrap, hero);
      void wrap.offsetWidth;
      wrap.style.transition = '';
      wrap.style.transform = '';
    }

    this.zoomed = true;
    this.zoomHero = hero;
    this.el.classList.add('rw--zoom');
    this.lb.setAttribute('aria-hidden', 'false');
    this.lb.querySelector<HTMLElement>('[data-rw-zoom-close]')?.focus({ preventScroll: true });
  }

  private closeZoom(): void {
    if (!this.zoomed) return;
    this.zoomed = false;
    const wrap = this.lbStage.querySelector<HTMLElement>('.rw__lb-model');
    const fly = !!(wrap && this.zoomHero && !this.reduce);
    if (fly) {
      // Fly the popup look back onto its runway spot. Until it lands, the look
      // standing there stays hidden so the two never show at once.
      wrap!.style.transition = `transform ${UNZOOM_MS}ms var(--rw-ease)`;
      wrap!.style.transformOrigin = '0 100%';
      wrap!.style.transform = this.flipAt(wrap!, this.zoomHero!);
      const front = this.bodies.find((b) => this.rank(b.a) === 0)?.el ?? null;
      if (front) front.style.visibility = 'hidden';
      this.unzoomBody = front;
      this.el.classList.add('rw--unzoom');
    }
    this.zoomHero = null;
    this.clearHot();
    const hadFocus = this.lb.contains(document.activeElement);
    this.el.classList.remove('rw--zoom');
    this.lb.setAttribute('aria-hidden', 'true');
    clearTimeout(this.lbTimer);
    if (fly) this.lbTimer = window.setTimeout(() => this.finishUnzoom(), UNZOOM_MS);
    else this.finishUnzoom();
    if (hadFocus) this.stage.focus({ preventScroll: true });
  }

  /** Land the closing popup at once: drop the copy, show the runway look again. */
  private finishUnzoom(): void {
    clearTimeout(this.lbTimer);
    if (this.zoomed) return;
    this.lbStage.replaceChildren();
    if (this.unzoomBody) {
      this.unzoomBody = null;
      this.renderAll(); // restores the body's own visibility from its opacity
    }
    if (!this.el.classList.contains('rw--unzoom')) return;
    // The look appears in the very frame the copy goes: no fade, so no gap.
    const layer = this.el.querySelector<HTMLElement>('.rw__heroes');
    if (layer) layer.style.transition = 'none';
    this.el.classList.remove('rw--unzoom');
    if (layer) {
      void layer.offsetWidth;
      layer.style.transition = '';
    }
  }
}
