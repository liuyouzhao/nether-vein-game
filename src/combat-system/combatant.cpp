#include "combat-system/combatant.h"

#include <algorithm>
#include <cmath>

namespace nv {
namespace {

constexpr double kTiny = 1e-9;

// The Dodge rate and the Parry rate lie on a straight line through their values at DEX 10 and 180.
double rateAt(double at10, double at180, double dexterity) {
  return std::max(0.0, at10 + (at180 - at10) * (dexterity - 10) / 170);
}

// Heavily Weighted is above 100%, and Overweighted above 150%.
double withLoad(double rate, double load, double shareLost, const CombatConstants& c) {
  if (load > 1.5) return 0;
  const double left = std::max(0.0, rate) * std::max(0.0, 1 - shareLost);
  return load > 1 ? std::min(left, c.heavilyWeightedHighestDodgeAndParryRate) : left;
}

void advanceKnockdown(std::optional<Condition::Knockdown>& knockdown, double dt) {
  if (!knockdown || (knockdown->left -= dt) >= kTiny) return;
  using Phase = Condition::Phase;
  if (knockdown->phase == Phase::Falling) {
    knockdown->phase = Phase::Lying;
    knockdown->left = knockdown->lying;
  } else if (knockdown->phase == Phase::Lying) {
    knockdown->phase = Phase::GettingUp;
    knockdown->left = knockdown->gettingUp;
  } else {
    knockdown.reset();
  }
}

void advanceBleeding(Condition& now, double maxHp, const CombatConstants& c, double dt) {
  if (now.bleeding <= 0) return;
  now.bleedingTime += dt;
  now.sinceBleeding += dt;
  if (now.bleedingTime >= c.bleedingPeriodSeconds - 1e-6) {
    now.bleedingTime = 0;
    now.hp -= std::min(now.hp, now.bleeding);
    if (now.hp < kTiny) now.hp = 0;
  }
  if (now.bleeding <= c.bleedingStopsByItselfHpShare * maxHp &&
      now.sinceBleeding >= c.bleedingStopsByItselfSeconds)
    now.bleeding = now.bleedingTime = 0;
}

}  // namespace

PhysicalWeapon withQuiver(PhysicalWeapon bow, const Quiver& quiver) {
  bow.cutting.least += quiver.cutting.least;
  bow.cutting.most += quiver.cutting.most;
  bow.criticalRate += quiver.criticalRate;
  bow.bleedingRate += quiver.bleedingRate;
  return bow;
}

CombatStats combatStats(const Combatant& who, const CombatRules& rules) {
  const CombatConstants& c = rules.of(who.bodyType);
  const double strength = who.attributes.strength, dexterity = who.attributes.dexterity;
  CombatStats s;
  s.maxHp = std::max(1.0, c.hpWithoutStrength + strength * c.hpPerStrength + who.extraHp);
  s.maxSp = strength * c.spPerStrength;
  // What is broken lies in the inventory and still has its weight.
  for (const ArmourItem& item : who.items) s.weight += item.weight;
  s.weight += who.mainHand.weight + who.otherWeight;
  if (who.shield) s.weight += who.shield->item.weight;
  if (who.offHandWeapon) s.weight += who.offHandWeapon->weight;
  s.loadRatio = s.weight / std::max(1.0, strength * c.carryCapacityPerStrength);

  s.hitRate = std::min(1.0, c.hitRateWithoutDexterity + dexterity * c.hitRatePerDexterity);
  // The Dodge rate loses little with a small load, and then more and more.
  s.dodgeRate = withLoad(
      std::min(c.highestDodgeRate, rateAt(c.dodgeRateAtDexterity10, c.dodgeRateAtDexterity180, dexterity)),
      s.loadRatio,
      std::pow(s.loadRatio / std::max(0.01, c.loadWithoutDodge), c.dodgeLoadCurveExponent), c);
  // The Parry rate loses evenly.
  if (who.offHandWeapon && who.offHandCanParry)
    s.parryRate = withLoad(
        rateAt(c.parryRateAtDexterity10, c.parryRateAtDexterity180, dexterity) *
            std::max(0.0, 1 - who.offHandWeapon->weight * c.shareOfParryRateLostPerWeaponWeight),
        s.loadRatio, c.shareOfParryRateLostAtFullLoad * s.loadRatio, c);
  if (who.shield) {
    s.blockRate = std::min(1.0, who.shield->blockRate + who.shield->blockBonus.of(who.attributes));
    s.blockSpCost = who.shield->blockSpCost * std::max(0.0, 1 - strength * c.blockSpCostSavedPerStrength);
  }
  return s;
}

double criticalRate(const Combatant& who, const PhysicalWeapon& weapon, const CombatRules& rules) {
  const CombatConstants& c = rules.of(who.bodyType);
  return std::min(c.highestCriticalRate,
                  who.attributes.dexterity * c.criticalRatePerDexterity + weapon.criticalRate);
}

void restore(Combatant& who, const CombatRules& rules) {
  const CombatStats stats = combatStats(who, rules);
  who.condition = {};
  who.condition.hp = stats.maxHp;
  who.condition.sp = stats.maxSp;
  for (ArmourItem& item : who.items) item.armour = item.mostArmour;
  if (who.shield) who.shield->item.armour = who.shield->item.mostArmour;
}

bool advanceCondition(Combatant& who, const CombatRules& rules, double seconds) {
  const CombatConstants& c = rules.of(who.bodyType);
  const CombatStats stats = combatStats(who, rules);
  Condition& now = who.condition;
  if (!now.alive()) return false;
  for (double left = seconds; left > kTiny && now.alive();) {
    // Never more than one period of Bleeding or one phase of a Knockdown at a time.
    double dt = left;
    if (now.bleeding > 0) dt = std::min(dt, std::max(1e-6, c.bleedingPeriodSeconds - now.bleedingTime));
    if (now.knockdown) dt = std::min(dt, now.knockdown->left);
    left -= dt;
    now.hp = std::min(stats.maxHp, now.hp + c.hpRecoveredPerSecond * dt);
    now.sp = std::min(stats.maxSp, now.sp + c.spRecoveredPerSecond * dt);
    for (auto& [id, cooldown] : now.cooldowns) cooldown = std::max(0.0, cooldown - dt);
    now.stunned = std::max(0.0, now.stunned - dt);
    now.slowed = std::max(0.0, now.slowed - dt);
    advanceBleeding(now, stats.maxHp, c, dt);
    advanceKnockdown(now.knockdown, dt);
  }
  return !now.alive();
}

}  // namespace nv
