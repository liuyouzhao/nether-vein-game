# Formation

Module: World System

Sources: [follower-formation-demo](../../follower-formation-demo.md), [follower-recovery](../../follower-recovery.md)

Demos: `demos/follower-formation-demo.html` (v1). Follower recovery has no demo of its own and is implemented in `demos/dusk-vault.html` as `brain()`, `restore()` and `warp()`.

## Principles

- Follower targets are around the player character. The character's own position must not be the shared target of all followers.
- Many followers use several rings. Every ring keeps gaps, so the player character is not enclosed.
- Allies have no body collision with each other. See the matrix in [Movement / Collision](movement-collision.md).
- NPCs use the shared local movement algorithm, with no global pathfinding or smart unsticking. They may fall behind on screen and are recovered once off screen.
- Spacing between slots is only for visual spread and combat positioning. It must not bring back hard collision between allies.

## Data

The Leader has a world position and a facing. A Follower has a stable ID, world position, target slot, state and collision radius.

| Parameter | Meaning |
| --- | --- |
| Count | Number of followers |
| FirstRadius | Radius of the first ring |
| Spacing | Distance between slots and between rings |
| GapAngle | Angle of the gap |
| Axis | Formation direction |
| Slot | Stable ID, ring number, radius, angle |
| ResolvedTarget | The original slot and its valid target point |

## Ring slots

Rings are filled from the first outwards until Count is reached. Ring k has radius r_k = firstRadius + k·spacing.

Each ring has two opposite gaps, aligned with the formation axis across all rings.

```text
gap = max(configGap, 2*asin(min(0.98, (leaderRadius+followerRadius+5)/firstRadius)))
minAngle = 2*asin(min(0.99, spacing/(2*r_k)))
usableArc = PI - gap
n = max(1, floor(usableArc/minAngle)+1)
```

Slots are spread evenly over the two remaining arcs. Angles near the middle of an arc are used first, then slots are placed in pairs on both sides, so a few followers are also spread over both sides.

```text
target.x = leader.x + cos(axis + slot.angle) * slot.radius
target.y = leader.y + sin(axis + slot.angle) * slot.radius
```

Slot IDs stay stable so that followers do not swap targets at every update.

## Blocked slots

1. Keep every ideal position that is free of walls and enemies and far enough from targets already kept.
2. For an invalid slot, search the same ring by angle offset. Avoid both gaps and check obstacles, spacing and enemies.
3. If the ring has no candidate, try one ring farther out, then two.
4. If there is still no valid point, the follower has no target. It is never forced into a wall.
5. Followers approach valid targets with local steering. Targets update as the player character moves, and speed can be raised when a follower is far away.

The demo tries offsets of 0, ±15, ±30, ±45, ±60, ±90, ±120 and 180 degrees. This samples positions locally and is not pathfinding.

## Update flow

```text
update the player character position
update the formation axis and ring slots
resolve the valid target of each slot on the current map
for each follower:
    if off screen and left behind -> follower recovery
    if a visible enemy is in combat range -> local combat chase and attack
    else -> Reactive Steering to the assigned slot
```

The integrated demo refreshes slots about every 0.095 s and fixes the axis at PI/4. The standalone demo updates the axis when the player character gets a new target. Both remain configurable choices.

## Follower recovery

### Principles

- A follower on screen follows with local movement. Dead ends and getting stuck are allowed.
- A follower that has fallen behind and left the screen is teleported to a valid position near the edge of the current screen.
- It must not land in walls, impassable areas or enemy bodies.
- Recovery is local placement, not path planning.

### Condition

```text
offScreen = the follower's projected centre is outside the real screen rectangle
farEnough = distance(leader, follower) > 180  // demo units
if offScreen && farEnough:
    restore(follower, border=true)
```

The formal rule is that only off-screen followers teleport. The demo has no stuck timer. A delay, safety margin or hysteresis can be added later.

### Landing point

1. Sample rings of increasing radius around the player character, with 24 angles per ring.
2. Use radii of 1–11 map cells for off-screen recovery and 1–3 cells for a normal return, such as after a portal.
3. Drop points outside the screen or its UI safety margin.
4. Check that the follower's collision radius fits, including against enemies.
5. Check LOS from the player character to the point.
6. For off-screen recovery, choose the valid point nearest the screen edge. For a normal return, choose the one nearest the follower.
7. Move instantly, clear the old steering state and update the Spatial Hash. A short visual effect is optional.
8. With no valid point, do not teleport and try again at the next update.

```text
best = null
for p in sampleRings(leader):
    if not insideScreen(p): continue
    if staticCollisionAt(p, follower.radius): continue
    if hostileCollisionAt(p, follower): continue
    if not lineOfSight(leader,p): continue
    score = distanceToScreenBoundary(p) if border else distance(follower,p)
    best = minScore(best,p,score)
if best exists:
    follower.position = best
    resetSteeringState(follower)
    spatialHash.move(follower.id,best)
```

### Other uses

- After the player character uses a portal, living followers try to return nearby.
- Follower recovery never revives. A dead follower returns on the next map, see [Death / Loot](../combat-system/death-loot.md).
- Recovering a living follower is not a revival. It must not change HP, MP, equipment or buffs.

## Acceptance

- Test more followers, gaps across rings, narrow corridors, enemies in the way, overlapping allies, target changes and slots blocked by walls.
- The player character can pass through any ally, and a follower surrounded by allies can leave directly.
- A follower stuck on screen does not teleport through walls.
- An off-screen follower returns to a valid on-screen position as close to the edge as possible.
- There are no invalid landings in narrow rooms, wall-filled screens or when enemies occupy the edge.
- After several followers recover, the Spatial Hash is updated and slots are reassigned.
- With no valid landing point, the follower keeps its position and retries safely.
