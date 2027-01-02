// When a character attacks: blow, pause, and the change of hands. It does not know who is hit.
// See docs/modules/combat-system/physical-combat.md
#pragma once
#include <optional>

#include "combat-system/combatant.h"

namespace nv {

struct AttackTimes {
  Blow blow = Blow::Light;
  double blowSeconds = 0;
  double hitAt = 0;  // When the weapon lands.
  double pauseSeconds = 0;
  double all() const { return blowSeconds + pauseSeconds; }
};
AttackTimes attackTimes(const Combatant& who, Hand hand, const CombatRules& rules);
double strengthForEasyBlow(const PhysicalWeapon& weapon, const CombatConstants& constants);

class AttackCycle {
 public:
  enum class Phase { Ready, Blow, Pause };
  struct Step {
    std::optional<Hand> began;   // For the Animation.
    std::optional<Hand> landed;  // The caller checks the reach, and then calls resolveAttack().
  };

  // Call it after advanceCondition(). Without enough SP no blow begins, and only a Knockdown or death ends one early.
  Step advance(Combatant& who, bool wantsToAttack, const CombatRules& rules, double dt);

  Phase phase() const { return phase_; }
  double time() const { return time_; }  // In this phase.
  const AttackTimes& times() const { return times_; }
  Hand hand() const { return hand_; }

 private:
  Phase phase_ = Phase::Ready;
  Hand hand_ = Hand::Main, next_ = Hand::Main;
  double time_ = 0;
  bool landed_ = false;
  AttackTimes times_;
};

}  // namespace nv
