#include "combat-system/damage-resolution.h"

#include "check.h"
using namespace nv;

namespace {
RandomSource sequence(std::vector<double> values) {
  return [values, i = std::size_t{0}]() mutable { return values.at(i++); };
}
}  // namespace

int main() {
  DerivedStats attacker, target;
  attacker.physicalMin = attacker.physicalMax = 100;
  attacker.hitRate = 1;
  attacker.criticalRate = 0.45;
  target.armour = 40;
  Weapon w;
  w.penetration = 0.2;
  const auto strike = [&](std::vector<double> rolls, double hp = 1000) {
    return resolvePhysical(attacker, w, target, hp, sequence(std::move(rolls)));
  };
  // The three examples in the design document.
  CHECK(strike({0, 0, 0.9, 0}).finalDamage == 68);
  CHECK(strike({0, 0, 0.1, 0}).finalDamage == 176);
  w.ignoresArmourOnCritical = true;
  CHECK(strike({0, 0, 0.1, 0}).finalDamage == 200);
  CHECK(strike({0, 0, 0.9, 0}).finalDamage == 68);
  w.ignoresArmourOnCritical = false;
  w.penetration = 0.8;  // Doubled penetration is limited to 100%.
  CHECK(strike({0, 0, 0.1, 0}).finalDamage == 200);

  target.dodgeRate = 0.5;
  CHECK(strike({0, 0.49}).outcome == HitOutcome::Dodge);
  CHECK(strike({0, 0.5, 0.9, 0}).outcome == HitOutcome::Hit);
  attacker.hitRate = 0;
  CHECK(strike({0}).outcome == HitOutcome::Miss);
  attacker.hitRate = 1;
  target.armour = 5000;
  w.penetration = 0;
  CHECK(strike({0, 0.9, 0.9, 0}).finalDamage == 0);

  double hp = 100;
  target.magicResistance = 0.25;
  const HitResult m = resolveMagic(100, target, hp);  // Dodge does not matter.
  CHECK(m.finalDamage == 75 && hp == 25 && !m.killed);
  CHECK(resolveMagic(100, target, hp).killed && hp == 0);
  CHECK(!resolveMagic(100, target, hp).killed && hp == 0);  // Dies only once.
  target.magicResistance = 1;
  hp = 10;
  CHECK(resolveMagic(100, target, hp).finalDamage == 0);
  return test::finish();
}
