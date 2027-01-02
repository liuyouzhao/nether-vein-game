// Damage Resolution. See docs/modules/combat-system/damage-resolution.md
#pragma once
#include "combat-system/random-source.h"
#include "combat-system/unit-attributes.h"

namespace nv {

enum class DamageKind { Physical, Magic };
enum class HitOutcome { Miss, Dodge, Hit, Critical };

struct HitResult {
  int attackerId = -1;
  int targetId = -1;
  DamageKind kind = DamageKind::Physical;
  HitOutcome outcome = HitOutcome::Hit;
  double rawDamage = 0;  // Output damage before armour or resistance.
  double effectiveArmour = 0;
  int finalDamage = 0;
  double hpBefore = 0;
  double hpAfter = 0;
  bool killed = false;  // True only for the hit that takes HP to 0.
};

inline constexpr double kCriticalMultiplier = 2;

// The caller has already checked faction, range, line of sight and cooldown.
// A skill can scale the sampled weapon damage.
HitResult resolvePhysical(const DerivedStats& attacker, const Weapon& weapon,
                          const DerivedStats& target, double& targetHp, const RandomSource& random,
                          double damageScale = 1);
// Magic that reached its target makes no hit or dodge roll.
HitResult resolveMagic(double magicDamage, const DerivedStats& target, double& targetHp);

}  // namespace nv
