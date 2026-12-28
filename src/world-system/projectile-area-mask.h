// Projectile / Area Mask. See docs/modules/world-system/projectile-area-mask.md
#pragma once
#include <functional>
#include <optional>
#include <vector>

#include "world-system/movement-collision.h"

namespace nv {

// Position along the segment (0-1) of the first contact, or none.
std::optional<double> rayRect(Vec2 a, Vec2 b, const Rect& rect, double radius = 0);
std::optional<double> rayCircle(Vec2 a, Vec2 b, Vec2 centre, double radius);

struct ProjectileHit {
  double t = 1;
  bool isWall = true;
  int unitId = -1;  // Valid when isWall is false.
};

std::optional<double> firstWall(const ObstacleSource& walls, Vec2 a, Vec2 b, double radius = 0);
// Earliest wall or enemy on the segment. Allies are ignored, and a wall wins a tie.
std::optional<ProjectileHit> projectileHit(const ObstacleSource& walls, Vec2 a, Vec2 b,
                                           double radius, const std::vector<Body>& units);

struct BeamResult {
  Vec2 end;
  bool hitWall = false;
  std::vector<int> targets;
};
// Penetrates enemies, but stops at the first wall.
BeamResult traceBeam(const ObstacleSource& walls, Vec2 a, Vec2 b, const std::vector<Body>& units);

struct AreaCell {
  int x = 0, y = 0;
  Vec2 centre;
};

struct AreaMask {
  Vec2 centre;
  double radius = 0;
  double cellSize = 1;
  std::vector<AreaCell> cells;
  bool contains(Vec2 p) const;
};

using SightTest = std::function<bool(Vec2 from, Vec2 to)>;
// Without a sight test the area ignores walls between the centre and a cell.
AreaMask makeAreaMask(const OccupancyGrid& grid, double cellSize, Vec2 centre, double radius,
                      const SightTest& sight = nullptr);

}  // namespace nv
