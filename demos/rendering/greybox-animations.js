// The first Animations, which the Greybox figure still has. They take the place of
// paper-doll/animations.js in dusk-vault.html.
// Every Animation has 16 frames for each of the 8 Facings. Frames are only for
// display: damage and movement never depend on them.
((NV) => {
  const FRAME_COUNT = 16;

  // World octants, as in Movement / Collision.
  const FACINGS = ["south-east", "south", "south-west", "west", "north-west", "north", "north-east", "east"];

  // Trial lengths in seconds. An Animation that does not loop stops at its last frame.
  const ANIMATIONS = {
    idle: { name: "Idle", seconds: 1.8, loop: true },
    walk: { name: "Walk", seconds: 0.95, loop: true },
    run: { name: "Run", seconds: 0.64, loop: true },
    melee: { name: "Melee", seconds: 0.55, loop: false },
    twoHandedMelee: { name: "Two-Handed Melee", seconds: 0.55, loop: false },
    // Magic bolts and thrown weapons, with one hand.
    shoot: { name: "Bolt Shoot", seconds: 0.55, loop: false },
    // The Off hand holds the bow, and the Main hand draws it.
    bowShoot: { name: "Bow Shoot", seconds: 0.55, loop: false },
    cast: { name: "Cast", seconds: 0.7, loop: false },
    hit: { name: "Hit", seconds: 0.4, loop: false },
    death: { name: "Death", seconds: 1, loop: false },
  };

  function frameAt(animation, seconds) {
    const { seconds: length, loop } = ANIMATIONS[animation];
    const frame = Math.floor((Math.max(0, seconds) / length) * FRAME_COUNT);
    return loop ? frame % FRAME_COUNT : Math.min(frame, FRAME_COUNT - 1);
  }

  // From the middle of the death Animation on, the character lies on the ground.
  const isLying = (animation, frame) => animation === "death" && frame >= FRAME_COUNT / 2;

  const framesOf = () => FRAME_COUNT;

  Object.assign(NV, { FRAME_COUNT, framesOf, FACINGS, ANIMATIONS, frameAt, isLying });
})((globalThis.NV ??= {}));
