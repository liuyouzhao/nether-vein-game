# VFX

Module: Rendering Layer (Raylib)

Sources: [magic-particle-system](../../magic-particle-system.md) §1, §2 and §5–7, [rendering-system](../../rendering-system.md) §1, §3 and §5

Demo: `demos/magic-particle-system.html` (v0)

## Principles

- Visual particles are separate from damage. Logical projectiles or timed areas decide damage. See [Projectile / Area Mask](../world-system/projectile-area-mask.md).
- Spell effects can use generic particle textures, procedural effects or properly licensed external assets. They need not follow any existing game's art.
- A projectile's collision body is separate from its visual height.

## Data

| Object | Main data |
| --- | --- |
| Particle | World position, velocity, height, downward velocity, colour, lifetime, type |
| ParticlePool | active and free (reusable particle objects) |

## Particle pool

```text
spawn:
    take an object from free; create one only if none is available
    write all data this type needs
    add to active
update:
    update position, height and lifetime
    check ground, obstacle and lifetime limits
remove:
    fill the gap with the last active element
    put the recycled object into free
```

Swap removal is O(1) and avoids frequent allocation. A reused object must have all relevant fields initialised.

## Area effects

- Particles start at random positions in the valid cells. The actual point is checked against the radius and mask.
- They are recycled when they land, expire or enter an obstacle.

## Beams

A beam is drawn only up to its stopping point and stays visible briefly. Lightning Bolt is drawn the same way, as a jagged line that changes every frame.

## Acceptance

- Particles appear normally inside the valid area.
- Changing particle density does not change the damage beat.
