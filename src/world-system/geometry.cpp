#include "world-system/geometry.h"

namespace nv {

double pointRectDistance2(double x, double y, const Rect& r) {
  const double dx = std::max({r.x - x, 0.0, x - r.x - r.w});
  const double dy = std::max({r.y - y, 0.0, y - r.y - r.h});
  return dx * dx + dy * dy;
}

double pointSegmentDistance2(Vec2 p, Vec2 a, Vec2 b) {
  const double dx = b.x - a.x, dy = b.y - a.y, den = dx * dx + dy * dy;
  const double t =
      den > 0 ? std::clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / den, 0.0, 1.0) : 0.0;
  const double ex = p.x - a.x - t * dx, ey = p.y - a.y - t * dy;
  return ex * ex + ey * ey;
}

bool segmentIntersectsRect(Vec2 a, Vec2 b, const Rect& r) {
  double lo = 0, hi = 1;
  const double axes[2][4] = {{a.x, b.x, r.x, r.x + r.w}, {a.y, b.y, r.y, r.y + r.h}};
  for (const auto& [p, q, min, max] : axes) {
    const double d = q - p;
    if (std::abs(d) < 1e-10) {
      if (p < min || p > max) return false;
      continue;
    }
    const double t1 = (min - p) / d, t2 = (max - p) / d;
    lo = std::max(lo, std::min(t1, t2));
    hi = std::min(hi, std::max(t1, t2));
    if (lo > hi) return false;
  }
  return true;
}

double segmentRectDistance2(Vec2 a, Vec2 b, const Rect& r) {
  if (segmentIntersectsRect(a, b, r)) return 0;
  return std::min({pointRectDistance2(a.x, a.y, r), pointRectDistance2(b.x, b.y, r),
                   pointSegmentDistance2({r.x, r.y}, a, b),
                   pointSegmentDistance2({r.x + r.w, r.y}, a, b),
                   pointSegmentDistance2({r.x, r.y + r.h}, a, b),
                   pointSegmentDistance2({r.x + r.w, r.y + r.h}, a, b)});
}

}  // namespace nv
