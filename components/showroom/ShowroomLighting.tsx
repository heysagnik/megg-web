"use client";

/**
 * Real-time lights are only needed for the glass (specular + clearcoat).
 * The wall's lighting is analytic (ShowroomEnvironment shader) and the shoes are unlit
 * photographs, so this stays at two lights on every tier.
 */
export function ShowroomLighting() {
  return (
    <>
      <ambientLight intensity={0.35} color="#fff1e6" />
      {/* Key light: top-front, warm — matches the reference's soft overhead wash */}
      <directionalLight position={[0.6, 3, 2.5]} intensity={1.4} color="#fff3e8" />
    </>
  );
}
