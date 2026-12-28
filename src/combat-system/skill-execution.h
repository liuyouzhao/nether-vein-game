// Skill Execution. See docs/modules/combat-system/skill-execution.md
#pragma once
#include <functional>
#include <optional>
#include <vector>

#include "world-system/projectile-area-mask.h"

namespace nv {

struct SkillConfig {
  double mpCost = 0;
  double cooldown = 0;
  double magicDamageShare = 0;   // Multiplies the caster's magic damage per hit.
  double weaponDamageShare = 0;  // Multiplies the caster's weapon damage per hit.
};

enum class CastCheck { Ready, OnCooldown, NotEnoughMp };
CastCheck checkCast(const SkillConfig& skill, double cooldownLeft, double mp);

// A unit stands still while it attacks or casts. The longest request wins.
class ActionLock {
 public:
  void hold(double seconds) { left_ = std::max(left_, seconds); }
  void tick(double dt) { left_ = std::max(0.0, left_ - dt); }
  bool active() const { return left_ > 0; }

 private:
  double left_ = 0;
};

// An instant spell along a line. It stops at the first wall or enemy.
struct LineStrike {
  Vec2 end;
  std::optional<int> targetId;
};
LineStrike strikeLine(const ObstacleSource& walls, Vec2 origin, double angle, double range,
                      double radius, const std::vector<Body>& units);

// Every unit of a faction around the caster that is in line of sight.
std::vector<int> targetsAround(Vec2 origin, double radius, Faction wanted,
                               const std::vector<Body>& units,
                               const std::function<bool(Vec2)>& canSee);

struct Projectile {
  Vec2 position;
  Vec2 direction;  // Unit vector.
  double speed = 0;
  double radius = 0;
  double lifetime = 0;
  double remainingDistance = 0;
};

struct ProjectileStep {
  std::optional<ProjectileHit> hit;
  bool finished = false;
};
ProjectileStep advanceProjectile(Projectile& projectile, double dt, const ObstacleSource& walls,
                                 const std::vector<Body>& units);

// An area spell deals damage on its own fixed beat, not per particle or frame.
struct AreaSpell {
  AreaMask area;
  double lifetime = 0;
  double beat = 0;
  double untilBeat = 0;
};
// Number of damage beats that fall inside this step.
int advanceAreaSpell(AreaSpell& spell, double dt);

}  // namespace nv
