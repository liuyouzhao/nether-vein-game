#include "dusk-vault/unit.h"

namespace nv::vault {

OwnedSkill* Unit::findSkill(SkillId id) {
  for (OwnedSkill& s : skills)
    if (s.id == id) return &s;
  return nullptr;
}

void Unit::derive() {
  const AttributeModifiers active = buffs.total();
  stats = deriveStats(attributes, mainHand, equipment, active, carriedWeight);
  offHandStats.reset();
  if (offHand) offHandStats = deriveStats(attributes, *offHand, equipment, active, carriedWeight);
  meleeHand = chooseMeleeHand(stats, offHandStats);
  resources.clampTo(stats);
}

void Unit::tickTimers(double dt) {
  for (double* t : {&attackCooldown, &hitFlash, &slowed, &swingTime, &spinTime}) *t = std::max(0.0, *t - dt);
  for (OwnedSkill& s : skills) s.cooldownLeft = std::max(0.0, s.cooldownLeft - dt);
  lock.tick(dt);
  if (buffs.tick(dt)) derive();
}

void Unit::standStill(double seconds, std::optional<double> angle) {
  lock.hold(seconds);
  walkPhase = 0;
  if (angle) facing = facingOf(*angle);
}

}  // namespace nv::vault
