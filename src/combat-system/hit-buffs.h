// Passive skills and buffs that change one attack.
// Each attack asks the list of the target before the dodge, and the list of the attacker after
// dodge, parry and block. A new kind of effect needs a value in HitEffect and a case in hit-buffs.cpp,
// and no change of the attack itself.
#pragma once
#include <map>
#include <optional>
#include <string>
#include <vector>

#include "combat-system/random-source.h"

namespace nv {

enum class Defence { None, Dodge, Parry, Block };

enum class HitEffect {
  Avoid,             // The attack ends at once.
  AddDodgeRate,      // strength is added to the Dodge rate of this attack.
  LessDamage,        // strength is the share of the damage that is gone.
  SurviveDeadlyHit,  // Waits until the HP are lost, and leaves 1 HP.
  BreakDefence,      // Breaks a dodge, a parry or a block. strength multiplies the damage.
};

struct HitBuff {
  std::string id;
  HitEffect effect = HitEffect::Avoid;
  double chance = 1;
  double strength = 0;
  double cooldown = 0;  // Seconds until it can work again.
  // Works only while the target has less than this share of its HP.
  std::optional<double> belowHpShare;
};

// Seconds left, by the ID of the buff. They belong to the character that has the buff.
using Cooldowns = std::map<std::string, double>;

// One attack between the steps. The steps after a list use what the list has changed.
struct PendingHit {
  bool canDodge = false;
  double dodgeRate = 0;
  double damageFactor = 1;
  Defence defence = Defence::None;
  bool avoided = false;
  const HitBuff* survives = nullptr;  // Used only when the hit is deadly.
  std::vector<std::string> used;      // IDs, in the order in which they worked.
};

// Runs a list in its order. An avoided hit ends it at once.
void runHitBuffs(const std::vector<HitBuff>& buffs, PendingHit& hit, Cooldowns& cooldowns,
                 double targetHpShare, const RandomSource& random);
void useHitBuff(const HitBuff& buff, PendingHit& hit, Cooldowns& cooldowns);

}  // namespace nv
