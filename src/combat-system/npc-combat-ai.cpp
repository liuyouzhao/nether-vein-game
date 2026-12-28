#include "combat-system/npc-combat-ai.h"

namespace nv {

std::optional<int> nearestVisibleTarget(Vec2 observer, double range, Faction wanted,
                                        const std::vector<Body>& candidates,
                                        const std::function<bool(Vec2)>& canSee) {
  std::optional<int> best;
  double bestDistance = range;
  for (const Body& b : candidates) {
    if (b.faction != wanted) continue;
    const double d = distance(observer, b.position);
    if (d > bestDistance || !canSee(b.position)) continue;
    best = b.id;
    bestDistance = d;
  }
  return best;
}

NpcAction decideNpcAction(const NpcSituation& s) {
  if (s.isFollower && s.offScreen && s.distanceToLeader > s.recoverDistance)
    return NpcAction::Recover;
  if (s.busy) return NpcAction::Busy;
  if (s.targetDistance) {
    if (*s.targetDistance <= s.meleeReach) return NpcAction::Melee;
    return *s.targetDistance <= s.shootRange ? NpcAction::Shoot : NpcAction::Chase;
  }
  return s.isFollower ? NpcAction::FollowSlot : NpcAction::Idle;
}

BlastAttack::Phase BlastAttack::tick(double dt, bool hasTarget, bool inRange) {
  if (warningLeft_ > 0) {
    warningLeft_ -= dt;
    return warningLeft_ <= 0 ? Phase::Blast : Phase::Warning;
  }
  if (!hasTarget) return Phase::None;
  untilNext_ -= dt;
  if (untilNext_ > 0 || !inRange) return Phase::None;
  warningLeft_ = warning_;
  untilNext_ = interval_;
  return Phase::Started;
}

}  // namespace nv
