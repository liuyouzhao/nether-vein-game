# Line of Sight

Module: World System

Source: [line-of-sight-demo](../../line-of-sight-demo.md)

Demo: `demos/line-of-sight-demo.html` (v0)

## Principles

- Line of Sight (LOS) is used for enemy perception, attacks, spell casting and area magic blocking.
- There is no fog of war and no exploration history. The map and minimap can be shown directly.
- Blocking depends on map geometry, not on render transparency. A wall drawn semi-transparent still blocks.
- LOS tests a straight line. It does not find routes around walls.

## Input and output

Input: occupancy grid `grid[y][x]` (0 walkable, non-zero blocked), cell size S, world positions A=(ax, ay) and B=(bx, by).

| Output | Meaning |
| --- | --- |
| clear | Whether the finite segment from A to B is unobstructed |
| visited | Cells the segment passes through, for debugging |
| blocker | The first blocking cell |
| t | Position of the hit along the segment, 0–1 |
| x/y | Hit point or end point |
| visible | Optional: within vision range and clear |

Positions outside the map count as walls.

## Algorithm: 2D DDA / Supercover

The segment is P(t)=A+t(B−A), with dx=bx−ax, dy=by−ay and t from 0 to 1.

1. Compute the start cell i=floor(ax/S), j=floor(ay/S).
2. Compute the step signs sx and sy.
3. Compute deltaX=S/abs(dx) and deltaY=S/abs(dy), or Infinity when that component is zero.
4. Compute tX and tY, where the segment crosses the next vertical and horizontal grid lines.
5. Check the start cell, then keep advancing to the neighbour with the smaller crossing value.
6. Stop at the end point or at the first wall or map boundary.

```text
check(startCell)
while min(tX,tY) <= 1:
    if tX == tY:  // passes through a cell vertex
        check(x+sx, y)
        check(x, y+sy)
        x += sx; y += sy
        tX += deltaX; tY += deltaY
        check(x,y)
    else if tX < tY:
        x += sx; check(x,y); tX += deltaX
    else:
        y += sy; check(x,y); tY += deltaY
    if blocked: return hit
return clear
```

### Corners and grid lines

- When the segment passes exactly through a vertex, both side cells and the diagonal cell are checked. This prevents seeing through an infinitely small gap between two walls.
- When the segment runs exactly along a grid line, the cells on both sides are checked. A floating-point tolerance detects this case.
- Zero length, horizontal, vertical and negative directions, and end points inside walls, are handled explicitly.

This is a conservative Supercover test. The segment has zero width, so magic with a real collision radius still needs [projectile collision](projectile-area-mask.md).

## Use by other systems

```text
candidates = spatialHash.queryCircle(observer, visionRange)
for target in candidates:
    if not validFaction(target): continue
    if distance(observer,target) > visionRange: continue
    if traceLOS(observer,target).clear: markVisible(target)
```

- **AI:** a target must be within perception radius and in LOS.
- **Melee:** needs attack range, a living enemy and no obstruction before damage resolution.
- **Area spells:** test LOS from the area centre to each candidate cell centre, and to the exact target position when dealing damage if needed.
- **Fireball:** still needs moving segment collision. Casting, display and hit are separate steps.
- **Rendering:** the whole map is visible. The integrated demo shows enemies in the main view by vision radius and LOS, and shows the remaining enemies directly on the minimap. This is a trial choice, not fog of war.

Functions: `traceLOS(grid,cellSize,ax,ay,bx,by)` and `visibility(grid,cellSize,a,b,range)`.

## Performance

The cost is O(cells crossed). Production code can turn off the `visited` record. Limit checks to the on-screen perception range and use the Spatial Hash to reduce targets.

## Acceptance

- Test clear lines, walls, vertex gaps, lines along the grid, horizontal and vertical lines, reversed segments, targets outside the map, end points inside walls and maximum vision range.
- Wall transparency does not affect the result.
- No fog of war or global pathfinding is introduced.
