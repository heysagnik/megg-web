/**
 * Bridge from the 3D scene to the DOM: where a shelf's shoe image currently is on screen.
 * The camera rig installs `rectOf`; the desktop showroom uses it to start (or land) the flying
 * shoe of the category transformation exactly on top of the 3D shoe.
 */
export const projector: { rectOf: (index: number) => DOMRect | null } = {
  rectOf: () => null,
};
