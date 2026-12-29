# Skill Execution

Module: Combat System

Sources: [combat-resolution](../../combat-resolution.md) §4–7, [magic-particle-system](../../magic-particle-system.md) §4–5 and §7, `profiles.md` in `nether-vein-design/character/attributes_and_profiling/profiles/`

## Defined

- The skill or projectile system validates space and faction before magic damage is resolved.
- Whether a spell penetrates enemies is set by its configuration.
- If the centre of an area spell is inside a solid wall, cast validation should reject it or follow the spell's rule.
- A character learns skills from scrolls and books that enemies drop, from merchants and as rewards. There are no skill points and no skill tree.
- A skill has no value that grows. Blizzard (Level 1) and Blizzard (Level 2) are two different skills.

Projectile, beam and area shapes are defined in [Projectile / Area Mask](../world-system/projectile-area-mask.md).

## Basic attack

- A Basic attack is a normal attack that costs no MP and hits one target. This is true for every unit, including the player character. Only skills hit several targets.
- The player character attacks the chosen enemy, or the closest one in reach if none is chosen.
- A staff in the Main hand shoots a bolt. It deals magic damage, so it never misses and magic resistance reduces it. When an enemy is within melee reach, the unit uses melee instead. See [Unit Attributes](unit-attributes.md) for the choice of hand.

## Common rules

- No unit attacks or casts while moving. `ActionLock` holds the unit in place for a short time.
- Every skill belongs to one unit. It uses the MP of its owner and has its own cooldown. The skills of one unit form its Skill group.
- Followers use Basic attacks by themselves. The player decides when they use their skills.
- A dead unit cannot use its skills.

## Demo values

These are trial values, not formal rules.

| Skill | Owner in the demo | MP | Cooldown | Behaviour |
| --- | --- | ---: | ---: | --- |
| Fireball | Hero | 22 | 0.68 s | 0.81 × MD, stops at the first collision |
| Blizzard | Hero | 55 | 5.5 s | 0.18 × MD every 0.56 s for 3.15 s, and slows |
| Lightning Bolt | Follower with a staff | 40 | 3 s | 0.4 × MD at once to the first enemy in line, range 400 |
| Whirlwind | Follower with a sword and shield | 30 | 5 s | 1.2 × weapon damage to every visible enemy within 84. Each hit is resolved separately |

| Other attack | Behaviour |
| --- | --- |
| Staff bolt | 0.12 × MD, range 250, no MP cost |
| Boss blast | 92 raw magic damage around the Boss after a warning |

## Not defined

- Skill list
- Casting stages, interruption, final costs and cooldowns
