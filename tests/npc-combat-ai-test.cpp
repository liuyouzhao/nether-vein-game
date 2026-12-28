#include "combat-system/npc-combat-ai.h"

#include "check.h"
using namespace nv;

int main() {
  const std::vector<Body> units{{1, {50, 0}, 10, Faction::Enemy}, {2, {30, 0}, 10, Faction::Enemy},
                                {3, {10, 0}, 10, Faction::Ally}};
  const auto all = [](Vec2) { return true; };
  CHECK(nearestVisibleTarget({0, 0}, 100, Faction::Enemy, units, all) == 2);
  CHECK(nearestVisibleTarget({0, 0}, 100, Faction::Enemy, units, [](Vec2 p) { return p.x > 40; }) == 1);
  CHECK(!nearestVisibleTarget({0, 0}, 20, Faction::Enemy, units, all));

  NpcSituation s;
  CHECK(decideNpcAction(s) == NpcAction::Idle);
  s.meleeReach = 40;
  s.targetDistance = 100;
  CHECK(decideNpcAction(s) == NpcAction::Chase);
  s.targetDistance = 40;
  CHECK(decideNpcAction(s) == NpcAction::Melee);
  s.shootRange = 250;
  CHECK(decideNpcAction(s) == NpcAction::Melee);
  s.targetDistance = 250;
  CHECK(decideNpcAction(s) == NpcAction::Shoot);
  s.targetDistance = 251;
  CHECK(decideNpcAction(s) == NpcAction::Chase);
  s.busy = true;
  CHECK(decideNpcAction(s) == NpcAction::Busy);
  s.isFollower = s.offScreen = true;
  s.distanceToLeader = 181;
  CHECK(decideNpcAction(s) == NpcAction::Recover);
  s.offScreen = s.busy = false;
  s.targetDistance.reset();
  CHECK(decideNpcAction(s) == NpcAction::FollowSlot);

  BlastAttack b(1, 5, 0.5);
  using Phase = BlastAttack::Phase;
  CHECK(b.tick(0.5, true, true) == Phase::None);
  CHECK(b.tick(0.6, true, false) == Phase::None);
  CHECK(b.tick(0.1, true, true) == Phase::Started);
  CHECK(b.tick(0.3, true, true) == Phase::Warning);
  CHECK(b.tick(0.3, false, false) == Phase::Blast);
  CHECK(b.tick(0.3, true, true) == Phase::None);
  return test::finish();
}
