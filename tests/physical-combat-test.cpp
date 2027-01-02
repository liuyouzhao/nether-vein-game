#include "combat-system/attack-cycle.h"
#include "combat-system/physical-attack.h"

#include "check.h"
using namespace nv;
using test::read;

namespace {

// The same numbers as randomFrom() in golden/physical-combat.mjs.
RandomSource randomFrom(std::uint32_t a) {
  return [a]() mutable {
    a += 0x6d2b79f5u;
    std::uint32_t t = (a ^ (a >> 15)) * (1 | a);
    t = (t + (t ^ (t >> 7)) * (61 | t)) ^ t;
    return (t ^ (t >> 14)) / 4294967296.0;
  };
}
RandomSource always(double value) {
  return [value] { return value; };
}

// The reference file uses other constants for women, so that a mix of the two sets is found.
CombatRules goldenRules() {
  CombatRules rules;
  rules.female.hpPerStrength = 2;
  rules.female.bleedingPeriodSeconds = 0.8;
  rules.female.stunnedSeconds = 3;
  rules.female.attackAnimationSpeed = 0.6;
  rules.female.knockdownFallSeconds = 0.5;
  rules.female.loadWithoutDodge = 0.6;
  return rules;
}

using In = std::istringstream;
CuttingAndBlunt readPair(In& in) { const double c = read(in); return {c, read(in)}; }
Range readRange(In& in) { const double least = read(in); return {least, read(in)}; }
AttributeWeights readWeights(In& in) {
  AttributeWeights w;
  for (double* v : {&w.strength, &w.dexterity, &w.intelligence}) *v = read(in);
  return w;
}
AttributeBonus readBonus(In& in) { const AttributeWeights w = readWeights(in); return {w, readWeights(in)}; }
BodyType readType(In& in) { return read<int>(in) ? BodyType::Female : BodyType::Male; }
InternalAttributes readAttributes(In& in) {
  InternalAttributes a;
  for (int* v : {&a.strength, &a.dexterity, &a.intelligence}) *v = read<int>(in);
  return a;
}
PhysicalWeapon readWeapon(In& in) {
  PhysicalWeapon w;
  w.cutting = readRange(in);
  w.blunt = readRange(in);
  for (double* v : {&w.armourBreaking, &w.criticalRate, &w.criticalDamage, &w.bleedingRate, &w.knockdownRate})
    *v = read(in);
  w.damageBonus = readBonus(in);
  w.weight = read(in);
  w.pause = read(in);
  w.shorterPause = readBonus(in);
  w.spCost = read(in);
  w.shootsArrows = read<int>(in);
  for (BlowTime* blow : {&w.easyBlow, &w.hardBlow}) {
    blow->seconds = read(in);
    blow->hitAt = read(in);
  }
  w.hardBlow.blow = Blow::Medium;
  return w;
}
// Weight, Armour and the shares.
void readProtection(In& in, ArmourItem& item) {
  item.weight = read(in);
  item.armour = item.mostArmour = read(in);
  item.normal = readPair(in);
  item.critical = readPair(in);
  item.lossRate = readPair(in);
}
ArmourItem readItem(In& in) {
  ArmourItem item;
  item.kind = static_cast<ArmourKind>(read<int>(in) + 1);  // The shield is the first one here.
  for (bool& covers : item.covers) covers = read<int>(in);
  readProtection(in, item);
  return item;
}
Shield readShield(In& in) {
  Shield shield;
  shield.item.kind = ArmourKind::Shield;
  readProtection(in, shield.item);
  shield.blockRate = read(in);
  for (AttributeWeights* w : {&shield.blockBonus.perPoint, &shield.blockBonus.limits}) {
    w->strength = read(in);
    w->dexterity = read(in);
  }
  shield.blockSpCost = read(in);
  return shield;
}

const HitBuff kEvade{"evade", HitEffect::Avoid, 0.3, 0, 0, {}};
const HitBuff kNimble{"nimble", HitEffect::AddDodgeRate, 1, 0.2, 0, {}};
const HitBuff kTough{"tough", HitEffect::LessDamage, 0.7, 0.3, 0, 0.3};
const HitBuff kLastBreath{"lastBreath", HitEffect::SurviveDeadlyHit, 1, 0, 2, {}};
const HitBuff kSuppress{"suppress", HitEffect::BreakDefence, 0.5, 1.5, 1, {}};

void compareAttacks(In& in) {
  const CombatRules rules = goldenRules();
  const RandomSource random = randomFrom(read<std::uint32_t>(in));
  Combatant attacker, target;
  attacker.bodyType = readType(in);
  attacker.attributes = readAttributes(in);
  const bool twoWeapons = read<int>(in), behind = read<int>(in);
  if (read<int>(in)) attacker.passivesAsAttacker = {kSuppress};
  attacker.mainHand = readWeapon(in);
  if (twoWeapons) attacker.offHandWeapon = attacker.mainHand;

  target.bodyType = readType(in);
  target.attributes = readAttributes(in);
  target.extraHp = read(in);
  target.otherWeight = read(in);
  const bool immobilised = read<int>(in);
  for (const HitBuff& buff : {kEvade, kNimble, kTough, kLastBreath})
    if (read<int>(in)) target.passivesAsTarget.push_back(buff);
  for (int items = read<int>(in); items > 0; items--) target.items.push_back(readItem(in));
  const int offHand = read<int>(in);
  if (offHand == 1) target.shield = readShield(in);
  if (offHand == 2) {
    target.offHandWeapon.emplace().weight = read(in);
    target.offHandCanParry = true;
  }
  restore(attacker, rules);
  restore(target, rules);
  target.condition.immobilised = immobilised;

  const CombatStats stats = combatStats(target, rules);
  for (double v : {stats.maxHp, stats.maxSp, stats.loadRatio, stats.dodgeRate, stats.parryRate,
                   stats.blockRate, stats.blockSpCost})
    CHECK_NEAR(v, read(in), 1e-9);
  CHECK_NEAR(combatStats(attacker, rules).hitRate, read(in), 1e-9);
  CHECK_NEAR(criticalRate(attacker, attacker.mainHand, rules), read(in), 1e-9);
  const AttackTimes times = attackTimes(attacker, Hand::Main, rules);
  CHECK_NEAR(times.blowSeconds, read(in), 1e-9);
  CHECK_NEAR(times.pauseSeconds, read(in), 1e-9);

  for (int steps = read<int>(in); steps > 0; steps--) {
    const AttackResult got = resolveAttack(attacker, Hand::Main, target, behind, rules, random);
    CHECK(static_cast<int>(got.outcome) == read<int>(in));
    CHECK((got.part ? static_cast<int>(*got.part) : -1) == read<int>(in));
    CHECK_NEAR(got.hpLost, read(in), 1e-6);
    CHECK_NEAR(got.deduction.armourLost(), read(in), 1e-6);
    CHECK(got.number.ofArmour == (read<int>(in) == 1));
    CHECK_NEAR(got.number.value, read(in), 1e-6);
    CHECK(static_cast<int>(got.buffsUsed.size()) == read<int>(in));
    advanceCondition(target, rules, 0.7);
    for (auto& [id, left] : attacker.condition.cooldowns) left = std::max(0.0, left - 0.7);
    const Condition& now = target.condition;
    for (double v : {now.hp, now.sp, now.bleeding, now.stunned, now.slowed}) CHECK_NEAR(v, read(in), 1e-6);
    CHECK((now.knockdown ? static_cast<int>(now.knockdown->phase) : -1) == read<int>(in));
    CHECK_NEAR(now.knockdown ? now.knockdown->left : 0, read(in), 1e-6);
    double armour = target.shield ? target.shield->item.armour : 0;
    for (const ArmourItem& item : target.items) armour += item.armour;
    CHECK_NEAR(armour, read(in), 1e-6);
  }
}

void compareCycle(In& in) {
  const CombatRules rules = goldenRules();
  Combatant who;
  who.bodyType = readType(in);
  who.attributes = readAttributes(in);
  who.mainHand = readWeapon(in);
  if (read<int>(in)) who.offHandWeapon = readWeapon(in);
  restore(who, rules);
  AttackCycle cycle;
  std::vector<int> landed;
  for (int k = 0; k < 1200; k++) {
    advanceCondition(who, rules, 1.0 / 60);
    if (k == 400) who.condition.knockdown = Condition::Knockdown{Condition::Phase::Falling, 0.5, 1, 0.5};
    const AttackCycle::Step step = cycle.advance(who, k % 300 < 250, rules, 1.0 / 60);
    if (step.landed) landed.insert(landed.end(), {k, *step.landed == Hand::Off});
  }
  CHECK(static_cast<int>(landed.size()) == 2 * read<int>(in));
  for (int v : landed) CHECK(v == read<int>(in));
  CHECK_NEAR(who.condition.sp, read(in), 1e-6);
}

// A fighter that always hits for 100 Cutting damage.
Combatant fighter(const CombatRules& rules) {
  Combatant who;
  who.attributes = {50, 180, 10};
  who.mainHand.cutting = {100, 100};
  who.mainHand.criticalDamage = 3;
  who.bodyPartChances = {0, 1, 0, 0};
  restore(who, rules);
  return who;
}

}  // namespace

