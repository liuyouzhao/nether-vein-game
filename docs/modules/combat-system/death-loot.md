# Death / Loot

Module: Combat System

Sources: [combat-resolution](../../combat-resolution.md) §5, §7 and §8, [follower-recovery](../../follower-recovery.md) §4, `enemies/README.md` and `character/party/party.md` in `nether-vein-design`

## Death

- When HP reaches 0, damage resolution raises a death event. It must not be raised twice for the same unit.
- A dead unit must be removed from the [Spatial Hash](../world-system/spatial-hash.md).
- Death is permanent for every character. Nobody revives.
- What happens to the body and its items is defined in `party.md`. In short: when the playable character dies and another member of the Party lives, the items go to the stash of the Party. Every other body stays in the game where the character died, until somebody takes its items.
- A Party without a living playable character cannot enter a game.

The rules of the Dusk Vault demo are older and different:

- An enemy's death advances the level count.
- The player character's death means defeat.
- A dead follower does not revive on the same map. It stays on the ground and returns on the next map.
- All enemies must be cleared before the exit can be used. These numbers and win conditions must not be hard-coded in damage resolution.

## Loot

Enemies drop items and equipment. Nothing else is defined.
