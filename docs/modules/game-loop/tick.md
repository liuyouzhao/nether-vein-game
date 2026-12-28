# Tick

Module: Game Loop

Sources: [unit-data-model](../../unit-data-model.md) §6, [combat-resolution](../../combat-resolution.md) §6, [magic-particle-system](../../magic-particle-system.md) §5 and §7, [reactive-steering-demo](../../reactive-steering-demo.md) §6, [follower-formation-demo](../../follower-formation-demo.md) §6

## Defined

- The render frame rate must not change combat results.
- Area magic damage runs on its own fixed beat. It does not depend on the frame rate or on the number of visual particles.
- A change in frame rate must not make one logical projectile hit more than once.
- A normal update handles only status timers, cooldowns, stamina and resource recovery. Derived attributes are recalculated only when something that affects them changes.
- Each steering update sweeps at most one candidate direction.

## Demo values

| Value | Setting |
| --- | --- |
| Formation slot refresh (integrated demo) | About every 0.095 s |
| Steering retry while stopped near dynamic blockers | 0.2 s |

## Not defined

- Fixed time step for the game
- Order in which the systems update
- Pause and time scaling
