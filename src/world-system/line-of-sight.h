// Line of Sight. See docs/modules/world-system/line-of-sight.md
#pragma once
#include <vector>

#include "world-system/geometry.h"

namespace nv {

struct LosCell {
  int x = 0, y = 0;
};

struct LosResult {
  bool clear = true;
  LosCell blocker;  // Valid only when clear is false.
  double t = 1;     // Hit position along the segment, 0-1.
  Vec2 point;       // Hit point or end point.
  std::vector<LosCell> visited;  // Filled only when requested.
};

struct Visibility {
  LosResult trace;
  double distance = 0;
  bool inRange = false;
  bool visible = false;
};

// Conservative supercover DDA from a to b.
LosResult traceLineOfSight(const OccupancyGrid& grid, double cellSize, Vec2 a, Vec2 b,
                           bool recordVisited = false);
Visibility checkVisibility(const OccupancyGrid& grid, double cellSize, Vec2 observer, Vec2 target,
                           double range, bool recordVisited = false);

}  // namespace nv
