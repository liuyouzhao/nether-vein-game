#include "combat-system/skill-execution.h"

namespace nv {

CastCheck checkCast(const SkillConfig& skill, double cooldownLeft, double mp) {
  if (cooldownLeft > 0) return CastCheck::OnCooldown;
  return mp < skill.mpCost ? CastCheck::NotEnoughMp : CastCheck::Ready;
}

LineStrike strikeLine(const ObstacleSource& walls, Vec2 origin, double angle, double range,
                      double radius, const std::vector<Body>& units) {
  const auto hit = projectileHit(walls, origin, polar(origin, angle, range), radius, units);
  LineStrike out{polar(origin, angle, range * (hit ? hit->t : 1.0)), std::nullopt};
  if (hit && !hit->isWall) out.targetId = hit->unitId;
  return out;
}

std::vector<int> targetsAround(Vec2 origin, double radius, Faction wanted,
                               const std::vector<Body>& units,
                               const std::function<bool(Vec2)>& canSee) {
  std::vector<int> out;
  for (const Body& b : units)
    if (b.faction == wanted && distance(origin, b.position) <= radius && canSee(b.position))
      out.push_back(b.id);
  return out;
}

ProjectileStep advanceProjectile(Projectile& p, double dt, const ObstacleSource& walls,
                                 const std::vector<Body>& units) {
  const double step = std::min(p.speed * dt, p.remainingDistance);
  const Vec2 next = p.position + p.direction * step;
  ProjectileStep out;
  out.hit = projectileHit(walls, p.position, next, p.radius, units);
  p.position = p.position + (next - p.position) * (out.hit ? out.hit->t : 1.0);
  p.remainingDistance -= step;
  p.lifetime -= dt;
  out.finished = out.hit || p.lifetime <= 0 || p.remainingDistance < 0.01;
  return out;
}

int advanceAreaSpell(AreaSpell& s, double dt) {
  s.lifetime -= dt;
  s.untilBeat -= dt;
  int beats = 0;
  while (s.untilBeat <= 0 && s.beat > 0) {
    s.untilBeat += s.beat;
    beats++;
  }
  return beats;
}

}  // namespace nv
