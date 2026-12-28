// NPC Combat AI. See docs/modules/combat-system/npc-combat-ai.md
#pragma once
#include <functional>
#include <optional>
#include <vector>

#include "world-system/movement-collision.h"

namespace nv {

// Nearest candidate of the wanted faction in range and in line of sight.
std::optional<int> nearestVisibleTarget(Vec2 observer, double range, Faction wanted,
                                        const std::vector<Body>& candidates,
                                        const std::function<bool(Vec2)>& canSee);

// Busy: the unit is still attacking or casting, so it stands still.
enum class NpcAction { Idle, Recover, Busy, Melee, Shoot, Chase, FollowSlot };

struct NpcSituation {
  bool isFollower = false;
  bool offScreen = false;
  bool busy = false;
  double distanceToLeader = 0;
  double recoverDistance = 180;
  std::optional<double> targetDistance;  // None when there is no visible target.
  double meleeReach = 0;
  double shootRange = 0;  // 0 without a ranged Basic attack.
};
NpcAction decideNpcAction(const NpcSituation& s);

// Prototype Boss attack: a warning, then a blast around the Boss.
class BlastAttack {
 public:
  enum class Phase { None, Started, Warning, Blast };
  BlastAttack() = default;
  BlastAttack(double firstDelay, double interval, double warning)
      : untilNext_(firstDelay), interval_(interval), warning_(warning) {}
  Phase tick(double dt, bool hasTarget, bool targetInTriggerRange);
  // 0 when no warning is shown, otherwise how far it has progressed, 0-1.
  double progress() const { return warningLeft_ > 0 ? 1 - warningLeft_ / warning_ : 0; }
  bool warningActive() const { return warningLeft_ > 0; }

 private:
  double untilNext_ = 0, interval_ = 0, warning_ = 1, warningLeft_ = 0;
};

}  // namespace nv
