# Dungeon Generation

Module: World System

Source: [dfs-dungeon-generator](../../dfs-dungeon-generator.md)

Demo: `demos/dfs-dungeon-generator.html` (v0)

Generates one random map for each level of a multi-level dungeon in a single-player, isometric game. Each map is generated once. The game does not use global pathfinding at run time.

The levels themselves (Veins) are listed in `nether-vein-design/dungeon/veins.md`. How the generator settings differ per Vein is not defined.

## Principles

- Every level is a random maze. The map must be connected, but must not consist only of narrow corridors.
- Every level contains an entrance, a Boss, an entrance to the next level, a portal and a treasure chest.
- The Boss, chest and portal have dedicated, more spacious rooms. Normal rooms also appear at random.
- Room size, room shape and corridor width are configurable. By default, a DFS maze is generated and some nodes are then enlarged into rooms.
- The entrance to the next level is tied to the Boss and can be unlocked through combat state.
- The generator is responsible only for the map and its special positions. Enemies, chest contents, portal interaction, rendering and combat rules belong to other systems.

## Data model

| Data | Meaning |
| --- | --- |
| Seed | Random seed, used to reproduce a map |
| Size | Side length of the node grid |
| Node | Node ID, grid coordinates, adjacent node IDs, room size, shape and type |
| Edge | Two connected nodes and the corridor width |
| Special | Entrance, Boss, chest, portal, entrance to the next level |
| Occupancy Grid | At run time, 0 is walkable and 1 is blocked |
| Room Shape | rectangle, octagon, cross, cave or mixed |

The logical graph is separate from the ground grid. The graph handles connectivity and the placement of special elements. The grid handles unit collision, line of sight and ground effects.

## Algorithm

### 1. Build the DFS maze

Starting at entrance node 0, run a random depth-first traversal with a stack (Recursive Backtracker).

```text
create Size × Size nodes
visited = {entrance}; stack = [entrance]
while stack is not empty:
    a = stack.top()
    candidates = unvisited neighbours of a (up, down, left, right)
    if candidates is empty:
        stack.pop()
        continue
    b = seeded random choice from candidates
    connect a <-> b
    visited.add(b)
    stack.push(b)
```

The result is a spanning tree: N nodes have N−1 edges and every node is reachable from the entrance. This version adds no loops, so dead ends are a natural result.

### 2. Place the required elements

1. Run one BFS from the entrance to get the graph distance of every node.
2. The farthest node becomes the Boss room.
3. Choose the chest from the leaf nodes, excluding the entrance and Boss. Prefer a random leaf from the farther half. If there is no other leaf, use another valid node.
4. Choose the portal at random from unused nodes whose distance from the entrance is at least max(2, Boss distance × 30%). If there are too few candidates, use another valid node.
5. Put the entrance to the next level inside the Boss room, offset away from the incoming corridor, and mark it as unlocked by the Boss's death.

BFS is used only during generation, never for character movement.

### 3. Enlarge rooms and connect corridors

- The entrance, chest and portal are always rooms. The Boss has its own large room.
- Other nodes are enlarged at random according to the room density. The remaining nodes stay narrow corridor nodes.
- Room outlines come from shape templates. Horizontal or vertical corridors then connect them along the DFS edges.
- For the grid, start with all walls, then carve rooms and corridors. Corridor ends must intersect the rooms.
- Corridor width and the narrowest doorway must fit the character's collision diameter. A connected graph does not guarantee that a large Boss or character can pass.

## Demo parameters

| Parameter | Values |
| --- | --- |
| Node grid side | 5, 7, 9, 12 |
| Room density | 0–100% |
| Room size | 3, 5, 7, 9 map units |
| Corridor width | 1–5 map units |
| Shape | Rectangle, octagon, cross, cave, mixed |
| Entrance, chest and portal rooms | At least 5×5 |
| Boss room | 9×9 |
| Distance between node centres | 11 map units |

The entry point is `generateDungeon(config)`. It returns `nodes`, `edges`, `special` and map metadata, and the map can be exported as JSON.

The integrated demo uses 4×4 nodes, room size 7 and corridor width 3, rasterised to cells of 40 units. These are trial settings, not fixed values.

## Complexity

DFS and BFS are O(V+E). Rasterising grows with the number of cells.

## Acceptance

- The same seed and parameters give the same logical map. Different seeds give different layouts.
- DFS visits every node. Special nodes are distinct, except that the entrance to the next level shares the Boss room.
- Every special node is reachable from the entrance, and special rooms are large enough.
- The map stays connected when shape, room size and corridor width change.
- Doorways, corners, corridors and portal landing points are checked with real collision radii.
- The unlock state is managed by the combat or level system. The integrated demo requires all enemies to be cleared, which is stricter than the Boss death condition marked by the generator.
