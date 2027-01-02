#include "combat-system/physical-attack.h"

#include <algorithm>
#include <cmath>

#include "combat-system/attack-cycle.h"

namespace nv {
namespace {

BodyPart pickBodyPart(const std::array<double, kBodyParts>& chances, const RandomSource& random) {
  double all = 0;
  for (double chance : chances) all += chance;
  double left = random() * all;
  for (std::size_t i = 0; i < kBodyParts; i++)
    if ((left -= chances[i]) < 0) return static_cast<BodyPart>(i);
  return BodyPart::Legs;
}

double lyingSeconds(double hpShare, const CombatConstants& c) {
  std::size_t step = 0;
  while (step < 5 && hpShare > (step + 1) * 10 / 100.0) step++;
  return c.lyingSeconds[step];
}

double getUpSeconds(double load, const CombatConstants& c) {
  return c.getUpFastestSeconds + (c.getUpSlowestSeconds - c.getUpFastestSeconds) *
                                     std::pow(std::clamp(load, 0.0, 1.0), c.getUpLoadCurveExponent);
}

// Parry or block, if the target can and succeeds.
Defence defend(Combatant& target, const CombatStats& stats, bool arrow, const RandomSource& random,
               bool& tooTired) {
  // Nobody can parry an arrow. Only a shield stops it.
  if (target.offHandWeapon && target.offHandCanParry)
    return !arrow && random() < stats.parryRate ? Defence::Parry : Defence::None;
  if (!target.shield || !target.shield->item.whole() || random() >= stats.blockRate) return Defence::None;
  tooTired = target.condition.sp < stats.blockSpCost;
  if (tooTired) return Defence::None;
  target.condition.sp -= stats.blockSpCost;
  return Defence::Block;
}

// At most one debuff for each hit.
std::optional<AttackResult::Debuff> addDebuff(Combatant& target, const CombatStats& stats,
                                              const PhysicalWeapon& weapon, const AttackResult& hit,
                                              const CombatConstants& c, const RandomSource& random) {
  using Debuff = AttackResult::Debuff;
  Condition& now = target.condition;
  const double hpShare = hit.hpLost / stats.maxHp;
  const double bluntShare = hit.deduction.through.blunt / stats.maxHp;
  const auto chance = [&](double perHpShare) {
    return random() < weapon.knockdownRate * bluntShare * perHpShare;
  };
  const bool head = hit.part == BodyPart::Head, chest = hit.part == BodyPart::Chest;
  if (now.stunned > 0 || hpShare > c.certainKnockdownHpShare ||
      ((head || chest) && chance(c.knockdownChancePerHpShare))) {
    now.stunned = 0;
    now.knockdown = Condition::Knockdown{Condition::Phase::Falling, c.knockdownFallSeconds,
                                         lyingSeconds(hpShare, c), getUpSeconds(stats.loadRatio, c)};
    return Debuff::Knockdown;
  }
  const bool critical = hit.outcome == AttackOutcome::Critical;
  if (head && weapon.knockdownRate > 0 &&
      ((critical && hit.deduction.through.blunt > 0) || chance(c.stunnedChancePerHpShare))) {
    now.stunned = c.stunnedSeconds;
    return Debuff::Stunned;
  }
  if (hit.part == BodyPart::Legs && chance(c.slowedChancePerHpShare)) {
    now.slowed = c.slowedSeconds;
    return Debuff::Slowed;
  }
  return std::nullopt;
}

}  // namespace

AttackResult resolveAttack(Combatant& attacker, Hand hand, Combatant& target, bool fromBehind,
                           const CombatRules& rules, const RandomSource& random) {
  const PhysicalWeapon& weapon = attacker.weaponIn(hand);
  const CombatConstants& c = rules.of(target.bodyType);
  const CombatStats stats = combatStats(target, rules);
  Condition& now = target.condition;
  // A Knockdown turns the target to the attacker, so nobody is behind it until it stands.
  const bool down = now.knockdown.has_value(), behind = fromBehind && !down;
  const bool arrow = weapon.shootsArrows;
  AttackResult result;
  if (!now.alive() || random() >= combatStats(attacker, rules).hitRate) return result;

  PendingHit hit;
  hit.canDodge = !down && !now.immobilised && !arrow;
  hit.dodgeRate = hit.canDodge ? stats.dodgeRate : 0;
  const double hpShare = now.hp / stats.maxHp;
  const auto finish = [&](AttackOutcome outcome) {
    result.outcome = outcome;
    result.buffsUsed = std::move(hit.used);
    return result;
  };

  runHitBuffs(target.passivesAsTarget, hit, now.cooldowns, hpShare, random);
  if (hit.avoided) return finish(AttackOutcome::Avoided);

  if (random() < hit.dodgeRate) hit.defence = Defence::Dodge;
  const BodyPart part = pickBodyPart(target.bodyPartChances, random);
  if (hit.defence == Defence::None && !down && !behind)
    hit.defence = defend(target, stats, arrow, random, result.tooTiredToBlock);

  // Works also after a defence, and can break it.
  runHitBuffs(attacker.passivesAsAttacker, hit, attacker.condition.cooldowns, hpShare, random);
  if (hit.defence == Defence::Dodge) return finish(AttackOutcome::Dodged);
  if (hit.defence == Defence::Parry) return finish(AttackOutcome::Parried);

  // What is blocked can never be a critical strike. Every melee hit from behind is one.
  const bool blocked = hit.defence == Defence::Block;
  const bool critical =
      !blocked && ((behind && !arrow) || random() < criticalRate(attacker, weapon, rules));
  result.outcome = blocked ? AttackOutcome::Blocked : critical ? AttackOutcome::Critical : AttackOutcome::Hit;
  result.part = part;

  const double factor = hit.damageFactor * (1 + weapon.damageBonus.of(attacker.attributes)) *
                        (critical ? weapon.criticalDamage : 1);
  result.damage.amount.cutting = weapon.cutting.at(random()) * factor;
  result.damage.amount.blunt = weapon.blunt.at(random()) * factor;
  result.damage.armourBreaking = weapon.armourBreaking;

  result.ignoredArmour = critical && (down || (behind && !arrow));
  std::vector<ArmourItem*> stack;
  if (!result.ignoredArmour) stack = deductionStack(target.items, part);
  // A block only puts the shield into the stack.
  if (blocked) stack.insert(stack.begin(), &target.shield->item);
  result.deduction = deduct(stack, result.damage, critical, [&](const ArmourItem& item) {
    return isOutsideMainBodyPart(item.kind, part) ? c.armourLossOutsideMainBodyPart : 1;
  });
  result.hpLost = result.deduction.hp();

  now.hp = std::max(0.0, now.hp - result.hpLost);
  if (now.hp < 1e-9) now.hp = 0;
  if (!now.alive() && hit.survives) {
    now.hp = 1;
    useHitBuff(*hit.survives, hit, now.cooldowns);
  }
  result.killed = !now.alive();
  now.sp = std::max(0.0, now.sp - result.damage.amount.blunt * c.staminaLossPerBluntDamage);
  result.bleeding = result.hpLost * weapon.bleedingRate;
  if (result.bleeding > 0) {
    now.bleeding += result.bleeding;
    now.sinceBleeding = 0;
  }
  if (result.hpLost > 0 && now.alive() && !down)
    result.debuff = addDebuff(target, stats, weapon, result, c, random);

  // HP when attacks like this one make the target lose HP for good, or else Armour.
  const double armourLost = result.deduction.armourLost();
  const bool forGood = result.hpLost / attackTimes(attacker, hand, rules).all() > c.hpRecoveredPerSecond;
  result.number.ofArmour = !forGood && armourLost > 0;
  result.number.value = result.number.ofArmour ? armourLost : result.hpLost;
  result.buffsUsed = std::move(hit.used);
  return result;
}

}  // namespace nv
