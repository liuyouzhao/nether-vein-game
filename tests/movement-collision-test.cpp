#include "world-system/movement-collision.h"

#include "check.h"
using namespace nv;
using test::read;

int main() {
  // Same path as the v4 HTML demo.
  test::eachGoldenRow("steering.txt", [](std::istringstream& in) {
    const Vec2 start{read(in), read(in)}, target{read(in), read(in)};
    const double radius = read(in), speed = read(in), hz = read(in);
    const int state = read<int>(in), checks = read<int>(in), moves = read<int>(in);
    std::vector<Rect> rects(read<std::size_t>(in));
    for (auto& r : rects) r = {read(in), read(in), read(in), read(in)};
    const RectObstacles walls(960, 600, rects);
    SteeringAgent a(walls, start, target);
    a.radius = radius;
    a.speed = speed;
    for (int i = 1; i <= 500; i++) {
      const Vec2 before = a.position;
      a.tick(1 / hz);
      CHECK(distance(a.position, target) <= distance(before, target) + 1e-7);
      CHECK(canMove(walls, before, a.position, radius - 1e-6));
      if (i % 25) continue;
      CHECK_NEAR(a.position.x, read(in), 1e-6);
      CHECK_NEAR(a.position.y, read(in), 1e-6);
    }
    CHECK(static_cast<int>(a.state()) == state);
    CHECK(a.checks() == checks);
    CHECK(a.moves() == moves);
  });

  const Body hero{0, {0, 0}, 10, Faction::Ally}, guard{1, {30, 0}, 10, Faction::Ally};
  const Body enemy{2, {30, 0}, 10, Faction::Enemy}, enemy2{3, {60, 0}, 10, Faction::Enemy};
  CHECK(!shouldCollide(hero, guard));
  CHECK(shouldCollide(hero, enemy));
  CHECK(shouldCollide(enemy, enemy2));
  CHECK(!firstBlockingBody(hero, {0, 0}, {60, 0}, {guard}));
  CHECK(firstBlockingBody(hero, {0, 0}, {60, 0}, {enemy2, enemy})->id == 2);
  // Overlapping bodies may separate, but not move deeper.
  CHECK(!firstBlockingBody(hero, {20, 0}, {5, 0}, {enemy}));
  CHECK(firstBlockingBody(hero, {20, 0}, {25, 0}, {enemy}));

  // A unit slides around a blocking enemy, and never through it.
  const RectObstacles open(960, 600, {});
  const std::vector<Body> blockers{{9, {300, 302}, 15, Faction::Enemy}};
  SteeringAgent a(open, {200, 300}, {400, 300});
  a.dynamicBlocker = [&](Vec2 from, Vec2 to) -> std::optional<Obstacle> {
    const Body* b = firstBlockingBody({1, from, a.radius, Faction::Ally}, from, to, blockers);
    if (!b) return std::nullopt;
    return obstacleFromBody(*b);
  };
  for (int i = 0; i < 300; i++) {
    a.tick(1.0 / 60);
    CHECK(distance(a.position, blockers[0].position) >= 26 - 1e-3);
  }
  CHECK(a.state() == SteerState::Arrived);

  // Facings of the HTML demo while a unit turns by random angles.
  test::eachGoldenRow("facing.txt", [](std::istringstream& in) {
    const double angle = test::read(in);
    const int current = test::read<int>(in);
    CHECK(facingOf(angle) == test::read<int>(in));
    CHECK(turnFacing(current, angle) == test::read<int>(in));
  });
  return test::finish();
}
