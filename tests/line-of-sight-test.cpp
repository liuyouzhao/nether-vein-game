#include "world-system/line-of-sight.h"

#include "check.h"
using namespace nv;
using test::read;

int main() {
  OccupancyGrid grid(30, 20, 0);
  bool first = true;
  test::eachGoldenRow("line-of-sight.txt", [&](std::istringstream& in) {
    if (first) {
      const auto cells = read<std::string>(in);
      for (int i = 0; i < 600; i++) grid.set(i % 30, i / 30, cells[i] == '1');
      first = false;
      return;
    }
    const Vec2 a{read(in), read(in)}, b{read(in), read(in)};
    const LosResult r = traceLineOfSight(grid, 28, a, b, true);
    CHECK(r.clear == (read<int>(in) == 1));
    CHECK_NEAR(r.t, read(in), 1e-9);
    const int x = read<int>(in), y = read<int>(in);
    if (!r.clear) CHECK(r.blocker.x == x && r.blocker.y == y);
    CHECK(static_cast<int>(r.visited.size()) == read<int>(in));
  });
  const OccupancyGrid open(30, 20, 0);
  CHECK(checkVisibility(open, 28, {10, 10}, {110, 10}, 100).visible);
  CHECK(!checkVisibility(open, 28, {10, 10}, {111, 10}, 100).visible);
  CHECK(!checkVisibility(open, 28, {10, 10}, {-5, 10}, 100).visible);
  return test::finish();
}
