# Unit Attributes

Module: Combat System

Sources: [unit-data-model](../../unit-data-model.md), `attributes.md` and `profiles.md` in `nether-vein-design/character/attributes_and_profiling/`

There is no standalone demo. The prototype is in `demos/dusk-vault.html` as `derive()`, `spawn()` and `control()`.

## The design has changed

Armour is not an attribute of a unit any more. Every item has its own: see `items_and_equipment/armour/armour.md` in `nether-vein-design`. Weapon penetration and "critical ignores armour" are gone too. The attribute bonus of a weapon is now a share of its damage and has a limit for each Internal Attribute, and so has the bonus to attack speed. An attack is a blow of fixed length and a pause. The code and the rules below are still the old ones.

## Principles

- The game is single-player, so attributes need no network synchronisation.
- The only Internal Attributes are Strength (STR), Dexterity (DEX) and Intelligence (INT).
- External Attributes come from Internal Attributes, weapon, equipment, and buffs and debuffs.
- The maximum level is 60, with 3 attribute points per level. The three rate attributes reach their base maximum at DEX 180.
- Each weapon has separate growth weights for damage and swing speed, and can use its own STR/DEX/INT ratio.
- The data model is separate from rendering, movement and combat presentation.

There are no roles or classes. A character's background determines the starting values of its Internal Attributes. The effect of each background is not decided.

Followers are full units like the player character. They have the same attributes, resources and Profiles. Only what controls them is different.

## Profile

A unit's Profiles (name, gender, background) are part of Unit Attributes, not a separate subsystem. In the demo, only party members have a complete set. The values of the followers are placeholders.

## Main hand and Off hand

- The Main hand is the right hand and the Off hand is the left hand. The Off hand can hold a second weapon or a shield.
- A staff in the Main hand gives the unit a ranged Basic attack.
- In melee, a unit uses the hand whose weapon has the higher average physical damage. This is `chooseMeleeHand()`.
- External Attributes are derived once for each hand, because damage and attack interval depend on the weapon.

## Dependencies

`+` increases, `~` decreases, `-` has no direct effect, `W` depends on weapon weights or settings.

| External Attribute | STR | DEX | INT | Weapon | Equipment E | Buffs B | Current load |
| --- | --- | --- | --- | --- | --- | --- | --- |
| HP: maximum health | + | - | - | - | + | + | - |
| MP: maximum magic | - | - | + | - | + | + | - |
| SP: maximum stamina | + | - | - | - | + | + | - |
| PD: physical damage | W | W | W | W | + | + | - |
| MD: magic damage | - | - | + | - | + | + | - |
| MR: magic resistance | - | - | - | - | + | + | - |
| AM: armour | - | - | - | - | + | + | - |
| DR: dodge rate | - | + | - | - | + | + | ~ |
| HR: weapon hit rate | - | + | - | - | + | + | - |
| CR: critical strike rate | - | + | - | - | + | + | - |
| ENC: carry capacity | + | - | - | - | + | + | - |
| RunSpeed | + | + | - | - | - | - | ~ |
| AttackSpeed | W | W | W | W | - | - | - |

The exact numbers for the last two are not final. Equipment and buffs can still affect running speed and dodge indirectly, through actual weight or carry capacity.

## Confirmed formulas

Each attribute has its own equipment bonus and buff bonus. There is no single E or B shared by all attributes. Debuffs can be negative numbers.

```text
HP  = STR * 10 + E_HP + B_HP
MP  = INT * 10 + E_MP + B_MP
SP  = STR * 10 + E_SP + B_SP
PD  = W_STR * STR + W_DEX * DEX + W_INT * INT + WD + E_PD + B_PD
MD  = INT * 10 + E_MD + B_MD
MR  = E_MR + B_MR
AM  = E_AM + B_AM
ENC = STR * 10 + E_ENC + B_ENC
```

WD is the weapon's base damage range, so PD is a range [PD_min, PD_max]. Each valid physical attack samples from it. For example, damage weights 50/50/0 mean W_STR=0.5, W_DEX=0.5 and W_INT=0.

All probabilities and percentages are stored as 0–1 floating-point numbers.

