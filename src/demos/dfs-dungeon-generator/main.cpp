#include <fstream>
#include <random>

#include "demos/demo-window.h"
#include "world-system/dungeon-generation.h"
using namespace nv;

int main() {
  constexpr double kSide = 660;
  DemoWindow w("DFS Dungeon Generator", "Random connected maze with rooms. No pathfinding at run time.", kSide, kSide);
  const std::vector<std::string> sizes{"Small 5 x 5", "Medium 7 x 7", "Large 9 x 9", "Huge 12 x 12"};
  const int sizeValues[] = {5, 7, 9, 12};
  const std::vector<std::string> shapes{"Rectangle", "Octagon", "Cross", "Cave", "Mixed"};
  int size = 1, shape = 4;
  double density = 35, room = 5, corridor = 2;
  std::uint32_t seed = 58219;
  std::string message;
  std::mt19937 random{std::random_device{}()};
  Dungeon d;
  const auto rebuild = [&] {
    d = generateDungeon({seed, sizeValues[size], static_cast<int>(density), static_cast<int>(room),
                         static_cast<int>(corridor), static_cast<RoomShape>(shape)});
    message.clear();
  };
  rebuild();

  runWindow("DFS Dungeon Generator", w.width(), w.height(), [&](double) {
    w.begin();
    if (w.toolButton("New random map")) {
      seed = static_cast<std::uint32_t>(random());
      rebuild();
    }
    if (w.toolButton("Seed -1")) seed--, rebuild();
    if (w.toolButton("Seed +1")) seed++, rebuild();
    if (w.toolButton("Export map JSON")) {
      const std::string file = "dungeon-" + std::to_string(seed) + ".json";
      std::ofstream out(file);
      out << dungeonToJson(d);
      message = out ? "Saved " + file + " in " + GetWorkingDirectory() : "Could not write " + file;
    }
    w.heading("Settings");
    bool changed = w.selector("Map size", sizes, size);
    changed |= w.selector("Room shape", shapes, shape);
    changed |= w.slider("Room density", density, 0, 100, 5, "%");
    changed |= w.slider("Room size", room, 3, 9, 2, " tiles");
    changed |= w.slider("Corridor width", corridor, 1, 5, 1, " tiles");
    if (changed) rebuild();
    w.heading("Map");
    w.value("Seed", std::to_string(seed));
    w.value("Rooms", std::to_string(d.roomCount));
    w.value("Path to Boss", std::to_string(d.bossDistance) + " nodes");
    w.note("The Boss room is always 9 x 9 tiles. The entrance to the next level is inside it and "
           "is unlocked by the Boss's death in the game. The map is a tree, so it has no loops.");
    if (!message.empty()) w.note(message, palette::accent);

    w.beginMap(hex("#1a1c22"));
    Canvas& c = w.canvas;
    c.push();
    c.scale(kSide / d.worldSize, kSide / d.worldSize);
    for (const auto& e : d.edges) {
      const Vec2 a = d.nodes[e.from].centre, b = d.nodes[e.to].centre;
      const double h = e.width / 2.0;
      c.rect({std::min(a.x, b.x) - h, std::min(a.y, b.y) - h, std::abs(a.x - b.x) + 2 * h,
              std::abs(a.y - b.y) + 2 * h}, hex("#b4afa4"));
    }
    const auto label = [&](Vec2 p, const char* text) { c.text(text, p.x, p.y - 0.85, 1.8, WHITE, Align::Centre); };
    for (const auto& n : d.nodes) {
      if (n.type == NodeType::Normal) continue;
      c.poly(hex("#ccc3b1"), n.polygon);
      const auto marker = [&](const char* color, const char* text) {
        c.circle(n.centre, 1.5, hex(color));
        label(n.centre, text);
      };
      if (n.type == NodeType::Start) marker("#226e4a", "S");
      if (n.type == NodeType::Boss) marker("#a12e29", "B");
      if (n.type == NodeType::Portal) marker("#6f49ab", "P");
      if (n.type == NodeType::Treasure) marker("#947020", "T");
    }
    c.rect({d.exit.x - 1, d.exit.y - 1, 2, 2}, hex("#247d83"));
    label(d.exit, "E");
    c.pop();
    w.endMap();
    w.legend(hex("#226e4a"), "Entrance");
    w.legend(hex("#a12e29"), "Boss");
    w.legend(hex("#247d83"), "Next level");
    w.legend(hex("#6f49ab"), "Portal");
    w.legend(hex("#947020"), "Treasure");
    w.legend(hex("#ccc3b1"), "Room");
  });
}
