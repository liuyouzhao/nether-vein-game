# Input

Module: Game Loop

Sources: [rendering-system](../../rendering-system.md) §2, [reactive-steering-demo](../../reactive-steering-demo.md) §1, §2 and §7

## Defined

- The player clicks a target position and the character tries to approach it step by step.
- Screen coordinates are used only for mouse picking and drawing. A click is converted to world coordinates by the inverse isometric projection before it enters the movement system.
- The inverse projection is defined in [Map](../rendering-layer/map.md).
- Camera input and screen logic should be encapsulated, so that render zoom never reaches the combat or movement algorithms.

Integrated demo behaviour:

- WASD manual movement uses a direct, collision-checked short step instead of Reactive Steering.
- The player controls only the player character. Followers cannot be selected or moved.
- Holding Space stops the player character and attacks when an enemy is in reach.
- Keys 1–9 and 0 use the skills of the followers, in the order of the skill bar.

## Not defined

- Key and mouse bindings
- Gamepad support
- Input buffering and rebinding
