#include <optional>

#include "demos/demo-window.h"
#include "world-system/spatial-hash.h"
using namespace nv;

int main() {
  constexpr double W = 960, H = 600;
  DemoWindow w("Spatial Hash Lab", "Move the query centre to see that only nearby buckets are checked.", W, H);
  struct Mover {
    Vec2 position, velocity;
  };
  std::vector<Mover> units;
  std::optional<SpatialHash> hash;
  SeededRandom random(923818);
  double count = 1000, cell = 60, radius = 100;
  bool running = true, showGrid = true;
  Vec2 centre{480, 300};
  std::size_t migrated = 0;

  const auto rebuild = [&] {
    hash.emplace(cell);
    for (std::size_t i = 0; i < units.size(); i++) hash->insert(static_cast<int>(i), units[i].position);
  };
  const auto regenerate = [&] {
    units.clear();
    for (int i = 0; i < count; i++) {
      const double angle = random.next() * kTau, speed = 15 + random.next() * 50;
      const double x = 5 + random.next() * (W - 10), y = 5 + random.next() * (H - 10);
      units.push_back({{x, y}, {std::cos(angle) * speed, std::sin(angle) * speed}});
    }
    rebuild();
  };
  regenerate();

  runWindow("Spatial Hash Lab", w.width(), w.height(), [&](double frameTime) {
    const double dt = std::min(0.05, frameTime);
    if (running) {
      const std::size_t before = hash->migrations();
      for (std::size_t i = 0; i < units.size(); i++) {
        auto& [p, v] = units[i];
        p = p + v * dt;
        if (p.x < 3 || p.x > W - 3) v.x = -v.x;
        if (p.y < 3 || p.y > H - 3) v.y = -v.y;
        p = {std::clamp(p.x, 3.0, W - 3), std::clamp(p.y, 3.0, H - 3)};
        hash->move(static_cast<int>(i), p);
      }
      migrated = hash->migrations() - before;
    }
    w.begin();
    if (w.toolButton(running ? "Pause units" : "Resume units")) running = !running;
    if (w.toolButton("New units")) regenerate();
    if (w.mouseOnMap()) centre = w.mapMouse();
    const auto q = hash->queryCircle(centre, radius);

    w.heading("Live query");
    w.value("All units (full scan)", std::to_string(units.size()));
    w.value("Candidates (hash)", std::to_string(q.candidates.size()));
    w.value("Exact hits", std::to_string(q.results.size()));
    w.value("Buckets visited", std::to_string(q.cells.size()));
    w.value("Distance checks avoided",
            number(100 * (1 - static_cast<double>(q.candidates.size()) / units.size()), 1) + "%", hex("#71dfb6"));
    w.value("Buckets in use", std::to_string(hash->bucketCount()));
    w.value("Units that changed bucket", std::to_string(migrated));
    w.heading("Settings");
    const bool newCount = w.slider("Units", count, 100, 5000, 100);
    const bool newCell = w.slider("Bucket size", cell, 20, 160, 10, " px");
    w.slider("Query radius", radius, 25, 250, 5, " px");
    w.checkbox("Show grid and visited buckets", showGrid);
    w.note("Each unit belongs to one bucket by its centre, and changes bucket only when it crosses "
           "a cell border.");

    w.beginMap(hex("#1c2834"));
    Canvas& c = w.canvas;
    if (showGrid) {
      for (const auto& b : q.cells)
        c.rect({b.x * cell, b.y * cell, cell, cell}, hex("#edc16b18"), hex("#ecbb6260"));
      drawGrid(c, W, H, cell, hex("#ffffff15"));
    }
    c.circle(centre, radius, hex("#71dfb610"), hex("#71dfb6"), 2);
    std::vector<char> state(units.size(), 0);
    for (int id : q.candidates) state[id] = 1;
    for (int id : q.results) state[id] = 2;
    const double dot = units.size() > 2500 ? 2.2 : 3.2;
    const ::Color colours[] = {hex("#8293a5"), hex("#ecbb62"), hex("#71dfb6")};
    for (std::size_t i = 0; i < units.size(); i++)
      c.circle(units[i].position, dot + (state[i] == 2), colours[static_cast<int>(state[i])]);
    c.circle(centre, 8, hex("#80baff"), hex("#d9edff"), 2);
    w.endMap();
    w.legend(colours[0], "Unit");
    w.legend(colours[1], "Candidate");
    w.legend(colours[2], "Hit inside the radius");
    w.legend(hex("#80baff"), "Query centre");
    if (newCount) regenerate();
    else if (newCell) rebuild();
  });
}
