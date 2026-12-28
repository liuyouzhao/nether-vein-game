#include "demos/demo-window.h"
#include "world-system/line-of-sight.h"
using namespace nv;

namespace {
constexpr double T = 28;
constexpr int kCols = 30, kRows = 20;

OccupancyGrid makeScene(int scene) {
  OccupancyGrid g(kCols, kRows, 0);
  const auto fill = [&](int x, int y, int w, int h) {
    for (int j = y; j < y + h; j++)
      for (int i = x; i < x + w; i++) g.set(i, j, 1);
  };
  if (scene == 1) {
    fill(14, 3, 2, 14);
  } else if (scene == 2) {
    fill(11, 2, 1, 9), fill(12, 11, 8, 1), fill(20, 12, 1, 6);
    fill(3, 15, 6, 1), fill(22, 3, 1, 6), fill(22, 9, 5, 1);
  } else {
    fill(10, 1, 1, 7), fill(10, 10, 1, 9), fill(11, 7, 8, 1), fill(21, 7, 8, 1);
    fill(18, 8, 1, 8), fill(19, 15, 9, 1), fill(3, 13, 4, 1), fill(24, 2, 1, 3);
  }
  return g;
}
Vec2 cellCentre(int x, int y) { return {(x + 0.5) * T, (y + 0.5) * T}; }
bool sameCell(Vec2 p, int x, int y) { return cellOf(p.x, T) == x && cellOf(p.y, T) == y; }
}  // namespace

