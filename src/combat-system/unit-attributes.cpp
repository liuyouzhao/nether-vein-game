#include "combat-system/unit-attributes.h"

#include <algorithm>

namespace nv {

AttributeModifiers& AttributeModifiers::operator+=(const AttributeModifiers& o) {
  hp += o.hp;
  mp += o.mp;
  sp += o.sp;
  physicalDamage += o.physicalDamage;
  magicDamage += o.magicDamage;
  magicResistance += o.magicResistance;
  armour += o.armour;
  carryCapacity += o.carryCapacity;
  dodgeRate += o.dodgeRate;
  hitRate += o.hitRate;
  criticalRate += o.criticalRate;
  return *this;
}

DerivedStats deriveStats(const InternalAttributes& a, const Weapon& weapon,
                         const AttributeModifiers& equipment, const AttributeModifiers& buffs,
                         double actualWeight, const PrototypeTuning& t) {
  AttributeModifiers bonus = equipment;
  bonus += buffs;
  const double dexShare = a.dexterity / kDexterityForMaxRates;

  DerivedStats s;
  s.maxHp = a.strength * 10 + bonus.hp;
  s.maxMp = a.intelligence * 10 + bonus.mp;
  s.maxSp = a.strength * 10 + bonus.sp;
  const double physical = weapon.damageWeights.apply(a) + bonus.physicalDamage;
  s.physicalMin = physical + weapon.minDamage;
  s.physicalMax = physical + weapon.maxDamage;
  s.magicDamage = a.intelligence * 10 + bonus.magicDamage;
  s.magicResistance = std::clamp(bonus.magicResistance, 0.0, 1.0);
  s.armour = bonus.armour;
  s.carryCapacity = a.strength * 10 + bonus.carryCapacity;
  s.loadRatio = actualWeight / std::max(1.0, s.carryCapacity);
  s.dodgeRate = std::clamp(
      dexShare * kMaxDodgeRate + bonus.dodgeRate - t.dodgeLoadPenalty * s.loadRatio, 0.0,
      kMaxDodgeRate);
  s.hitRate = std::clamp(dexShare * kMaxHitRate + bonus.hitRate, 0.0, kMaxHitRate);
  s.criticalRate =
      std::clamp(dexShare * kMaxCriticalRate + bonus.criticalRate, 0.0, kMaxCriticalRate);
  s.runSpeed = (t.baseRunSpeed + a.strength * t.runSpeedPerStrength +
                a.dexterity * t.runSpeedPerDexterity) *
               (1 - t.runSpeedLoadPenalty * std::clamp(s.loadRatio, 0.0, 1.0));
  s.attackInterval =
      weapon.baseAttackInterval / (1 + weapon.speedWeights.apply(a) / t.attackSpeedScale);
  return s;
}

void Resources::fill(const DerivedStats& s) {
  hp = s.maxHp;
  mp = s.maxMp;
  sp = s.maxSp;
}

void Resources::clampTo(const DerivedStats& s) {
  hp = std::min(hp, s.maxHp);
  mp = std::min(mp, s.maxMp);
  sp = std::min(sp, s.maxSp);
}

Hand chooseMeleeHand(const DerivedStats& mainHand, const std::optional<DerivedStats>& offHand) {
  if (!offHand) return Hand::Main;
  const auto average = [](const DerivedStats& s) { return (s.physicalMin + s.physicalMax) / 2; };
  return average(*offHand) > average(mainHand) ? Hand::Off : Hand::Main;
}

bool Resources::canRun(const DerivedStats& s, const ResourceRates& rates) {
  if (sp <= 0) tired = true;
  if (sp > s.maxSp * rates.fatigueEndsAt) tired = false;
  return !tired;
}

void Resources::updateStamina(bool ran, const DerivedStats& s, const ResourceRates& rates, double dt) {
  sp = std::clamp(sp + (ran ? -rates.spRunCost : rates.spRecovery) * dt, 0.0, s.maxSp);
}

void Resources::recover(double timeSinceCombat, const DerivedStats& s, const ResourceRates& rates,
                        double dt) {
  mp = std::min(s.maxMp, mp + rates.mpRecovery * dt);
  if (timeSinceCombat > rates.hpRecoveryDelay) hp = std::min(s.maxHp, hp + rates.hpRecovery * dt);
}

}  // namespace nv
