# Death / Loot

Module: Combat System

Sources: [combat-resolution](../../combat-resolution.md) §5, §7 and §8, [follower-recovery](../../follower-recovery.md) §4, `enemies/README.md` in `nether-vein-design`

## Death

- When HP reaches 0, damage resolution raises a death event. It must not be raised twice for the same unit.
- A dead unit must be removed from the [Spatial Hash](../world-system/spatial-hash.md), and added again if it revives.

Demo rules, not formal ones:

- An enemy's death advances the level count.
- The player character's death means defeat.
- A dead follower does not revive on the same map. It stays on the ground and returns on the next map.
- In the final game, an NPC in the camp will revive followers. This is not designed yet.
- All enemies must be cleared before the exit can be used. These numbers and win conditions must not be hard-coded in damage resolution.

## Loot

Enemies drop items and equipment. Nothing else is defined.
