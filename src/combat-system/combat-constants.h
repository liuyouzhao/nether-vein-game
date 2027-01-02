// The constants of physical combat. Their meaning is in combat/combat.md of nether-vein-design.
#pragma once
#include <array>

#include "combat-system/body-type.h"

namespace nv {

struct CombatConstants {
  double hpWithoutStrength = 360, hpPerStrength = 3;
  double spPerStrength = 10, carryCapacityPerStrength = 10;
  double spRecoveredPerSecond = 4, hpRecoveredPerSecond = 2;

  double hitRateWithoutDexterity = 0.5, hitRatePerDexterity = 0.5 / 180;
  double criticalRatePerDexterity = 0.0025, highestCriticalRate = 0.45;

  double dodgeRateAtDexterity10 = 0.04, dodgeRateAtDexterity180 = 0.47, highestDodgeRate = 0.47;
  double loadWithoutDodge = 0.5, dodgeLoadCurveExponent = 2;
  double parryRateAtDexterity10 = 0.02, parryRateAtDexterity180 = 0.47;
  double shareOfParryRateLostPerWeaponWeight = 0.01, shareOfParryRateLostAtFullLoad = 0.9;
  double heavilyWeightedHighestDodgeAndParryRate = 0.025;
  double blockSpCostSavedPerStrength = 0.005;

  double attackAnimationSpeed = 0.5, weaponWeightHandledPerStrength = 0.5;
  double longestAttackPauseSeconds = 2.5, shortestAttackPauseSeconds = 0.25;
  double attackPauseStepSeconds = 0.25, twoWeaponsPauseDivisor = 4;

  double armourLossOutsideMainBodyPart = 0.5;
  double staminaLossPerBluntDamage = 0.3;
  double bleedingPeriodSeconds = 1;
  double bleedingStopsByItselfHpShare = 0.01, bleedingStopsByItselfSeconds = 3;

  double knockdownChancePerHpShare = 3, stunnedChancePerHpShare = 3, slowedChancePerHpShare = 4;
  double certainKnockdownHpShare = 0.5;
  double stunnedSeconds = 4, slowedSeconds = 5;
  double knockdownFallSeconds = 0.6;
  // Time on the ground after a hit that cost up to 10% of the maximum HP, and above 10, 20, 30, 40 and 50%.
  std::array<double, 6> lyingSeconds{0.5, 1.5, 2.5, 4, 5.5, 7};
  double getUpFastestSeconds = 0.5, getUpSlowestSeconds = 1.5, getUpLoadCurveExponent = 1.5;
};

// Men and women have a set of their own, and the two are never mixed: what a character does uses
// the set of its Body type, and what happens to it too.
struct CombatRules {
  CombatConstants male, female;
  const CombatConstants& of(BodyType type) const { return type == BodyType::Male ? male : female; }
};

}  // namespace nv
