#include "world-system/formation.h"

#include "check.h"
using namespace nv;
using test::read;

int main() {
  test::eachGoldenRow("formation.txt", [](std::istringstream& in) {
    FormationConfig c;
    c.count = read<int>(in);
    c.firstRadius = read(in);
    c.spacing = read(in);
    c.gapDegrees = read(in);
    const double axis = read(in);
    const Vec2 leader{read(in), read(in)};
    std::vector<Rect> rects(read<std::size_t>(in));
    for (auto& r : rects) r = {read(in), read(in), read(in), read(in)};
    std::vector<Body> enemies(read<std::size_t>(in));
    for (auto& e : enemies) e = {0, {read(in), read(in)}, 14, Faction::Enemy};
    const Formation f = ringSlots(c);
    CHECK(f.ringCount == read<int>(in));
    CHECK_NEAR(f.gap, read(in), 1e-9);
    CHECK_NEAR(f.clearWidth, read(in), 1e-9);
    const RectObstacles walls(960, 600, rects);
    const auto targets =
        resolveSlotTargets(leader, axis, f, c.spacing, c.followerRadius, walls, enemies);
    CHECK(static_cast<int>(targets.size()) == c.count);
    for (const auto& t : targets) {
      CHECK_NEAR(t.base.x, read(in), 1e-6);
      CHECK_NEAR(t.base.y, read(in), 1e-6);
      CHECK(t.target.has_value() == (read<int>(in) == 1));
      const Vec2 p = t.target.value_or(Vec2{});
      CHECK_NEAR(p.x, read(in), 1e-6);
      CHECK_NEAR(p.y, read(in), 1e-6);
    }
  });

  RecoveryQuery q;
  q.leader = {500, 500};
  q.follower = {900, 500};
  q.rings = 11;
  q.preferScreenEdge = true;
  q.screenEdgeDistance = [](Vec2 p) -> std::optional<double> {
    const double d = std::min({p.x - 200, 800 - p.x, p.y - 200, 800 - p.y});
    if (d < 0) return std::nullopt;
    return d;
  };
  q.isValid = [](Vec2 p) { return p.x < 600; };
  const auto edge = findRecoveryPoint(q);
  CHECK(edge && edge->x < 600 && *q.screenEdgeDistance(*edge) < 40);
  q.rings = 3;
  q.preferScreenEdge = false;
  const auto close = findRecoveryPoint(q);
  CHECK(close && close->x < 600 && close->x > 550);
  q.isValid = [](Vec2) { return false; };
  CHECK(!findRecoveryPoint(q));
  return test::finish();
}
