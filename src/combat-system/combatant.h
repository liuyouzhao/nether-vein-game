// A character in physical combat: what it is and wears, and what changes in a fight.
// See docs/modules/combat-system/physical-combat.md
#pragma once
#include <array>
#include <optional>
#include <vector>

#include "combat-system/combat-constants.h"
#include "combat-system/hit-buffs.h"
#include "combat-system/physical-equipment.h"

namespace nv {

// What changes in a fight, beside the Armour of the items.
struct Condition {
  enum class Phase { Falling, Lying, GettingUp };
  struct Knockdown {
    Phase phase = Phase::Falling;
    double left = 0;  // Seconds of this phase.
    double lying = 0, gettingUp = 0;
  };

  double hp = 0, sp = 0;
  double bleeding = 0;       // HP lost in each period.
  double bleedingTime = 0;   // Time in the current period.
  double sinceBleeding = 0;  // Since the last hit that caused Bleeding.
  double stunned = 0, slowed = 0;  // Seconds left.
  bool immobilised = false;  // Cannot move or dodge.
  std::optional<Knockdown> knockdown;
  Cooldowns cooldowns;

  bool alive() const { return hp > 0; }
};

struct Combatant {
  BodyType bodyType = BodyType::Male;
  InternalAttributes attributes;
  double extraHp = 0;
  double otherWeight = 0;  // Everything that is carried and is not listed here.
  std::vector<ArmourItem> items;
  PhysicalWeapon mainHand;
  // The Off hand holds a shield, a weapon or nothing.
  std::optional<Shield> shield;
  std::optional<PhysicalWeapon> offHandWeapon;
  bool offHandCanParry = false;  // A dagger cannot.
  std::array<double, kBodyParts> bodyPartChances{10, 50, 20, 20};
  std::vector<HitBuff> passivesAsTarget, passivesAsAttacker;
  Condition condition;

  const PhysicalWeapon& weaponIn(Hand hand) const {
    return hand == Hand::Off && offHandWeapon ? *offHandWeapon : mainHand;
  }
};

// Follows from the attributes, the weight and the equipment.
struct CombatStats {
  double maxHp = 0, maxSp = 0;
  double weight = 0, loadRatio = 0;
  double hitRate = 0;
  double dodgeRate = 0, parryRate = 0, blockRate = 0;
  double blockSpCost = 0;
};
CombatStats combatStats(const Combatant& who, const CombatRules& rules);
double criticalRate(const Combatant& who, const PhysicalWeapon& weapon, const CombatRules& rules);

// Full HP and SP, and nothing else left.
void restore(Combatant& who, const CombatRules& rules);
// Lets time pass: recovery, Bleeding, debuffs, Knockdown and cooldowns. True when Bleeding has killed it.
bool advanceCondition(Combatant& who, const CombatRules& rules, double seconds);

}  // namespace nv
