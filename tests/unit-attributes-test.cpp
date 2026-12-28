#include "combat-system/unit-attributes.h"

#include "check.h"
using namespace nv;
using test::read;

int main() {
  test::eachGoldenRow("attributes.txt", [](std::istringstream& in) {
    const InternalAttributes a{read<int>(in), read<int>(in), read<int>(in)};
    const double weight = read(in);
    Weapon w;
    w.damageWeights = {read(in), read(in), read(in)};
    w.minDamage = read(in);
    w.maxDamage = read(in);
    w.baseAttackInterval = read(in);
    w.speedWeights = {read(in), read(in), read(in)};
    const auto modifiers = [&] {
      AttributeModifiers m;
      for (double* v : {&m.hp, &m.mp, &m.sp, &m.physicalDamage, &m.magicDamage, &m.magicResistance,
                        &m.armour, &m.carryCapacity, &m.dodgeRate, &m.hitRate, &m.criticalRate})
        *v = read(in);
      return m;
    };
    const AttributeModifiers e = modifiers(), b = modifiers();
    const DerivedStats s = deriveStats(a, w, e, b, weight);
    for (double v : {s.maxHp, s.maxMp, s.maxSp, s.magicDamage, s.armour, s.magicResistance,
                     s.carryCapacity, s.physicalMin, s.physicalMax, s.dodgeRate, s.hitRate,
                     s.criticalRate, s.runSpeed, s.attackInterval})
      CHECK_NEAR(v, read(in), 1e-9);
    CHECK(s.dodgeRate >= 0 && s.dodgeRate <= 0.67);
    CHECK(s.criticalRate >= 0 && s.criticalRate <= 0.45);
  });

  const DerivedStats top = deriveStats({1, 180, 1}, {}, {}, {}, 0);
  CHECK_NEAR(top.dodgeRate, 0.67, 1e-12);
  CHECK_NEAR(top.hitRate, 1, 1e-12);
  CHECK_NEAR(top.criticalRate, 0.45, 1e-12);
  const DerivedStats loaded = deriveStats({10, 90, 1}, {}, {}, {}, 80);
  const DerivedStats empty = deriveStats({10, 90, 1}, {}, {}, {}, 0);
  CHECK(loaded.dodgeRate < empty.dodgeRate && loaded.runSpeed < empty.runSpeed);
  Resources r{50, 500, 500};
  r.clampTo(empty);
  CHECK(r.hp == 50 && r.mp == 10 && r.sp == 100);

  // The melee hand of the HTML demo, for random units with two weapons.
  test::eachGoldenRow("melee-hand.txt", [](std::istringstream& in) {
    const InternalAttributes a{read<int>(in), read<int>(in), read<int>(in)};
    Weapon hands[2];
    for (Weapon& w : hands) {
      w.damageWeights = {read(in), read(in), read(in)};
      w.minDamage = read(in);
      w.maxDamage = read(in);
    }
    const Hand hand = chooseMeleeHand(deriveStats(a, hands[0], {}, {}, 0), deriveStats(a, hands[1], {}, {}, 0));
    CHECK((hand == Hand::Off) == (read<int>(in) == -1));
  });
  CHECK(chooseMeleeHand(empty, std::nullopt) == Hand::Main);

  // Running until SP is empty makes a unit tired until enough SP has recovered.
  const ResourceRates rates{50, 10, 0.2, 5, 4, 3};
  Resources run;
  run.fill(empty);
  for (int i = 0; i < 2; i++) run.updateStamina(true, empty, rates, 1);
  CHECK(run.sp == 0 && !run.canRun(empty, rates));
  for (int i = 0; i < 2; i++) run.updateStamina(false, empty, rates, 1);
  CHECK(!run.canRun(empty, rates));
  run.updateStamina(false, empty, rates, 1);
  CHECK(run.canRun(empty, rates));

  Resources hurt{50, 0, 0};
  hurt.recover(2, empty, rates, 1);
  CHECK(hurt.hp == 50 && hurt.mp == 5);
  hurt.recover(4, empty, rates, 100);
  CHECK(hurt.hp == empty.maxHp && hurt.mp == empty.maxMp);
  return test::finish();
}