| Attribute | Base maximum at DEX 180 | E and B |
| --- | ---: | --- |
| DR | 67% | Add percentage points directly, never above 67% |
| HR | 100% | Add percentage points directly, never above 100% |
| CR | 45% | Add percentage points directly, never above 45% |

## Prototype formulas

These are demo implementation details, not final balance values. The maximums above are confirmed, but the growth curve from DEX 0 to 180 is not. The demo uses linear growth.

```text
HR = clamp(DEX / 180 * 1.00 + E_HR + B_HR, 0, 1.00)
CR = clamp(DEX / 180 * 0.45 + E_CR + B_CR, 0, 0.45)
LoadRatio = ActualWeight / max(1, ENC)
DR = clamp(DEX / 180 * 0.67 + E_DR + B_DR - 0.15 * LoadRatio, 0, 0.67)
RunSpeed = (171 + 0.65 * STR + 0.85 * DEX)
           * (1 - 0.32 * clamp(LoadRatio, 0, 1))
AttackInterval = WeaponBaseInterval /
                 (1 + (STR * S_STR + DEX * S_DEX + INT * S_INT) / 180)
MR = clamp(E_MR + B_MR, 0, 1)
```

- ActualWeight is the weight carried and ENC is the capacity. They must be separate fields.
- In the demo, load still reduces dodge at DEX 180, so the final DR can be below 67%.
- S_STR, S_DEX and S_INT are the swing speed weights and need not equal the damage weights.
- Weapon penetration and the "critical ignores armour" flag belong to the weapon data and are used by [Damage Resolution](damage-resolution.md).

The demo uses these resource values for the player character and the followers. `Resources` applies the rules, and the demo supplies the numbers:

| Rule | Value |
| --- | --- |
| SP cost while running | 24 per second |
| SP recovery while walking or standing | 39 per second |
| Walking speed after SP runs out | 58% of running speed |
| Fatigue ends | Above 24% of maximum SP |
| MP recovery | 7.5 per second |
| HP recovery | 4 per second, after 5 s out of combat |

## Suggested data structure

```text
Unit
  id, faction, kind
  profile: { name, gender, background }
  position, radius, movementState
  intrinsic: { str, dex, int }
  mainHand, offHand (optional), shield
    weapon: { type, minDamage, maxDamage, damageWeights[3],
              speedWeights[3], baseAttackInterval, reach,
              penetration, critIgnoresArmor,
              ranged (optional): { magicDamageShare, speed, radius, range } }
  equipmentModifiers
  activeBuffs[]: { id, modifiers, remainingTime }
  actualWeight
  derived: { maxHP, maxMP, maxSP, pdMin, pdMax, md,
             mr, armor, dodge, hit, crit, capacity,
             runSpeed, attackInterval }
  resources: { hp, mp, sp }
  cooldowns, alive
```

## Update flow

```text
Spawn / Upgrade / Equip / Unequip / BuffAdded / BuffExpired
  -> read Internal Attributes
  -> sum equipment and active buff bonuses
  -> compute carry capacity and current load ratio
  -> compute the PD range and the other External Attributes
  -> clamp rates to their limits
  -> write DerivedStats
  -> limit current HP / MP / SP to the new maximums
```

Current resources and their maximums are stored separately. Equipment and buff changes should not refill resources by default. Normal frame updates handle only status timers, cooldowns, stamina and resource recovery.

## Open questions

- Growth curve from DEX 0 to 180
- Load penalty for dodge
- Final running speed and attack speed values
- Valid ranges for attributes that are not rates
- Whether equipment and buffs can directly change running speed and attack speed
- Whether being overweight prevents movement
- How base equipment weight is calculated
- Whether current resources keep their absolute value or their ratio when a maximum changes

## Acceptance

- The melee hand is the one with the higher average physical damage. An empty Off hand is never used.
- Test HP, MP, SP, PD, MD and ENC with no equipment or buffs, then with E and B bonuses.
- Test weapon weights such as 100/0/0, 50/50/0 and 0/0/100.
- Rates respect their maximums, and debuffs never produce a negative probability.
- At the same DEX, more weight lowers dodge and running speed, and more capacity reduces the penalty.
- Attributes return to the correct values after an item is removed or a buff expires.
- HP, MP and SP never exceed their maximums. The character cannot keep running with no stamina.
- Attributes can be derived and tested without rendering.
