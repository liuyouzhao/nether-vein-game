#include "world-system/projectile-area-mask.h"

#include "check.h"
using namespace nv;
using test::read;

int main() {
  constexpr double kCell = 28;
  OccupancyGrid grid(30, 20, 0);
  std::vector<Body> units;
  bool first = true;
  test::eachGoldenRow("projectile.txt", [&](std::istringstream& in) {
    // The HTML demo has no walls outside its map, unlike the grid.
    static RectObstacles walls;
    if (first) {
      std::vector<Rect> rects(read<std::size_t>(in));
      for (auto& r : rects) {
        r = {read(in), read(in), read(in), read(in)};
        for (int y = 0; y < 20; y++)
          for (int x = 0; x < 30; x++)
            if (x * kCell < r.x + r.w && (x + 1) * kCell > r.x && y * kCell < r.y + r.h &&
                (y + 1) * kCell > r.y)
              grid.set(x, y, 1);
      }
      walls = RectObstacles(1e4, 1e4, rects);
      units.resize(read<std::size_t>(in));
      for (std::size_t i = 0; i < units.size(); i++) {
        units[i] = {static_cast<int>(i), {read(in), read(in)}, read(in), Faction::Ally};
        if (read<int>(in)) units[i].faction = Faction::Enemy;
      }
      first = false;
      return;
    }
    const Vec2 a{read(in), read(in)}, b{read(in), read(in)};
    const int kind = read<int>(in);
    const double t = read(in);
    const int unit = read<int>(in);
    if (a.x > 6 && a.y > 6 && b.x > 6 && b.y > 6) {  // Clear of the map edge.
      const auto h = projectileHit(walls, a, b, 5, units);
      CHECK((h ? (h->isWall ? 1 : 2) : 0) == kind);
      if (h) CHECK_NEAR(h->t, t, 1e-9);
      if (h && !h->isWall) CHECK(h->unitId == unit);
    }
    const BeamResult beam = traceBeam(walls, a, b, units);
    CHECK_NEAR(beam.end.x, read(in), 1e-6);
    CHECK_NEAR(beam.end.y, read(in), 1e-6);
    CHECK(beam.hitWall == (read<int>(in) == 1));
    CHECK(static_cast<int>(beam.targets.size()) == read<int>(in));
    const double r = read(in);
    CHECK(static_cast<int>(makeAreaMask(grid, kCell, a, r).cells.size()) == read<int>(in));
    const auto sight = [&](Vec2 p, Vec2 q) { return !firstWall(walls, p, q); };
    const AreaMask area = makeAreaMask(grid, kCell, a, r, sight);
    CHECK(static_cast<int>(area.cells.size()) == read<int>(in));
    for (const auto& c : area.cells) CHECK(area.contains(c.centre));
    CHECK(!area.contains({a.x + r + 1, a.y}));
  });
  return test::finish();
}
