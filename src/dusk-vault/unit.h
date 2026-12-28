// One unit of the demo. The hero, the followers and the enemies share this
// type. Only what controls a unit is different: the player or the NPC AI.
#pragma once
#include <vector>

#include "combat-system/buff-debuff.h"
#include "combat-system/npc-combat-ai.h"
#include "dusk-vault/demo-values.h"
#include "world-system/movement-collision.h"

namespace nv::vault {

// Selects the trial values and the look of a unit. It is not a role or a class.
enum class UnitKind { Knight, Mage, Warrior, Skeleton, Brute, King };

struct OwnedSkill {
  SkillId id{};
  double cooldownLeft = 0;
};

struct Unit {
  int id = 0;
  UnitKind kind = UnitKind::Skeleton;
  Faction faction = Faction::Enemy;
  Profile profile;
  SteeringAgent agent;

  // What the unit is and wears.
  InternalAttributes attributes;
  Weapon mainHand;
  std::optional<Weapon> offHand;
  bool shield = false;
  AttributeModifiers equipment;
  double carriedWeight = 0;
  double pace = 0;  // Speed of enemies. Party members use the derived running speed.
  std::vector<OwnedSkill> skills;

  // Calculated by derive().
  DerivedStats stats;  // With the Main hand weapon.
  std::optional<DerivedStats> offHandStats;
  Hand meleeHand = Hand::Main;

  // Current state.
  Resources resources;
  BuffSet buffs;
  ActionLock lock;
  double attackCooldown = 0, hitFlash = 0, slowed = 0;
  double swingTime = 0, spinTime = 0;
  Hand swingHand = Hand::Main;
  int facing = 0;
  double walkPhase = 0;
  bool running = false;  // Party members only, like the stride.
  double stride = 0;     // Position in the walk or run Animation, from 0 to 1.
  double lastCombat = -10;
  BlastAttack blast;

  Unit(const ObstacleSource& walls, Vec2 at) : agent(walls, at, at) {}
  Vec2 position() const { return agent.position; }
  double radius() const { return agent.radius; }
  bool alive() const { return resources.hp > 0; }
  bool ally() const { return faction == Faction::Ally; }
  double speedShare() const { return slowed > 0 ? kSlowShare : 1; }

  const Weapon& meleeWeapon() const { return meleeHand == Hand::Off ? *offHand : mainHand; }
  const DerivedStats& meleeStats() const { return meleeHand == Hand::Off ? *offHandStats : stats; }
  double shootRange() const { return mainHand.ranged ? mainHand.ranged->range : 0; }
  OwnedSkill* findSkill(SkillId id);

  void derive();
  void tickTimers(double dt);
  // Stops the unit for an attack or a cast.
  void standStill(double seconds, std::optional<double> angle);
};

// Gives a new unit its trial values. sameKind counts the party members of the
// same kind, so that each one gets its own name and staff.
void equip(Unit& unit, UnitKind kind, int sameKind);

}  // namespace nv::vault
