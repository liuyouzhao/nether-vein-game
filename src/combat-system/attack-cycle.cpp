#include "combat-system/attack-cycle.h"

#include <algorithm>
#include <cmath>

namespace nv {

double strengthForEasyBlow(const PhysicalWeapon& weapon, const CombatConstants& c) {
  return weapon.weight / c.weaponWeightHandledPerStrength;
}

AttackTimes attackTimes(const Combatant& who, Hand hand, const CombatRules& rules) {
  const CombatConstants& c = rules.of(who.bodyType);
  const PhysicalWeapon& weapon = who.weaponIn(hand);
  const BlowTime& blow =
      who.attributes.strength >= strengthForEasyBlow(weapon, c) ? weapon.easyBlow : weapon.hardBlow;
  // A bow has its own time.
  const double speed = weapon.shootsArrows ? 1 : c.attackAnimationSpeed;
  const double step = c.attackPauseStepSeconds;
  const double pause =
      std::floor(weapon.pause * (1 - weapon.shorterPause.of(who.attributes)) / step + 0.5) * step;
  AttackTimes times{blow.blow, blow.seconds / speed, blow.hitAt / speed,
                    std::min(c.longestAttackPauseSeconds, std::max(c.shortestAttackPauseSeconds, pause))};
  // With a weapon in each hand, the hands take turns.
  if (who.offHandWeapon) times.pauseSeconds /= c.twoWeaponsPauseDivisor;
  return times;
}

AttackCycle::Step AttackCycle::advance(Combatant& who, bool wantsToAttack, const CombatRules& rules,
                                       double dt) {
  Step step;
  if (!who.condition.alive() || who.condition.knockdown) {
    phase_ = Phase::Ready;
    time_ = 0;
    landed_ = false;
    return step;
  }
  time_ += dt;
  if (phase_ == Phase::Blow) {
    if (!landed_ && time_ >= times_.hitAt) {
      landed_ = true;
      step.landed = hand_;
    }
    if (time_ >= times_.blowSeconds) {
      phase_ = Phase::Pause;
      time_ -= times_.blowSeconds;
    }
  }
  if (phase_ == Phase::Pause && time_ >= times_.pauseSeconds) {
    phase_ = Phase::Ready;
    time_ -= times_.pauseSeconds;
  }
  if (!who.offHandWeapon) next_ = Hand::Main;
  const double spCost = who.weaponIn(next_).spCost;
  if (phase_ == Phase::Ready && wantsToAttack && who.condition.sp >= spCost) {
    who.condition.sp -= spCost;
    hand_ = next_;
    next_ = who.offHandWeapon && hand_ == Hand::Main ? Hand::Off : Hand::Main;
    times_ = attackTimes(who, hand_, rules);
    phase_ = Phase::Blow;
    time_ = std::min(dt, time_);
    landed_ = false;
    step.began = hand_;
  }
  return step;
}

}  // namespace nv
