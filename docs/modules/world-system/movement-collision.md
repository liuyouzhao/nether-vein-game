# Movement / Collision

Module: World System

Sources: [reactive-steering-demo](../../reactive-steering-demo.md), [follower-formation-demo](../../follower-formation-demo.md) §1 and §5

Demo: `demos/reactive-steering-demo.html` (v4). The integrated demo (`dusk-vault.html`) and the C++ code in `src/` use v4. The follower formation demo still embeds an earlier version, so v4 is the one to reuse.

## Principles

- Units use continuous 2D world coordinates and circular collision bodies. Map obstacles are rectangles or wall cells.
- Only directional obstacle avoidance within the screen is needed. A*, Dijkstra, navigation meshes and cross-room path search are not used.
- Each update tests one candidate direction. A failed test does not change the position.
- The path ahead is checked before moving. A unit never hits a wall first and corrects afterwards, and never takes an unchecked default step.
- A direction is valid only if it is safe and does not increase the distance to the target. Candidates are compared in pairs and the one closer to the target goes first. Equal distance is allowed, but revisiting an equal-distance position is not, because it causes back-and-forth movement.
- With no valid candidate, the unit stops. It can continue when the target changes or a dynamic obstacle moves away. Dead ends that require moving away from the target are deliberately not solved.
- Followers that leave the screen are handled by follower recovery. See [Formation](formation.md).

## Faction collision matrix

| A / B | Player character | Follower | Enemy | Map wall |
| --- | --- | --- | --- | --- |
| Player character | N/A | No | Yes | Yes |
| Follower | No | No | Yes | Yes |
| Enemy | Yes | Yes | Yes | Yes |

`shouldCollide(a,b)` excludes the same unit and ally/ally pairs. All other pairs use swept-circle collision. Units that already overlap may move in a direction that increases their separation.

## Inputs, state and outputs

- **Input:** position P=(x,y), target G, collision radius R, speed v, time step dt, static obstacles, dynamic unit query.
- **State:** accepted detour direction, nearest obstacle, tried directions, distance moved since the last straight-line attempt, visited equal-distance positions.
- **Output:** new position, facing, and one of moving, blocked, stopped or arrived.
- **Functions:** `SteeringAgent.tick(dt)`, `canMove()`, `firstSteeringWall()`, `obstacleDirections()`, `cornerTangents()`.

## Distance rule and continuous collision

Let d=|G−P|, step s=min(v·dt, d), candidate unit vector u and next position Q=P+s·u.

```text
distance(Q, G) <= distance(P, G)
AND sweptCircle(P, Q, R) crosses no active collision obstacle
```

- A very small floating-point tolerance is allowed.
- If the full step would pass the closest point to the target along u, the step can be shortened to the projection (G−P)·u and checked again.
- Probe length H = max(2s, 1.05R, lookahead). With the projection limit, the actual probe length is max(s, min(H, projection)). The movement distance is still s, or the shortened step.
- If every candidate fails the full probe, the shorter actual step can be tested last. It must still pass the complete sweep.
- Static collision occurs when the shortest distance from the segment to the rectangle is less than R. Touching is allowed.
- If several rectangles block, the segment prefix is refined to find the first one touched. This is not an extra direction search.

## Directions parallel to the obstacle

Up means decreasing y and right means increasing x.

| Obstacle relative to the unit | Candidates |
| --- | --- |
| Right or left | Up, down |
| Above or below | Left, right |
| Lower right | Right, down |
| Upper right | Right, up |
| Lower left | Left, down |
| Upper left | Left, up |

The side is found by comparing the circle centre with the rectangle's x and y ranges. Candidates that fail the distance rule are removed and the rest are tried from nearest to farthest. On a tie, the direction that already worked is preferred.

## Rounded corner tangents

The circle's centre cannot enter the rectangle expanded by R (Minkowski sum), whose convex corners become arcs of radius R. At such a corner, movement along both axes can be blocked.

Let C be the nearest convex corner, n=(P−C)/|P−C|, L=|P−C|, q=clamp((R+epsilon)/L, 0, 1) and k=sqrt(1−q²).

```text
t  = (-n.y, n.x)
u1 = -n*k + t*q
u2 = -n*k - t*q
```

When L≈R, k≈0 and both directions are perpendicular to the normal. The two tangents are ordered by target distance and serve as a fallback when the parallel directions are blocked. The full swept circle is tested, so the unit cannot cut through adjacent walls. Tangents are recalculated at each step along a static corner. For a moving circular enemy, the corner radius is the sum of both radii plus a gap.

## Update flow

```text
tick(dt):
    if within arrival tolerance: arrived; return
    if the target changed significantly: clear failed candidates and allow retry
    if stopped and obstacles are unchanged: return
    if dynamic obstacles may have changed and the retry timer expired: start a new round

    compute step and probe length
    if a detour direction is accepted and the straight-line recheck distance is not reached:
        continue that direction first (recalculate tangents at static corners)
    else try straight ahead first
    add the parallel pair from known obstacles
    add the corner tangent pair
    remove directions that increase target distance, were tried or are duplicates
    sort each pair by next-step distance
    if long-probe candidates are exhausted, try actual short-step candidates
    if everything is exhausted: stopped; return

    sweep one candidate only
    if blocked: record the obstacle, retry next tick, keep position
    if safe: commit position, record direction, clear this round's failures
```

Demo values: the straight-line recheck happens after 0.8 × H of accumulated movement, and the retry interval near dynamic blockers is 0.2 s.

## Dynamic units and integration

- Apply the faction matrix first. Then compare the shortest distance from the segment to the other circle's centre with the sum of both radii.
- Use the [Spatial Hash](spatial-hash.md) to find nearby blockers, then run the exact test. Update the hash after the position is committed.
- The player character's mouse target and NPCs use this algorithm. WASD movement in the integrated demo uses a direct safe short step.

## Facing

- Every unit has one of eight Facings. A Facing is a world direction in steps of 45°.
- In the isometric view, 0 is south-east, 1 south, 2 south-west, 3 west, 4 north-west, 5 north, 6 north-east and 7 east.
- A moving unit turns towards its actual direction of movement. An attack or a cast turns it towards the target.
- While moving, the Facing changes only when the direction is more than 0.12 rad beyond the border between two Facings. Without this margin, a unit that walks along a border would flicker.

## Acceptance and limits

- Test single walls, pillars, complex corridors, U-shaped dead ends, lower-right corners and large radii at corners.
- Target distance never increases on a successful move. Rejected directions do not move the unit. There is no wall penetration and no equal-distance loop.
- Passable right angles and convex corners can be rounded. The unit stops in true local minima, closed dead ends and gaps that are too narrow.
- The radius slider in the demo covers 6–40.
- The source doc reports that 432 combinations of corner, radius, speed and frequency, and five random dungeon runs, passed on the latest version. This is not a guarantee of global reachability.
