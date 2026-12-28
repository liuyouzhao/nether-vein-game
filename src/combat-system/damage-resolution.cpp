#include "combat-system/damage-resolution.h"

#include <algorithm>
#include <cmath>

namespace nv {
namespace {

// Zero minimum and rounding follow the prototype. They are not final rules.
void applyDamage(HitResult& r, double finalRaw, double& hp) {
  r.hpBefore = hp;
  if (hp > 0) {
    r.finalDamage = std::max(0, static_cast<int>(std::floor(finalRaw + 0.5)));
    hp = std::max(0.0, hp - r.finalDamage);
    r.killed = hp <= 0;
  }
  r.hpAfter = hp;
}

}  // namespace

HitResult resolvePhysical(const DerivedStats& attacker, const Weapon& weapon,
                          const DerivedStats& target, double& hp, const RandomSource& random,
                          double damageScale) {
  HitResult r;
  r.hpBefore = r.hpAfter = hp;
  if (random() >= attacker.hitRate) {
    r.outcome = HitOutcome::Miss;
    return r;
  }
  if (random() < target.dodgeRate) {
    r.outcome = HitOutcome::Dodge;
    return r;
  }
  const bool critical = random() < attacker.criticalRate;
  const double damage = damageScale * (attacker.physicalMin +
                                       random() * (attacker.physicalMax - attacker.physicalMin));
  const double penetration =
      std::clamp(weapon.penetration * (critical ? 2 : 1), 0.0, 1.0);
  const bool ignoresArmour = critical && weapon.ignoresArmourOnCritical;
  r.outcome = critical ? HitOutcome::Critical : HitOutcome::Hit;
  r.rawDamage = damage * (critical ? kCriticalMultiplier : 1);
  r.effectiveArmour = ignoresArmour ? 0 : target.armour * (1 - penetration);
  applyDamage(r, r.rawDamage - r.effectiveArmour, hp);
  return r;
}

HitResult resolveMagic(double magicDamage, const DerivedStats& target, double& hp) {
  HitResult r;
  r.kind = DamageKind::Magic;
  r.rawDamage = magicDamage;
  applyDamage(r, magicDamage * (1 - target.magicResistance), hp);
  return r;
}

}  // namespace nv
