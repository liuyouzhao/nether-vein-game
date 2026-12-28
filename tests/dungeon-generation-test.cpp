#include "world-system/dungeon-generation.h"

#include <set>

#include "check.h"
using namespace nv;
using test::read;

int main() {
  test::eachGoldenRow("dungeon.txt", [](std::istringstream& in) {
    DungeonConfig c;
    c.seed = read<std::uint32_t>(in);
    c.size = read<int>(in);
    c.density = read<int>(in);
    c.roomSize = read<int>(in);
    c.corridorWidth = read<int>(in);
    c.shape = static_cast<RoomShape>(read<int>(in));
    const Dungeon d = generateDungeon(c);
    CHECK(d.boss == read<int>(in));
    CHECK(d.treasure == read<int>(in));
    CHECK(d.portal == read<int>(in));
    CHECK_NEAR(d.exit.x, read(in), 1e-9);
    CHECK_NEAR(d.exit.y, read(in), 1e-9);
    CHECK(d.bossDistance == read<int>(in));
    CHECK(d.roomCount == read<int>(in));
    CHECK(static_cast<int>(d.edges.size()) == read<int>(in));
    CHECK(d.edges.size() == d.nodes.size() - 1);
    for (const auto& e : d.edges) {
      CHECK(e.from == read<int>(in));
      CHECK(e.to == read<int>(in));
    }
    for (const auto& n : d.nodes) {
      CHECK(static_cast<int>(n.type) == read<int>(in));
      CHECK(n.w == read<int>(in));
      CHECK(n.h == read<int>(in));
      CHECK(static_cast<int>(n.shape) == read<int>(in));
    }
    CHECK((std::set{d.start, d.boss, d.treasure, d.portal}.size()) == 4);

    // Every room centre and the exit must be reachable on the ground grid.
    const OccupancyGrid g = rasterizeDungeon(d);
    std::vector<std::pair<int, int>> open{{6, 6}};
    std::set<std::pair<int, int>> seen{{6, 6}};
    while (!open.empty()) {
      const auto [x, y] = open.back();
      open.pop_back();
      for (auto [dx, dy] : {std::pair{1, 0}, {-1, 0}, {0, 1}, {0, -1}})
        if (!g.blocked(x + dx, y + dy) && seen.insert({x + dx, y + dy}).second)
          open.push_back({x + dx, y + dy});
    }
    for (const auto& n : d.nodes)
      CHECK((seen.count({static_cast<int>(n.centre.x), static_cast<int>(n.centre.y)}) == 1));
  });

  test::eachGoldenRow("level.txt", [](std::istringstream& in) {
    Dungeon d = generateDungeon({read<std::uint32_t>(in), 4, 69, 7, 3, RoomShape::Mixed});
    d.nodes[d.start].shape = d.nodes[d.boss].shape = RoomShape::Octagon;
    const OccupancyGrid g = rasterizeDungeon(d);
    std::string cells;
    for (auto v : g.cells) cells += v ? '1' : '0';
    CHECK(cells == read<std::string>(in));
  });

  CHECK_THROWS(generateDungeon({1, 6, 35, 5, 2, RoomShape::Mixed}));
  CHECK_THROWS(generateDungeon({1, 7, 101, 5, 2, RoomShape::Mixed}));
  return test::finish();
}
