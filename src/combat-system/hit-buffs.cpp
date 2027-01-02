#include "combat-system/hit-buffs.h"

#include <algorithm>

namespace nv {
namespace {

// False when the buff had nothing to do yet.
bool apply(const HitBuff& buff, PendingHit& hit) {
  switch (buff.effect) {
    case HitEffect::Avoid:
      hit.avoided = true;
      return true;
    case HitEffect::AddDodgeRate:
      if (!hit.canDodge) return false;
      hit.dodgeRate = std::min(1.0, hit.dodgeRate + buff.strength);
      return true;
    case HitEffect::LessDamage:
      hit.damageFactor *= 1 - buff.strength;
      return true;
    case HitEffect::SurviveDeadlyHit:
      hit.survives = &buff;
      return false;
    case HitEffect::BreakDefence:
      if (hit.defence == Defence::None) return false;
      hit.defence = Defence::None;
      hit.damageFactor *= buff.strength;
      return true;
  }
  return false;
}

}  // namespace

void runHitBuffs(const std::vector<HitBuff>& buffs, PendingHit& hit, Cooldowns& cooldowns,
                 double targetHpShare, const RandomSource& random) {
  for (const HitBuff& buff : buffs) {
    if (hit.avoided) return;
    const auto cooling = cooldowns.find(buff.id);
    if (cooling != cooldowns.end() && cooling->second > 0) continue;
    if (random() >= buff.chance) continue;
    if (buff.belowHpShare && targetHpShare >= *buff.belowHpShare) continue;
    if (apply(buff, hit)) useHitBuff(buff, hit, cooldowns);
  }
}

void useHitBuff(const HitBuff& buff, PendingHit& hit, Cooldowns& cooldowns) {
  hit.used.push_back(buff.id);
  if (buff.cooldown > 0) cooldowns[buff.id] = buff.cooldown;
}

}  // namespace nv
