#include "combat-system/skill-execution.h"

#include "check.h"
using namespace nv;

int main() {
  const SkillConfig fireball{22, 0.68, 0.81};
  CHECK(checkCast(fireball, 0.1, 100) == CastCheck::OnCooldown);
  CHECK(checkCast(fireball, 0, 21) == CastCheck::NotEnoughMp);
  CHECK(checkCast(fireball, 0, 22) == CastCheck::Ready);

  // A very fast projectile cannot pass a thin wall or a small enemy.
  const RectObstacles walls(1000, 1000, {{500, 0, 1, 1000}});
  const std::vector<Body> behind{{7, {600, 500}, 5, Faction::Enemy}};
  Projectile p{{100, 500}, {1, 0}, 100000, 5, 1, 1e9};
  auto s = advanceProjectile(p, 1.0 / 60, walls, behind);
  CHECK(s.finished && s.hit && s.hit->isWall && p.position.x < 500);
  const std::vector<Body> before{{7, {300, 500}, 5, Faction::Enemy}, {8, {200, 500}, 5, Faction::Ally}};
  p = {{100, 500}, {1, 0}, 100000, 5, 1, 1e9};
  s = advanceProjectile(p, 1.0 / 60, walls, before);
  CHECK(s.hit && !s.hit->isWall && s.hit->unitId == 7);

  // A line spell hits the first enemy, and never one behind a wall.
  auto line = strikeLine(walls, {100, 500}, 0, 700, 5, before);
  CHECK(line.targetId == 7 && line.end.x < 300);
  line = strikeLine(walls, {100, 500}, 0, 700, 5, behind);
  CHECK(!line.targetId && line.end.x < 500);
  line = strikeLine(walls, {100, 500}, 0, 50, 5, before);
  CHECK(!line.targetId && line.end == (Vec2{150, 500}));

  // An attack around the caster hits all visible enemies, but no allies.
  const std::vector<Body> crowd{{1, {10, 0}, 5, Faction::Enemy}, {2, {0, 30}, 5, Faction::Enemy},
                                {3, {-10, 0}, 5, Faction::Ally}, {4, {90, 0}, 5, Faction::Enemy},
                                {5, {0, -20}, 5, Faction::Enemy}};
  CHECK(targetsAround({0, 0}, 84, Faction::Enemy, crowd, [](Vec2 q) { return q.y >= 0; }) ==
        (std::vector<int>{1, 2}));

  ActionLock lock;
  lock.hold(0.3);
  lock.hold(0.1);
  lock.tick(0.2);
  CHECK(lock.active());
  lock.tick(0.2);
  CHECK(!lock.active());

  // Damage beats do not depend on the frame rate.
  for (int hz : {20, 60, 144}) {
    AreaSpell a{{}, 3.15, 0.56, 0};
    int beats = 0;
    while (a.lifetime > 0) beats += advanceAreaSpell(a, 1.0 / hz);
    CHECK(beats == 6);
  }
  return test::finish();
}
