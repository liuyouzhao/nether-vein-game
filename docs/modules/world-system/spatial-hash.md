# Spatial Hash

Module: World System

Source: [spatial-hash-demo](../../spatial-hash-demo.md)

Demo: `demos/spatial-hash-demo.html` (v0)

## Principles

- The Spatial Hash is a core map algorithm for quickly finding units near a position.
- Collision, enemy perception, target queries, area damage and particle or projectile candidate checks should use local queries first.
- It uses a simple uniform grid, not a complex spatial tree or a full-map scan.
- It only selects candidates. Collision, distance, faction and line of sight are decided by their own systems.

## Data model

```text
CellSize = S > 0
bucketKey(x,y) = (floor(x/S), floor(y/S))
buckets: Map<CellKey, Set<EntityId>>
entries: Map<EntityId, {entity, key}>
```

Each active unit is stored in one bucket by its circle centre and has a unique ID. The map's obstacle grid can be queried separately. The prototype uses the string key `"cx,cy"`. C++ can use an integer coordinate struct with a hash.

## Maintenance

- **insert(entity):** compute the cell, create the bucket if needed, store the ID and the reverse index.
- **remove(id):** use the reverse index to delete the ID from its bucket, free the bucket if empty and delete the entry.

```text
move(id, newX, newY):
    entry = entries[id]
    newKey = bucketKey(newX, newY)
    if newKey != entry.key:
        oldBucket.remove(id)
        eraseOldBucketIfEmpty()
        newBucket.insert(id)
        entry.key = newKey
    update the entity's world coordinates
```

Movement inside a cell only updates coordinates. Teleports after leaving the screen, deaths, revivals and newly generated rooms must also keep the index up to date.

## Queries

**queryCircle(x, y, r)**

1. Go through the cells from floor((x−r)/S) to floor((x+r)/S), and the same for y.
2. Collect the entities in those buckets.
3. Keep those where (entity.x−x)² + (entity.y−y)² <= r².
4. Return the results, plus the candidates and cells for debugging.

**queryAABB(minX, minY, maxX, maxY)** works the same way, but keeps entities whose centre is inside the AABB.

```text
candidateIDs = empty
for key in cellsOverlapping(queryBounds):
    candidateIDs.addAll(buckets[key])
for id in candidateIDs:
    if exactGeometryTest(entity[id], query):
        results.add(entity[id])
```

Each entity has one bucket, so IDs do not repeat. If large entities are later stored in several cells, queries must remove duplicates.

## Integration

- **Movement:** query the area around the swept segment, then run exact swept-circle collision.
- **Attacks and AI:** query units within the action radius, then check faction, distance and line of sight.
- **Projectiles and area damage:** query the enemies that may be affected, then run the segment or area mask test.
- **Viewport culling:** a conservative AABB from the inverse screen transform can pre-select units before the exact screen test. The integrated demo currently uses a simple projected bounds check instead.

Units are stored by centre, so collision queries must be enlarged by at least the largest target collision radius. Otherwise a large enemy whose edge is inside the query but whose centre is outside is missed. The integrated demo enlarges the range by the movement distance, unit radius and an extra margin.

## Performance

Insert, remove and move are O(1) on average. A query costs O(cells + candidates), and dense buckets can still degrade. Cells that are too small increase the number of cells visited, and cells that are too large increase unrelated candidates. Choose the size from common unit sizes and query radii. The integrated demo uses 96 world units as a trial value.

## Acceptance

- Circle and AABB queries match a full scan.
- The index stays correct for cell changes, negative coordinates, boundaries, teleports and removals.
- Candidate count, cell migrations and query time are checked with dense areas and many moving entities.
- Allies that pass through each other stay in the index. Faction filtering decides whether they collide.
