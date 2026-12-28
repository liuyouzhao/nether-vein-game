#include "world-system/formation.h"

#include <limits>

namespace nv {

Formation ringSlots(const FormationConfig& c) {
  Formation out;
  // The gap is never narrower than the leader's body plus clearance.
  out.gap = std::max(radians(c.gapDegrees),
                     2 * std::asin(std::min(0.98, (c.leaderRadius + c.followerRadius + 5) /
                                                      c.firstRadius)));
  const auto count = static_cast<std::size_t>(std::max(0, c.count));
  while (out.slots.size() < count) {
    const double r = c.firstRadius + out.ringCount * c.spacing;
    const double minAngle = 2 * std::asin(std::min(0.99, c.spacing / (2 * r)));
    const double arc = kPi - out.gap;
    const int n = std::max(1, static_cast<int>(std::floor(arc / minAngle)) + 1);
    std::vector<double> angles;
    for (int i = 0; i < n; i++)
      angles.push_back(n == 1 ? kPi / 2 : out.gap / 2 + i * arc / (n - 1));
    // Middle of the arc first. Mirrored angles are equally close to the middle, so
    // the smaller one goes first instead of leaving the order to rounding errors.
    std::sort(angles.begin(), angles.end(), [](double a, double b) {
      const double da = std::abs(a - kPi / 2), db = std::abs(b - kPi / 2);
      return std::abs(da - db) > 1e-9 ? da < db : a < b;
    });
    for (double a : angles)
      for (double b : {a, a + kPi})
        if (out.slots.size() < count)
          out.slots.push_back({static_cast<int>(out.slots.size()), out.ringCount, r, b});
    out.ringCount++;
  }
  out.clearWidth = 2 * c.firstRadius * std::sin(out.gap / 2) - 2 * c.followerRadius;
  return out;
}

Vec2 slotPosition(Vec2 leader, double axis, double angle, double radius) {
  return polar(leader, axis + angle, radius);
}

bool inOpenGap(double angle, double gap) {
  const double a = std::abs(std::remainder(angle, kTau));
  return a < gap / 2 - 1e-8 || std::abs(kPi - a) < gap / 2 - 1e-8;
}

std::vector<SlotTarget> resolveSlotTargets(Vec2 leader, double axis, const Formation& formation,
                                           double spacing, double followerRadius,
                                           const ObstacleSource& walls,
                                           const std::vector<Body>& enemies) {
  std::vector<SlotTarget> targets;
  std::vector<Vec2> reserved;
  for (const auto& s : formation.slots)
    targets.push_back({s, slotPosition(leader, axis, s.angle, s.radius), std::nullopt});
  const auto isFree = [&](Vec2 p) {
    for (Vec2 q : reserved)
      if (distance(p, q) < spacing - 1e-6) return false;
    for (const auto& e : enemies)
      if (distance(p, e.position) < followerRadius + e.radius + 2) return false;
    return canMove(walls, p, p, followerRadius + 1);
  };
  for (auto& t : targets)
    if (isFree(t.base)) {
      t.target = t.base;
      reserved.push_back(t.base);
    }
  constexpr double kOffsets[] = {0, 15, -15, 30, -30, 45, -45, 60, -60, 90, -90, 120, -120, 180};
  for (auto& t : targets)
    for (int ring = 0; ring <= 2 && !t.target; ring++)
      for (double offset : kOffsets) {
        const double angle = t.slot.angle + radians(offset);
        if (inOpenGap(angle, formation.gap)) continue;
        const Vec2 p = slotPosition(leader, axis, angle, t.slot.radius + ring * spacing);
        if (!isFree(p)) continue;
        t.target = p;
        reserved.push_back(p);
        break;
      }
  return targets;
}

std::optional<Vec2> findRecoveryPoint(const RecoveryQuery& q) {
  constexpr int kAngles = 24;
  std::optional<Vec2> best;
  double bestScore = std::numeric_limits<double>::infinity();
  for (int r = 1; r <= q.rings; r++)
    for (int i = 0; i < kAngles; i++) {
      const Vec2 p = polar(q.leader, i * kTau / kAngles, r * q.ringStep);
      const auto edge = q.screenEdgeDistance(p);
      if (!edge) continue;
      const double score = q.preferScreenEdge ? *edge : distance(q.follower, p);
      if (score >= bestScore || !q.isValid(p)) continue;
      best = p;
      bestScore = score;
    }
  return best;
}

}  // namespace nv
