# Map

Module: Rendering Layer (Raylib)

Source: [rendering-system](../../rendering-system.md) §1–5 and §8

The rendering layer only consumes map and unit data. Making an obstacle transparent or culling it must not change physics collision, skill checks or line of sight.

## Requirements

| System | Requirement |
| --- | --- |
| Map rendering | Dungeon map, environment, walls and rooms |
| Depth sorting | Required, for correct front and back overlap |
| Occlusion transparency | Required, walls that hide characters become locally semi-transparent |
| Line of Sight | Required, handled as separate visibility |
| Fog of war | Not needed, no exploration history |
| Viewport culling | Required, simple culling by visible screen area |

## Coordinates and projection

Maps and units are stored in 2D world coordinates (x,y). The isometric view is a projection, not the logical map.

```text
projectedX = x - y
projectedY = (x + y) * 0.53

screenX = width / 2 + (projectedX - cameraX) * zoom
screenY = height * 0.49 + (projectedY - cameraY) * zoom
```

cameraX and cameraY are the projected position of the player character. The inverse, used when the mouse clicks the ground:

```text
A = (screenX - width/2) / zoom
B = (screenY - height*0.49) / zoom / 0.53
worldX = hero.x + (A + B) / 2
worldY = hero.y + (B - A) / 2
```

0.53 and 0.49 are demo values. Collision, Spatial Hash, skills and line of sight all use world coordinates.

## Layers and depth sorting

1. The static ground, and back walls suitable for caching, form the bottom layer. The prototype caches them off screen and copies the visible part.
2. Remains, and dead party members that lie on the ground. They are under everything that stands. While a member is still falling, it is in the draw queue.
3. Ground effects, such as area masks and target markers.
4. Walls, decorations, doors, chests and units share one draw queue.
5. The queue is sorted by the projected Y of each object's ground foot point, ascending. Farther objects are drawn first. A stable ID can break ties to prevent flicker.
6. Projectiles, particles and floating text go to their own layers. Some prototype effects are drawn directly above units.
7. Screen lighting, vignette and HUD.

```text
RenderItem { id, worldPosition, screenBounds, footY,
             drawLayer, textureOrDrawCommand, alpha }

queue = items intersecting viewport and allowed by visibility
sort(queue, by footY ascending)
draw(queue)
```

Fine particle depth, large walls that span several depth layers and Paper Doll internal order need extra work based on the assets' anchors and heights. The prototype does not solve every complex scene.

## Occlusion transparency

```text
for occluder in visibleForeground:
    if its projected bounds overlap a protected actor
       and it is in front of that actor:
        desiredAlpha = fadedAlpha
    else:
        desiredAlpha = 1
    render occluder using desiredAlpha
```

The demo sets a wall's alpha to 0.32 when the projected difference is under 56 in X and 62 in Y. Other objects use an approximate rectangle. This is a rough proximity test, so an extra wall may fade, and alpha changes without a transition. The formal version can interpolate alpha smoothly and check the order of ground anchors.

Transparency must never be written back to walkability or line of sight data.

## Visibility and culling

- Cull by screen rectangle and object size. Leave a margin for sprite height and particle radius, so an object is not culled while its image is still visible.
- In the demo, an enemy is drawn only if it is alive, in the viewport, within 425 world units of the player character and in line of sight. Allies only need to be alive and in the viewport.
- The minimap can show the map and enemy markers. This does not mean that an enemy is visible in the main view.
- The same rules can be used to cull effects, but must not affect particle collision or damage updates.

The prototype keeps objects whose projected centre is within W/(2·zoom)+75 in X and H/(2·zoom)+145 in Y of the camera. The formal version can intersect AABBs with the visible screen rectangle. Complex occlusion culling is not needed.

## Acceptance

- Overlap changes correctly when a character moves in front of or behind a wall.
- Depth still follows the foot point when body or sprite size changes.
- An occluder turns semi-transparent and recovers afterwards. The wall still blocks movement, projectiles and line of sight.
- Clicked world coordinates are accurate while the camera moves or zooms, and sprite edges are not culled too early.
- There is no fog of war. An enemy stops being shown in the main view when line of sight is lost.
