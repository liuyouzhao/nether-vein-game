#include "world-system/line-of-sight.h"

#include <limits>

namespace nv {

LosResult traceLineOfSight(const OccupancyGrid& grid, double cellSize, Vec2 a, Vec2 b,
                           bool recordVisited) {
  constexpr double kInf = std::numeric_limits<double>::infinity();
  constexpr double kEps = 1e-10;
  const double dx = b.x - a.x, dy = b.y - a.y;
  const int sx = (dx > 0) - (dx < 0), sy = (dy > 0) - (dy < 0);
  int x = cellOf(a.x, cellSize), y = cellOf(a.y, cellSize);
  const double deltaX = sx ? cellSize / std::abs(dx) : kInf;
  const double deltaY = sy ? cellSize / std::abs(dy) : kInf;
  double tx = sx ? ((sx > 0 ? x + 1 : x) * cellSize - a.x) / dx : kInf;
  double ty = sy ? ((sy > 0 ? y + 1 : y) * cellSize - a.y) / dy : kInf;

  LosResult out;
  // A line that runs exactly along a grid line touches the cells on both sides.
  const auto onLine = [&](double v, int cells) {
    const double k = v / cellSize;
    return std::abs(k - std::round(k)) < kEps && v > 0 && v < cells * cellSize;
  };
  const bool boundaryX = !sx && onLine(a.x, grid.cols);
  const bool boundaryY = !sy && onLine(a.y, grid.rows);

  const auto checkOne = [&](int ix, int iy, double t) {
    if (recordVisited) {
      const bool seen = std::any_of(out.visited.begin(), out.visited.end(),
                                    [&](LosCell c) { return c.x == ix && c.y == iy; });
      if (!seen) out.visited.push_back({ix, iy});
    }
    if (!grid.blocked(ix, iy)) return true;
    out.clear = false;
    out.blocker = {ix, iy};
    out.t = std::clamp(t, 0.0, 1.0);
    return false;
  };
  const auto check = [&](int ix, int iy, double t) {
    return checkOne(ix, iy, t) && (!boundaryX || checkOne(ix - 1, iy, t)) &&
           (!boundaryY || checkOne(ix, iy - 1, t)) &&
           (!(boundaryX && boundaryY) || checkOne(ix - 1, iy - 1, t));
  };

  if (check(x, y, 0)) {
    for (int guard = 0; guard < grid.cols + grid.rows + 10; guard++) {
      const double t = std::min(tx, ty);
      if (t > 1 + kEps || !std::isfinite(t)) break;
      if (std::abs(tx - ty) < kEps) {
        // Exactly through a vertex: check both side cells, then the diagonal.
        if (!check(x + sx, y, t) || !check(x, y + sy, t)) break;
        x += sx;
        y += sy;
        tx += deltaX;
        ty += deltaY;
      } else if (tx < ty) {
        x += sx;
        tx += deltaX;
      } else {
        y += sy;
        ty += deltaY;
      }
      if (!check(x, y, t)) break;
    }
  }
  out.point = {a.x + dx * out.t, a.y + dy * out.t};
  return out;
}

Visibility checkVisibility(const OccupancyGrid& grid, double cellSize, Vec2 observer, Vec2 target,
                           double range, bool recordVisited) {
  Visibility v;
  v.trace = traceLineOfSight(grid, cellSize, observer, target, recordVisited);
  v.distance = distance(observer, target);
  v.inRange = v.distance <= range;
  v.visible = v.inRange && v.trace.clear;
  return v;
}

}  // namespace nv
