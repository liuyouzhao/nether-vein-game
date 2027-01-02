# Damage Resolution

Module: Combat System

Source: [combat-resolution](../../combat-resolution.md)

There is no standalone demo. The prototype is in `demos/dusk-vault.html` as `strike()`, `magic()` and `damage()`.

## The design has changed

The rules for physical damage below are those of the prototype. `damage-resolution.cpp` still follows them, and only `dusk-vault` uses it. The new rules are in [Physical Combat](physical-combat.md). `items_and_equipment/armour/armour.md` in `nether-vein-design` replaces them:

- Physical damage is Cutting damage and Blunt damage.
- Every item has its own Armour and its own reductions. The Deduction stack uses the items on the hit Body part, from the outside to the inside.
- A critical strike multiplies the damage by the Critical damage of the weapon, which is different for every weapon. Items have lower reductions against it.
- Penetration and IgnoreArmorOnCrit are gone. Some weapons have Armour-breaking damage instead.
- The order is: hit rate, buffs of the target, dodge rate, Body part, block or parry, buffs of the attacker, critical strike rate, then the Deduction stack.

`demos/armour-demo.html` shows these rules. Its numbers are only a start for the balance.

- Nobody can dodge or parry an arrow. Only a shield blocks it.
- There are two Magic resistances instead of one: Energy and Mental. Poison has its own. See `items_and_equipment/magic_resistance/magic_resistance.md`.
- Bleeding, Stunned, Knockdown, Slowed and the damage numbers are new: see `combat/combat.md`.

The formula for magic damage and the hit rate stay as they are.

## Principles

- Resolution is pure data logic. It does not depend on particles, animation or sprites.
- Physical weapon damage is a random range. Hit, dodge and critical strike use unit attributes.
- On a normal hit, weapon penetration reduces the effect of armour.
- A critical strike deals double damage and doubles penetration. Special weapons can ignore armour completely on a critical strike.
- Magic that validly reaches a target makes no hit or dodge roll. Magic resistance reduces its damage.
- Magic must still reach the enemy through the map, by projectile collision or a valid area. It cannot damage through walls or outside its area.

## Inputs

| Parameter | Meaning |
| --- | --- |
| PD_min, PD_max | Attacker's physical damage range |
| HR, CR | Attacker's hit rate and critical strike rate |
| DR | Defender's dodge rate |
| AM | Defender's armour |
| MR | Defender's magic resistance |
| P | Weapon penetration |
| IgnoreArmorOnCrit | Whether the weapon ignores armour on a critical strike |
| D_magic | Raw magic output |
| HP | Defender's current HP |

Rates, penetration and resistance are 0–1. For example, 22% is 0.22.

## Physical damage

A skill can multiply the sampled weapon damage D, for example 1.2 for Whirlwind. The factor is 1 for a Basic attack.

Normal hit:

```text
D = Random(PD_min, PD_max)
OutputDamage = D
EffectiveArmor = AM * (1 - P)
FinalDamageRaw = D - EffectiveArmor
```

Critical strike:

```text
OutputDamage = 2 * D
EffectivePenetration = min(1, 2 * P)
EffectiveArmor = IgnoreArmorOnCrit ? 0 : AM * (1 - EffectivePenetration)
FinalDamageRaw = 2 * D - EffectiveArmor
```

Normal hits do not benefit from IgnoreArmorOnCrit. Doubled penetration is limited to 100%, so armour never becomes negative.

The prototype then applies:

```text
FinalDamage = max(0, round(FinalDamageRaw))
TargetHP = max(0, TargetHP - FinalDamage)
```

The zero minimum and the rounding are demo details that the formal design can change.

### Example

D=100, AM=40, P=20%.

| Attack | Armour reduction | Final damage |
| --- | ---: | ---: |
| Normal hit | 40 × 80% = 32 | 68 |
| Critical strike | 40 × 60% = 24 | 176 |
| Critical strike that ignores armour | 0 | 200 |

## Magic damage

```text
FinalDamageRaw = D_magic * (1 - MR)
FinalDamage = max(0, round(FinalDamageRaw))
```

For example, 100 magic output against 25% resistance deals 75. The prototype limits MR to 0–1, and magic cannot crit.

## Flow

```text
ResolvePhysical(attacker, target, weapon):
  1. Check that both are alive, faction, attack range, LOS and cooldown.
  2. Roll; if random >= attacker.HR, return MISS.
  3. Roll; if random < target.DR, return DODGE.
  4. Roll; if random < attacker.CR, mark CRITICAL.
  5. Pick base damage from [PD_min, PD_max].
  6. Compute output damage and effective armour for a normal or critical hit.
  7. Get final damage and reduce HP.
  8. Return HitResult; if HP <= 0, raise a death event.

ResolveMagic(caster, target, spellPower):
  1. The skill or projectile system has already checked space and faction.
  2. Make no hit or dodge roll.
  3. Compute final damage from MR.
  4. Reduce HP, return the result and raise a death event if needed.
```

In the prototype, the chance of a valid physical hit is HR × (1−DR). CR is rolled only after a hit that was not dodged.

```text
HitResult
  attackerId, targetId
  kind: physical | magic
  outcome: miss | dodge | hit | critical
  rawDamage, effectiveArmor, finalDamage
  hpBefore, hpAfter, killed
```

The random source can be passed in by the caller for repeatable tests. This is an engineering suggestion, not a game rule.

## Boundaries

- [Unit Attributes](unit-attributes.md) provides DerivedStats.
- [Spatial Hash](../world-system/spatial-hash.md) provides candidates in attack range.
- [Line of Sight](../world-system/line-of-sight.md) validates visibility and obstacles.
- [Projectile / Area Mask](../world-system/projectile-area-mask.md) finds the first collision or the valid area targets.
- The presentation layer consumes the result. The render frame rate must not change it.

## Open questions

- How hit rate and dodge rate combine. The prototype rolls them separately.
- Minimum damage and rounding
- The formal magic formula. The original wording was "damage − (1 − magic resistance percentage)", and the prototype implements it as multiplication.
- Whether magic can crit, and whether resistance can be negative

## Acceptance

- HR=0 always misses. HR=100% with DR=0 always passes the hit and dodge rolls.
- Equipment and buffs cannot push CR above 45%.
- With no armour, a normal hit deals D and a critical strike deals 2D.
- Penetration above 50% is limited to 100% when doubled.
- Ignoring armour on a critical strike works for any armour value.
- MR=0 does not reduce magic and MR=100% reduces it to 0. DR does not affect magic.
- A projectile or area with no valid hit deals no damage.
- HP never drops below 0, and one unit's death event is not raised twice.
- Tests with fixed random numbers run without a graphical interface.
