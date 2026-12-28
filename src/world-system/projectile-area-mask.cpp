#include "world-system/projectile-area-mask.h"

namespace nv {

std::optional<double> rayRect(Vec2 a, Vec2 b, const Rect& o, double r) {
  double lo = 0, hi = 1;
  const double axes[2][4] = {{a.x, b.x, o.x - r, o.x + o.w + r}, {a.y, b.y, o.y - r, o.y + o.h + r}};
  for (const auto& [p, q, min, max] : axes) {
    const double d = q - p;
    if (std::abs(d) < 1e-12) {
      if (p < min || p > max) return std::nullopt;
      continue;
    }
    const double t1 = (min - p) / d, t2 = (max - p) / d;
    lo = std::max(lo, std::min(t1, t2));
    hi = std::min(hi, std::max(t1, t2));
    if (lo > hi) return std::nullopt;
  }
  return lo;
}

std::optional<double> rayCircle(Vec2 a, Vec2 b, Vec2 centre, double r) {
  const Vec2 v = b - a, m = a - centre;
  const double A = v.x * v.x + v.y * v.y, B = 2 * (m.x * v.x + m.y * v.y);
  const double C = m.x * m.x + m.y * m.y - r * r;
  if (C <= 0) return 0.0;
  if (A < 1e-12) return std::nullopt;
  const double D = B * B - 4 * A * C;
  if (D < 0) return std::nullopt;
  const double t = (-B - std::sqrt(D)) / (2 * A);
  if (t < 0 || t > 1) return std::nullopt;
  return t;
}

std::optional<double> firstWall(const ObstacleSource& walls, Vec2 a, Vec2 b, double r) {
  std::vector<Rect> rects;
  walls.collect(a, b, r, rects);
  std::optional<double> first;
  for (const Rect& o : rects) {
    const auto t = rayRect(a, b, o, r);
    if (t && (!first || *t < *first)) first = t;
  }
  return first;
}

std::optional<ProjectileHit> projectileHit(const ObstacleSource& walls, Vec2 a, Vec2 b, double r,
                                           const std::vector<Body>& units) {
  std::optional<ProjectileHit> hit;
  if (const auto t = firstWall(walls, a, b, r)) hit = ProjectileHit{*t, true, -1};
  for (const Body& u : units) {
    if (u.faction == Faction::Ally) continue;
    const auto t = rayCircle(a, b, u.position, r + u.radius);
    if (t && (!hit || *t < hit->t)) hit = ProjectileHit{*t, false, u.id};
  }
  return hit;
}

BeamResult traceBeam(const ObstacleSource& walls, Vec2 a, Vec2 b, const std::vector<Body>& units) {
  BeamResult out;
  const auto wall = firstWall(walls, a, b);
  const double stop = wall.value_or(1);
  out.hitWall = wall.has_value();
  out.end = a + (b - a) * stop;
  for (const Body& u : units) {
    if (u.faction != Faction::Enemy) continue;
    const auto t = rayCircle(a, b, u.position, u.radius);
    if (t && *t < stop) out.targets.push_back(u.id);
  }
  return out;
}

bool AreaMask::contains(Vec2 p) const {
  if (distance(p, centre) > radius) return false;
  const int x = cellOf(p.x, cellSize), y = cellOf(p.y, cellSize);
  return std::any_of(cells.begin(), cells.end(),
                     [&](const AreaCell& c) { return c.x == x && c.y == y; });
}

AreaMask makeAreaMask(const OccupancyGrid& grid, double s, Vec2 centre, double radius,
                      const SightTest& sight) {
  AreaMask out{centre, radius, s, {}};
  for (int y = cellOf(centre.y - radius, s); y <= cellOf(centre.y + radius, s); y++)
    for (int x = cellOf(centre.x - radius, s); x <= cellOf(centre.x + radius, s); x++) {
      const Vec2 p{(x + 0.5) * s, (y + 0.5) * s};
      if (grid.blocked(x, y) || distance(p, centre) > radius) continue;
      if (sight && !sight(centre, p)) continue;
      out.cells.push_back({x, y, p});
    }
  return out;
}

}  // namespace nv
