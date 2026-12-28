# NPC Combat AI

Module: Combat System

Sources: [line-of-sight-demo](../../line-of-sight-demo.md) §4, [follower-formation-demo](../../follower-formation-demo.md) §1 and §6, [combat-resolution](../../combat-resolution.md) §7, [spatial-hash-demo](../../spatial-hash-demo.md) §5

## Defined

- An entity can be chosen as a target only if it is within perception radius and in line of sight.
- Candidates come from the [Spatial Hash](../world-system/spatial-hash.md) and are then checked for faction, distance and line of sight.
- NPCs use the shared local movement algorithm, with no global pathfinding or smart unsticking.

Follower decision order:

```text
if off screen and left behind -> follower recovery
if still attacking or casting -> stand still
if a visible enemy is within melee reach -> melee Basic attack
if a visible enemy is within shooting range -> ranged Basic attack
if a visible enemy is in combat range -> chase
else -> Reactive Steering to the assigned formation slot
```

Follower recovery is defined in [Formation](../world-system/formation.md).

Only a unit with a staff in the Main hand has a shooting range.

Followers fight only while they are close to the leader. They use Basic attacks by themselves, but never their skills. The player triggers those, see [Skill Execution](skill-execution.md).

All Basic attacks hit a single target.

## Not defined

- Target priority
- Enemy types and their behaviour
- Boss behaviour
- Leaving combat and returning
