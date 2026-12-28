// Formation and follower recovery. See docs/modules/world-system/formation.md
#pragma once
#include <functional>
#include <optional>
#include <vector>

#include "world-system/movement-collision.h"

namespace nv {

struct FormationConfig {
  int count = 0;
  double firstRadius = 70;
  double spacing = 38;
  double gapDegrees = 80;
  double leaderRadius = 14;
  double followerRadius = 10;
};

struct FormationSlot {
  int id = 0;
  int ring = 0;
  double radius = 0;
  double angle = 0;
};

struct Formation {
  std::vector<FormationSlot> slots;
  int ringCount = 0;
  double gap = 0;  // Radians. Each ring has two opposite gaps.
  double clearWidth = 0;
};

struct SlotTarget {
  FormationSlot slot;
  Vec2 base;                   // Ideal position.
  std::optional<Vec2> target;  // Valid position, or none.
};

Formation ringSlots(const FormationConfig& config);
Vec2 slotPosition(Vec2 leader, double axis, double angle, double radius);
bool inOpenGap(double angle, double gap);

// Keeps valid ideal slots, then moves blocked ones to nearby valid positions.
std::vector<SlotTarget> resolveSlotTargets(Vec2 leader, double axis, const Formation& formation,
                                           double spacing, double followerRadius,
                                           const ObstacleSource& walls,
                                           const std::vector<Body>& enemies);

// Local sampling around the leader. This is placement, not pathfinding.
struct RecoveryQuery {
  Vec2 leader;
  Vec2 follower;
  double ringStep = 40;
  int rings = 3;
  bool preferScreenEdge = false;
  // Distance to the screen edge, or none when the point is off screen.
  std::function<std::optional<double>(Vec2)> screenEdgeDistance;
  // Walls, enemies and line of sight.
  std::function<bool(Vec2)> isValid;
};
std::optional<Vec2> findRecoveryPoint(const RecoveryQuery& query);

}  // namespace nv
