# Buff / Debuff

Module: Combat System

Sources: [unit-data-model](../../unit-data-model.md) §3–7, [magic-particle-system](../../magic-particle-system.md) §7, `attributes.md` in `nether-vein-design/character/attributes_and_profiling/attributes/`

## Defined

- Buffs are temporary effects, both positive and negative. Debuffs can be expressed as negative numbers.
- Each attribute has its own buff bonus B, added in the formulas of [Unit Attributes](unit-attributes.md).
- A buff's change is undone when it ends.
- If a change would push an Internal Attribute below 1, the value stops at 1. Undoing the change restores the previous value. For example, STR 3 with a −5 buff becomes 1, then returns to 3.
- Adding or expiring a buff recalculates derived attributes. It should not refill resources by default.

The suggested structure stores several buffs separately, so that their lifetimes and stacking do not interfere:

```text
activeBuffs[]: { id, modifiers, remainingTime }
```

## Demo behaviour

- The potion replaces the whole temporary bonus object, which is cleared when it expires.
- Blizzard applies a slow.

## Not defined

- Stacking rules
- Buff and debuff list
- Dispelling and immunity

## Acceptance

- Attributes return to the correct values after a buff expires.
- Negative debuffs never produce a negative probability.
