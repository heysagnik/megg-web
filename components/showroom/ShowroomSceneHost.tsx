"use client";

/**
 * Root-layout home of the single 3D showroom scene (see lib/showroom/sceneHost.ts).
 * Renders nothing until a page asks for a scene; then builds it in an invisible, inert spot of
 * the same size as the showroom stage and pauses it once it's ready.
 */
import dynamic from "next/dynamic";
import { useLayoutEffect, useRef, useSyncExternalStore } from "react";
import { activateCatalog, SHOWROOM_CATALOGS } from "@/lib/showroom/catalog";
import { sceneHost } from "@/lib/showroom/sceneHost";

const ShowroomScene = dynamic(() => import("./ShowroomScene"), { ssr: false });

export default function ShowroomSceneHost() {
  const s = useSyncExternalStore(sceneHost.subscribe, sceneHost.getState, sceneHost.getState);
  const park = useRef<HTMLDivElement>(null);
  const node = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    sceneHost.registerNode(node.current, park.current);
    return () => sceneHost.registerNode(null, null);
  }, [s.catalogId]);

  const catalog = s.catalogId ? SHOWROOM_CATALOGS.find((c) => c.id === s.catalogId) : undefined;
  if (catalog) activateCatalog(catalog); // the scene reads the shelves while rendering

  if (!catalog) return null;
  // in use: the page decides; parked: draw until every shoe is in, then rest
  const parkedProps = s.inUse ? s.props : { ...s.props, paused: s.ready, live: false, onTransition: undefined };

  return (
    // same box as the showroom stage, so the scene is built at the size it will be shown at
    <div
      ref={park}
      aria-hidden
      inert
      className="pointer-events-none fixed inset-x-0 bottom-0 top-[var(--header-height,52px)] -z-10 opacity-0"
    >
      <div ref={node} key={catalog.id} className="absolute inset-0">
        <ShowroomScene
          tier={parkedProps.tier}
          paused={parkedProps.paused}
          live={parkedProps.live}
          onTransition={parkedProps.onTransition}
          onReady={() => sceneHost.markReady(catalog.id)}
        />
      </div>
    </div>
  );
}
