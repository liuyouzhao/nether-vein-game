// Movement / Collision (Reactive Steering v4).
// See docs/modules/world-system/movement-collision.md
#pragma once
#include <functional>
#include <limits>
#include <optional>
#include <vector>

#include "world-system/geometry.h"

namespace nv {

enum class Faction { Ally, Enemy };

// Circular collision body. IDs must be unique within one world.
struct Body {
  int id = 0;
  Vec2 position;
  double radius = 0;
  Faction faction = Faction::Ally;
};

// Allies never body-block one another. Every other pair collides.
bool shouldCollide(const Body& a, const Body& b);

// The nearest body that blocks the swept move, or null. Bodies that already
// overlap may move in a direction that increases their separation.
const Body* firstBlockingBody(const Body& unit, Vec2 from, Vec2 to, const std::vector<Body>& others);

// Static walls near a swept circle.
class ObstacleSource {
 public:
  virtual ~ObstacleSource() = default;
  virtual void collect(Vec2 from, Vec2 to, double radius, std::vector<Rect>& out) const = 0;
};

// Free rectangles inside a bounded area whose edges are walls.
class RectObstacles : public ObstacleSource {
 public:
  RectObstacles() = default;
  RectObstacles(double width, double height, std::vector<Rect> rects);
  void collect(Vec2 from, Vec2 to, double radius, std::vector<Rect>& out) const override;
  const std::vector<Rect>& rects() const { return rects_; }

 private:
  double width_ = 0, height_ = 0;
  std::vector<Rect> rects_;
};

// Wall cells of an occupancy grid. The grid must outlive this object.
class GridObstacles : public ObstacleSource {
 public:
  GridObstacles(const OccupancyGrid& grid, double cellSize) : grid_(&grid), cellSize_(cellSize) {}
  void collect(Vec2 from, Vec2 to, double radius, std::vector<Rect>& out) const override;

 private:
  const OccupancyGrid* grid_;
  double cellSize_;
};

bool canMove(const ObstacleSource& walls, Vec2 from, Vec2 to, double radius);

// What blocked a probe: a wall rectangle, or a circular unit.
struct Obstacle {
  Rect rect;  // For a unit, its bounding box.
  bool isUnit = false;
  Vec2 centre;
  double radius = 0;
  int id = -1;
};
Obstacle obstacleFromBody(const Body& body);

// A Facing is one of eight world octants. In the isometric view 0 is south-east,
// 1 south, 2 south-west, 3 west, 4 north-west, 5 north, 6 north-east, 7 east.
inline constexpr int kFacingCount = 8;
int facingOf(double angle);
// Like facingOf, but keeps the current facing near the border between two
// octants, so a moving unit does not flicker between them.
int turnFacing(int current, double angle);

enum class SteerDirection { Direct, Up, Right, Down, Left, Tangent1, Tangent2 };
const char* steerDirectionName(SteerDirection direction);

struct CornerTangent {
  SteerDirection direction;
  Vec2 unit;
  Vec2 corner;
  Obstacle obstacle;
};

std::vector<SteerDirection> obstacleDirections(Vec2 position, const Rect& obstacle);
std::vector<CornerTangent> cornerTangents(Vec2 position, double radius, const Obstacle& obstacle);
std::optional<Rect> firstSteeringWall(const ObstacleSource& walls, Vec2 from, Vec2 to,
                                      double radius);

enum class SteerState { Ready, Moving, Blocked, Stopped, Arrived };

// Moves a circular unit towards a target with local avoidance only. Each tick
// sweeps at most one candidate, and never increases the distance to the target.
class SteeringAgent {
 public:
  struct Probe {
    SteerDirection direction;
    double bearing;
    Vec2 from, to;
    bool allowed;
    double probeLength, before, after;
  };

  SteeringAgent(const ObstacleSource& walls, Vec2 start, Vec2 target);

  void tick(double dt);
  void setTarget(Vec2 target);  // Restarts steering when the target changes.
  bool place(Vec2 position);    // Fails when the position is blocked.
  void resetState();
  void invalidate();

  Vec2 position;
  Vec2 target;  // May be assigned directly to follow a moving target.
  double radius = 11;
  double speed = 150;
  double lookahead = 35;
  double arrivalRadius = 0.05;
  std::function<std::optional<Obstacle>(Vec2 from, Vec2 to)> dynamicBlocker;
  bool trackTrail = false;

  SteerState state() const { return state_; }
  std::optional<double> heading() const { return heading_; }
  const std::optional<Probe>& lastProbe() const { return last_; }
  const std::optional<Obstacle>& blocker() const { return blocker_; }
  const std::vector<Vec2>& trail() const { return trail_; }
  void clearTrail() { trail_.assign(1, position); }
  int checks() const { return checks_; }
  int moves() const { return moves_; }

 private:
  // Identifies a candidate, so a rejected one is not tried again this round.
  struct Key {
    SteerDirection direction;
    bool isUnit = false;
    int id = 0;
    Vec2 corner;
    bool shortPass = false;
    friend bool operator==(const Key&, const Key&) = default;
  };
  struct Candidate {
    Key key;
    Vec2 unit, next;
    double bearing, distance, probeLength, length;
    std::optional<CornerTangent> tangent;
  };

  std::optional<Candidate> makeCandidate(SteerDirection direction, const CornerTangent* tangent,
                                         double step, double horizon, bool shortPass) const;
  std::vector<Candidate> candidates(double step, double horizon, bool shortPass) const;
  bool wasTried(const Key& key) const;
  void rememberBlocker(const Obstacle& obstacle);

  const ObstacleSource* walls_;
  SteerState state_ = SteerState::Ready;
  std::optional<double> heading_;
  std::optional<SteerDirection> headingAxis_;
  std::optional<CornerTangent> headingCorner_;
  double goalCheckTravel_ = std::numeric_limits<double>::infinity();
  double retry_ = 0;
  bool retrying_ = false;
  Vec2 goalSample_, plateauGoal_;
  std::vector<Vec2> neutralTrail_, trail_;
  std::vector<Key> tried_;
  std::vector<std::vector<SteerDirection>> pairs_;
  std::vector<Obstacle> tangentObstacles_;
  std::optional<Obstacle> blocker_;
  std::optional<Probe> last_;
  int checks_ = 0, moves_ = 0;
};

}  // namespace nv