int main() {
  test::eachGoldenRow("physical-attacks.txt", compareAttacks);
  test::eachGoldenRow("attack-cycle.txt", compareCycle);

  const CombatRules rules;
  const auto outcome = [&](Combatant& a, Combatant& t, double roll, bool behind = false) {
    return resolveAttack(a, Hand::Main, t, behind, rules, always(roll)).outcome;
  };
  Combatant attacker = fighter(rules), target = fighter(rules);
  CHECK(outcome(attacker, target, 0.3) == AttackOutcome::Dodged);
  // The buff of the attacker breaks the dodge, and only then waits for its cooldown.
  attacker.passivesAsAttacker = {{"suppress", HitEffect::BreakDefence, 1, 2, 5, {}}};
  const AttackResult broken = resolveAttack(attacker, Hand::Main, target, false, rules, always(0.44));
  CHECK(broken.outcome == AttackOutcome::Critical && broken.buffsUsed.size() == 1);
  CHECK_NEAR(broken.hpLost, 600, 1e-9);
  CHECK(broken.killed && !target.condition.alive());
  CHECK(attacker.condition.cooldowns.at("suppress") == 5);
  restore(target, rules);
  CHECK(outcome(attacker, target, 0.44) == AttackOutcome::Dodged);
  attacker.passivesAsAttacker.clear();

  // From behind, every melee hit is a critical strike that ignores all armour, and nothing stops it.
  target.attributes.dexterity = 10;
  ArmourItem plate;
  plate.kind = ArmourKind::Plate;
  plate.covers = {false, true, false, false};
  plate.mostArmour = 1000;
  plate.normal = plate.critical = {0.5, 0.5};
  plate.lossRate = {1, 1};
  target.items = {plate};
  target.offHandWeapon.emplace();
  target.offHandCanParry = true;
  target.extraHp = 1000;
  restore(target, rules);
  const AttackResult back = resolveAttack(attacker, Hand::Main, target, true, rules, always(0.9));
  CHECK(back.outcome == AttackOutcome::Critical && back.ignoredArmour && back.hpLost == 300);
  CHECK(target.items[0].armour == 1000);
  // An arrow is stopped by armour as usual.
  attacker.mainHand.shootsArrows = true;
  const AttackResult arrow = resolveAttack(attacker, Hand::Main, target, true, rules, always(0.9));
  CHECK(arrow.outcome == AttackOutcome::Hit && arrow.hpLost == 50 && target.items[0].armour == 950);

  // A deadly hit leaves 1 HP once.
  attacker = fighter(rules);
  target = fighter(rules);
  target.attributes.dexterity = 10;
  target.passivesAsTarget = {{"lastBreath", HitEffect::SurviveDeadlyHit, 1, 0, 60, {}}};
  target.condition.hp = 50;
  CHECK(!resolveAttack(attacker, Hand::Main, target, false, rules, always(0.9)).killed);
  CHECK(target.condition.hp == 1);
  CHECK(resolveAttack(attacker, Hand::Main, target, false, rules, always(0.9)).killed);
  // The dead are not hit, do not recover and do not attack.
  CHECK(outcome(attacker, target, 0) == AttackOutcome::Miss);
  CHECK(!advanceCondition(target, rules, 10) && target.condition.hp == 0);
  AttackCycle cycle;
  CHECK(!cycle.advance(target, true, rules, 0.1).began);
  return test::finish();
}
