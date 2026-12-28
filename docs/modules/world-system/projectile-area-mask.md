# Projectile / Area Mask

Module: World System

Source: [magic-particle-system](../../magic-particle-system.md) §1–5 and §7

Demo: `demos/magic-particle-system.html` (v0)

This subsystem decides which targets magic reaches. Visual particles are in [VFX](../rendering-layer/vfx.md) and damage is in [Damage Resolution](../combat-system/damage-resolution.md).

## Principles

- Projectiles do not use pathfinding. Flying magic collides with enemies and impassable obstacles. A normal projectile disappears at its first collision.
- Area magic such as blizzard and fire rain uses a valid ground mask. Walls clip its shape, and it must not deal damage inside solid obstacles.
- Magic always hits once it validly reaches a target. Being blocked by a wall, out of range or not touching the target means it did not reach it.
- Damage is decided by logical projectiles or timed areas, separately from visual particles.

## Data

| Object | Main data |
| --- | --- |
| Projectile | Position, direction and speed, collision radius, remaining distance, lifetime, caster |
| Beam | Start, direction, end, maximum distance, display lifetime |
| Area | Centre, radius, valid cells and their Set, LOS switch, duration, damage beat |

Wall cells are AABBs and characters are circles. Positions, radii and distances use the same world units.

## Projectiles

A segment sweep prevents fast projectiles from passing through thin walls or small enemies.

```text
step = min(speed * dt, remainingDistance)
P1 = P0 + direction * step
wallHit = earliest intersection with candidate obstacles
enemyHit = earliest intersection with enemy collision circles
hit = minByTime(wallHit, enemyHit)

if hit:
    create the impact effect at P0 + t*(P1-P0)
    if enemy, resolve magic damage
    remove the projectile
else:
    update position and remaining lifetime and distance
    remove if expired, out of bounds or at maximum distance
```

- `rayRect()` uses the slab method on an AABB enlarged by the projectile radius.
- `rayCircle()` solves the quadratic for t∈[0,1], using the sum of both radii. If the start is already inside the target, t=0.
- `firstWall()` and `projectileHit()` return the earliest collision type and object.
- Allies are not collision targets. When a wall and an enemy are hit at the same time, the wall wins in the current implementation.
- The enlarged AABB is a conservative approximation at corners. The segment-to-rectangle distance from [Movement / Collision](movement-collision.md) can be reused if more precision is needed.

## Penetrating beams

A beam can pass through several enemies, but walls still stop it.

1. Find the first wall on the ray or segment, at t_wall.
2. Intersect the ray with the collision circles of nearby enemies.
3. Add enemies with t_enemy < t_wall to the hit list. Each cast resolves once for each enemy hit.
4. Draw the beam only up to the stopping point and keep it briefly.

Penetration is configured per spell. The beam is an algorithm sample in the standalone demo, not the default for all magic.

## Area mask

```text
mask = empty_set
for cell in AABB(center-radius, center+radius):
    if cell is not walkable: continue
    point = cell.center
    if distance(center,point) > radius: continue
    if useLOS and not lineOfSight(center,point): continue
    mask.add(cell.id)

areaContains(P) =
    distance(P, center) <= radius
    and cellOf(P) in mask
```

- With LOS on, the area cannot spread past walls. The standalone demo checks cell centres with a first-wall test. The integrated demo uses DDA LOS and checks the actual target or particle position again.
- Damage runs on a fixed beat for enemies inside the valid area, regardless of the number of snowflakes or sparks.
- The mask is an approximation. Smaller cells are more accurate.
- If the centre is inside a solid wall, cast validation should reject it or follow the spell's rule.

## Acceptance

- Fast projectiles do not pass through walls or enemies. If a wall is hit first, targets behind it are not damaged. A normal fireball disappears after its first target.
- With LOS on, blizzard and fire rain do not cross solid walls.
- Particle density does not change the damage beat.
- Frame rate changes do not make one logical projectile hit more than once.
