# Events

Module: Game Loop

Sources: [combat-resolution](../../combat-resolution.md) §5–8, [unit-data-model](../../unit-data-model.md) §6

## Defined

| Event | Raised when | Effect |
| --- | --- | --- |
| Death | HP reaches 0 during damage resolution | See [Death / Loot](../combat-system/death-loot.md). Must not be raised twice for the same unit |
| Spawn, Upgrade, Equip, Unequip, BuffAdded, BuffExpired | The unit changes in that way | Derived attributes are recalculated. See [Unit Attributes](../combat-system/unit-attributes.md) |

The presentation layer consumes the `HitResult` of [Damage Resolution](../combat-system/damage-resolution.md) to show animation, floating text, effects and sound.

## Not defined

- Event delivery (queue, immediate callback or other)
- Event ordering
- The full event list
