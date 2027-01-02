// One physical attack: Hit rate, buffs of the target, dodge, parry or block, buffs of the attacker,
// critical strike, Deduction stack, HP and debuffs.
// See docs/modules/combat-system/physical-combat.md
#pragma once
#include <optional>
#include <string>
#include <vector>

#include "combat-system/combatant.h"
#include "combat-system/deduction-stack.h"
#include "combat-system/random-source.h"

namespace nv {

enum class AttackOutcome { Miss, Avoided, Dodged, Parried, Blocked, Hit, Critical };

// Everything that the presentation layer needs to show an attack.
struct AttackResult {
  enum class Debuff { Knockdown, Stunned, Slowed };
  // The one number that is shown.
  struct Number {
    bool ofArmour = false;
    double value = 0;
  };

  AttackOutcome outcome = AttackOutcome::Miss;
  // The rest is only there when the weapon has touched the target or its shield.
  std::optional<BodyPart> part;
  PhysicalDamage damage;  // Before the Deduction stack.
  Deduction deduction;
  double hpLost = 0;  // Also what is more than the HP that were left.
  double bleeding = 0;
  std::optional<Debuff> debuff;
  bool ignoredArmour = false;
  bool tooTiredToBlock = false;
  bool killed = false;  // True only for the hit that takes HP to 0.
  Number number;
  std::vector<std::string> buffsUsed;
};

// The caller has already checked Faction and reach. fromBehind is about the places of the two: somebody
// on the ground has no back.
AttackResult resolveAttack(Combatant& attacker, Hand hand, Combatant& target, bool fromBehind,
                           const CombatRules& rules, const RandomSource& random);

}  // namespace nv
