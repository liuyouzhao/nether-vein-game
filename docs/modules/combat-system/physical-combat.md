# Physical Combat

Module: Combat System

Sources: `combat/combat.md` and `items_and_equipment/armour/armour.md` in `nether-vein-design`. They hold the rules. This file only says how the code is built.

The HTML version of the rules is `demos/combat/rules.js`.

## Parts

Each part only uses the ones above it. None of them knows a window, a picture, a sound or the values of a real item.

| Files in `src/combat-system` | What it does |
| --- | --- |
| `physical-equipment.h`, `combat-constants.h` | Data: weapons, armour, shields, Body parts, and one set of constants each for men and women |
| `hit-buffs` | Passive skills and buffs that change one attack |
| `combatant` | One character: equipment, rates from attributes and weight, and what changes with time, such as HP, SP, Bleeding and Knockdown |
| `deduction-stack` | How the items on a Body part stop damage and lose Armour |
| `attack-cycle` | When a blow begins, when it lands, the pause, and the change of hands |
| `physical-attack` | One attack, from the Hit rate to the HP |

## One step of the game

```text
advanceCondition()          time passes for every character
AttackCycle::advance()      who begins a blow, and whose blow lands now
  the World System          who is in reach, and who is behind whom
resolveAttack()             changes the target and gives an AttackResult
  events                    the Rendering Layer shows the AttackResult
```

- The Rendering Layer reads `AttackCycle::Step`, `AttackResult` and `Condition`. It never changes them.
- The damage comes when the weapon lands. The time of this comes with the weapon as data (`BlowTime`), so that the rules do not ask an Animation.
- Random numbers and constants are passed in, so every fight can be repeated exactly.

## Order of an attack

```text
Hit rate -> buffs of the target -> dodge -> parry or block -> buffs of the attacker -> critical strike -> Deduction stack -> HP and debuffs
```

Both lists change a `PendingHit`, and the later steps use it. A new kind of effect needs a value in `HitEffect` and a case in `hit-buffs.cpp`. The attack itself does not change.

## Tests

`tests/golden/physical-combat.mjs` records random fights with `demos/combat/rules.js`, and `tests/physical-combat-test.cpp` must get the same results. After a change of the rules, change both versions and record again.

## Not done

- `dusk-vault` still uses the prototype rules of [Damage Resolution](damage-resolution.md).
- The values of weapons and armour are only in the HTML demo.
- Reach while running, and everything about magic.