int main() {
  DemoWindow w("Line of Sight Lab", "Tests whether walls block sight, and which targets are visible in range.", kCols * T, kRows * T);
  enum Mode { MoveTarget, MoveObserver, EditWalls };
  int scene = 0, mode = MoveTarget;
  double range = 430;
  bool showCells = true, showRays = false;
  OccupancyGrid grid;
  Vec2 viewer, target;
  std::vector<Vec2> npcs;
  std::string notice;
  const auto reset = [&] {
    grid = makeScene(scene);
    viewer = cellCentre(5, 5);
    target = cellCentre(23, 10);
    npcs.clear();
    constexpr int kCells[][2] = {{8, 4}, {12, 4}, {16, 3}, {22, 4}, {26, 9}, {15, 12},
                                 {23, 17}, {5, 17}, {8, 10}, {14, 17}, {27, 5}, {3, 8}};
    for (const auto& [x, y] : kCells)
      if (!grid.blocked(x, y)) npcs.push_back(cellCentre(x, y));
    notice.clear();
  };
  reset();

  runWindow("Line of Sight Lab", w.width(), w.height(), [&](double) {
    w.begin();
    if (w.toolSelector({"Rooms and corridors", "Single wall", "Corners and doors"}, scene)) reset();
    if (w.toolButton("Move target", mode == MoveTarget)) mode = MoveTarget;
    if (w.toolButton("Move observer", mode == MoveObserver)) mode = MoveObserver;
    if (w.toolButton("Edit walls", mode == EditWalls)) mode = EditWalls;
    if (w.toolButton("Reset")) reset();

    if (mode == EditWalls ? w.mapPressed() : w.mapDragged()) {
      const Vec2 m = w.mapMouse();
      const int x = std::clamp(cellOf(m.x, T), 0, kCols - 1), y = std::clamp(cellOf(m.y, T), 0, kRows - 1);
      notice.clear();
      if (mode == EditWalls) {
        const bool taken = sameCell(viewer, x, y) || sameCell(target, x, y) ||
                           std::any_of(npcs.begin(), npcs.end(), [&](Vec2 p) { return sameCell(p, x, y); });
        if (taken) notice = "This cell has a unit, so it cannot become a wall.";
        else grid.set(x, y, !grid.blocked(x, y));
      } else if (grid.blocked(x, y)) {
        notice = "Units cannot be placed inside a wall.";
      } else {
        (mode == MoveObserver ? viewer : target) = cellCentre(x, y);
      }
    }

    const Visibility test = checkVisibility(grid, T, viewer, target, range, true);
    std::vector<Visibility> seen;
    int visible = 0, blocked = 0;
    for (Vec2 p : npcs) {
      seen.push_back(checkVisibility(grid, T, viewer, p, range));
      visible += seen.back().visible;
      blocked += seen.back().inRange && !seen.back().trace.clear;
    }
    const ::Color green = hex("#71dfb6"), red = hex("#ff8982"), orange = hex("#ecbb62");

    w.heading("Observer to target");
    w.value("Result", test.visible ? "Visible" : !test.inRange ? "Out of range" : "Blocked by a wall",
            test.visible ? green : !test.inRange ? orange : red);
    w.value("First blocking cell", test.trace.clear ? "None"
            : "(" + std::to_string(test.trace.blocker.x) + ", " + std::to_string(test.trace.blocker.y) + ")");
    w.value("Cells crossed", std::to_string(test.trace.visited.size()));
    w.value("Distance", number(test.distance));
    w.value("Visible NPCs", std::to_string(visible));
    w.value("NPCs blocked by walls", std::to_string(blocked));
    w.heading("Settings");
    w.slider("Vision radius", range, 60, 800, 10, " px");
    w.checkbox("Show the cells crossed", showCells);
    w.checkbox("Show the rays to all NPCs", showRays);
    w.note("The whole map is always shown, because the game has no fog of war. When a line passes "
           "exactly through a cell corner, both side cells are checked, so nobody can see through "
           "the gap between two walls.");
    if (!notice.empty()) w.note(notice, orange);

    w.beginMap(hex("#1c2834"));
    Canvas& c = w.canvas;
    for (int y = 0; y < kRows; y++)
      for (int x = 0; x < kCols; x++)
        c.rect({x * T, y * T, T - 1, T - 1}, grid.blocked(x, y) ? hex("#4f6173") : (x + y) % 2 ? hex("#1e2b38") : hex("#202e3c"));
    c.circle(viewer, range, hex("#80baff0b"), hex("#80baff75"), 1.5);
    if (showCells)
      for (const auto& v : test.trace.visited)
        if (grid.contains(v.x, v.y))
          c.rect({v.x * T + 1, v.y * T + 1, T - 2, T - 2}, grid.blocked(v.x, v.y) ? hex("#ff898269") : hex("#ecbb6238"));
    const auto ray = [&](Vec2 a, Vec2 b, ::Color color, double width) { c.line(color, width, {a.x, a.y, b.x, b.y}); };
    if (showRays)
      for (const auto& s : seen)
        if (s.inRange) ray(viewer, s.trace.point, fade(s.trace.clear ? green : red, 0.31), 1);
    ray(viewer, test.trace.point, test.visible ? green : test.trace.clear ? orange : red, 2.8);
    if (!test.trace.clear) {
      c.dashedLine(hex("#ff89826b"), 1.5, test.trace.point, target, 5, 5);
      c.circle(test.trace.point, 5, red, hex("#ffdbd9"));
    }
    for (std::size_t i = 0; i < npcs.size(); i++) {
      c.circle(npcs[i], 9, !seen[i].inRange ? hex("#8994a4") : seen[i].trace.clear ? green : red, hex("#e0e7ef80"));
      c.text(std::to_string(i + 1), npcs[i].x, npcs[i].y - 5, 10, hex("#17232b"), Align::Centre);
    }
    c.circle(viewer, 13, hex("#80baff"), hex("#e2f1ff"), 2);
    c.circle(target, 11, orange, hex("#fff0c6"), 2);
    c.text("V", viewer.x, viewer.y - 5, 10, hex("#112c43"), Align::Centre);
    c.text("T", target.x, target.y - 5, 10, hex("#473419"), Align::Centre);
    w.endMap();
    w.legend(hex("#80baff"), "Observer");
    w.legend(orange, "Target");
    w.legend(green, "Visible NPC");
    w.legend(red, "Blocked NPC");
    w.legend(hex("#8994a4"), "NPC out of range");
  });
}
