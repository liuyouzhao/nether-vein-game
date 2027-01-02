# Modules

One file for each subsystem in the [game architecture](../game-architecture.svg). The game is written in C++ with raylib and targets a Steam release.

A subsystem with no definition in the existing docs contains only its title. Values marked as demo or prototype are not final.

## Subsystems

"Defined" means that the existing docs describe the subsystem. It can still have open questions.

| Module | Subsystem | Status |
| --- | --- | --- |
| Game Loop | [Input](game-loop/input.md) | Mostly undefined |
| | [Tick](game-loop/tick.md) | Mostly undefined |
| | [Events](game-loop/events.md) | Mostly undefined |
| World System | [Dungeon Generation](world-system/dungeon-generation.md) | Defined |
| | [Movement / Collision](world-system/movement-collision.md) | Defined |
| | [Spatial Hash](world-system/spatial-hash.md) | Defined |
| | [Line of Sight](world-system/line-of-sight.md) | Defined |
| | [Formation](world-system/formation.md) | Defined |
| | [Projectile / Area Mask](world-system/projectile-area-mask.md) | Defined |
| Combat System | [Unit Attributes](combat-system/unit-attributes.md) | Defined |
| | [Skill Execution](combat-system/skill-execution.md) | Partial |
| | [Damage Resolution](combat-system/damage-resolution.md) | Defined |
| | [Physical Combat](combat-system/physical-combat.md) | Defined |
| | [Buff / Debuff](combat-system/buff-debuff.md) | Partial |
| | [Death / Loot](combat-system/death-loot.md) | Death partial, loot undefined |
| | [NPC Combat AI](combat-system/npc-combat-ai.md) | Partial |
| Rendering Layer | [Map](rendering-layer/map.md) | Defined |
| | [Paper Doll](rendering-layer/paper-doll.md) | Defined |
| | [Render System](rendering-layer/render-system.md) | Partial |
| | [VFX](rendering-layer/vfx.md) | Defined |
| | [Lighting](rendering-layer/lighting.md) | Partial |
| | [UI](rendering-layer/ui.md) | Empty |

## Classification of the existing docs

| Doc | Main subsystem | Also used by |
| --- | --- | --- |
| [dfs-dungeon-generator](../dfs-dungeon-generator.md) | Dungeon Generation | - |
| [reactive-steering-demo](../reactive-steering-demo.md) | Movement / Collision | Input, Tick |
| [spatial-hash-demo](../spatial-hash-demo.md) | Spatial Hash | NPC Combat AI |
| [line-of-sight-demo](../line-of-sight-demo.md) | Line of Sight | NPC Combat AI |
| [follower-formation-demo](../follower-formation-demo.md) | Formation | Movement / Collision, NPC Combat AI, Tick |
| [follower-recovery](../follower-recovery.md) | Formation | Death / Loot |
| [magic-particle-system](../magic-particle-system.md) | Projectile / Area Mask, VFX | Skill Execution, Buff / Debuff, Tick |
| [unit-data-model](../unit-data-model.md) | Unit Attributes | Buff / Debuff, Events, Tick |
| [combat-resolution](../combat-resolution.md) | Damage Resolution | Skill Execution, Death / Loot, NPC Combat AI, Events, Tick |
| [rendering-system](../rendering-system.md) | Map, Paper Doll, Lighting | Render System, VFX, Input |

## Not in the architecture

`demos/dusk-vault.html` contains these features, but the architecture has no subsystem for them:

- Sound
- Interaction with chests, portals and exits
