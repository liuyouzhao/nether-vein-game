#include "world-system/movement-collision.h"

namespace nv {
namespace {

constexpr double kInf = std::numeric_limits<double>::infinity();

int sideOf(double v, double min, double max) { return v < min - 1e-8 ? 1 : v > max + 1e-8 ? -1 : 0; }

Vec2 axisVector(SteerDirection d) {
  switch (d) {
    case SteerDirection::Right: return {1, 0};
    case SteerDirection::Left: return {-1, 0};
    case SteerDirection::Down: return {0, 1};
    default: return {0, -1};
  }
}

double axisBearing(SteerDirection d) {
  switch (d) {
    case SteerDirection::Right: return 0;
    case SteerDirection::Left: return kPi;
    case SteerDirection::Down: return kPi / 2;
    default: return -kPi / 2;
  }
}

}  // namespace

bool shouldCollide(const Body& a, const Body& b) {
  return a.id != b.id && !(a.faction == Faction::Ally && b.faction == Faction::Ally);
}

const Body* firstBlockingBody(const Body& unit, Vec2 from, Vec2 to,
                              const std::vector<Body>& others) {
  const Body* best = nullptr;
  double bestGap = kInf;
  for (const Body& o : others) {
    if (!shouldCollide(unit, o)) continue;
    const double r = unit.radius + o.radius + 1;
    const Vec2 a = from - o.position, b = to - o.position;
    const double before = a.x * a.x + a.y * a.y, after = b.x * b.x + b.y * b.y;
    if (before < r * r - 1e-7) {
      const bool separating =
          after > before + 1e-7 && a.x * (to.x - from.x) + a.y * (to.y - from.y) >= -1e-7;
      if (separating) continue;
    } else if (pointSegmentDistance2(o.position, from, to) >= r * r - 1e-7) {
      continue;
    }
    const double gap = std::sqrt(before) - r;
    if (gap < bestGap) {
      bestGap = gap;
      best = &o;
    }
  }
  return best;
}

RectObstacles::RectObstacles(double width, double height, std::vector<Rect> rects)
    : width_(width), height_(height), rects_(std::move(rects)) {}

void RectObstacles::collect(Vec2, Vec2, double, std::vector<Rect>& out) const {
  constexpr double m = 100000;
  out.insert(out.end(), rects_.begin(), rects_.end());
  out.push_back({-m, -m, m, height_ + 2 * m});
  out.push_back({width_, -m, m, height_ + 2 * m});
  out.push_back({0, -m, width_, m});
  out.push_back({0, height_, width_, m});
}

void GridObstacles::collect(Vec2 a, Vec2 b, double r, std::vector<Rect>& out) const {
  const double s = cellSize_;
  for (int y = cellOf(std::min(a.y, b.y) - r, s); y <= cellOf(std::max(a.y, b.y) + r, s); y++)
    for (int x = cellOf(std::min(a.x, b.x) - r, s); x <= cellOf(std::max(a.x, b.x) + r, s); x++)
      if (grid_->blocked(x, y)) out.push_back({x * s, y * s, s, s});
}

bool canMove(const ObstacleSource& walls, Vec2 from, Vec2 to, double radius) {
  std::vector<Rect> rects;
  walls.collect(from, to, radius, rects);
  return std::none_of(rects.begin(), rects.end(), [&](const Rect& o) {
    return segmentRectDistance2(from, to, o) < radius * radius - 1e-8;
  });
}

Obstacle obstacleFromBody(const Body& b) {
  const double r = b.radius + 1;
  return {{b.position.x - r, b.position.y - r, 2 * r, 2 * r}, true, b.position, b.radius, b.id};
}

const char* steerDirectionName(SteerDirection d) {
  constexpr const char* kNames[] = {"direct", "up", "right", "down", "left", "tangent 1", "tangent 2"};
  return kNames[static_cast<int>(d)];
}

// A face yields its two parallel directions. A diagonal position yields the two
// axis directions towards the corner.
std::vector<SteerDirection> obstacleDirections(Vec2 p, const Rect& o) {
  using enum SteerDirection;
  const int sx = sideOf(p.x, o.x, o.x + o.w), sy = sideOf(p.y, o.y, o.y + o.h);
  if (sx && sy) return {sx > 0 ? Right : Left, sy > 0 ? Down : Up};
  if (sx) return {Up, Down};
  if (sy) return {Left, Right};
  return {Right, Down, Left, Up};
}

// Tangents of the convex corner (or unit) expanded by the collision radius.
std::vector<CornerTangent> cornerTangents(Vec2 p, double radius, const Obstacle& o) {
  Vec2 q;
  double clearance = radius;
  if (o.isUnit) {
    q = o.centre;
    clearance = radius + o.radius + 1;
  } else {
    const int sx = -sideOf(p.x, o.rect.x, o.rect.x + o.rect.w);
    const int sy = -sideOf(p.y, o.rect.y, o.rect.y + o.rect.h);
    if (!sx || !sy) return {};
    q = {sx < 0 ? o.rect.x : o.rect.x + o.rect.w, sy < 0 ? o.rect.y : o.rect.y + o.rect.h};
  }
  const Vec2 d = p - q;
  const double L = length(d);
  if (L < 1e-8) return {};
  const double nx = d.x / L, ny = d.y / L;
  // The small outward margin covers floating-point error at contact.
  const double sin = std::min(1.0, (clearance + 1e-4) / L);
  const double cos = std::sqrt(std::max(0.0, 1 - sin * sin));
  std::vector<CornerTangent> out;
  for (int sign : {1, -1})
    out.push_back({sign > 0 ? SteerDirection::Tangent1 : SteerDirection::Tangent2,
                   {-nx * cos - sign * ny * sin, -ny * cos + sign * nx * sin},
                   q,
                   o});
  return out;
}

std::optional<Rect> firstSteeringWall(const ObstacleSource& walls, Vec2 a, Vec2 b, double r) {
  std::vector<Rect> hits;
  walls.collect(a, b, r, hits);
  std::erase_if(hits, [&](const Rect& o) { return segmentRectDistance2(a, b, o) >= r * r - 1e-8; });
  if (hits.empty()) return std::nullopt;
  if (hits.size() == 1) return hits[0];
  const Rect* best = nullptr;
  bool bestAligned = false;
  double bestT = kInf;
  for (const Rect& o : hits) {
    // Refines where this one swept direction first touches the rectangle.
    double lo = 0, hi = 1;
    for (int i = 0; i < 9; i++) {
      const double mid = (lo + hi) * 0.5;
      if (segmentRectDistance2(a, a + (b - a) * mid, o) < r * r - 1e-8) hi = mid;
      else lo = mid;
    }
    const bool aligned =
        (sideOf(a.x, o.x, o.x + o.w) != 0) != (sideOf(a.y, o.y, o.y + o.h) != 0);
    if (hi < bestT - 1.0 / 512 ||
        (std::abs(hi - bestT) <= 1.0 / 512 && aligned && !bestAligned)) {
      best = &o;
      bestAligned = aligned;
      bestT = hi;
    }
  }
  return *best;
}

SteeringAgent::SteeringAgent(const ObstacleSource& walls, Vec2 start, Vec2 goal)
    : position(start), target(goal), walls_(&walls) {
  resetState();
}

void SteeringAgent::resetState() {
  heading_.reset();
  headingAxis_.reset();
  headingCorner_.reset();
  goalCheckTravel_ = kInf;
  checks_ = moves_ = 0;
  last_.reset();
  blocker_.reset();
  trail_.assign(1, position);
  neutralTrail_.clear();
  goalSample_ = plateauGoal_ = target;
  invalidate();
}

void SteeringAgent::invalidate() {
  tried_.clear();
  pairs_.clear();
  tangentObstacles_.clear();
  state_ = SteerState::Ready;
  retry_ = 0;
  retrying_ = false;
}

void SteeringAgent::setTarget(Vec2 goal) {
  if (target == goal) return;
  target = goal;
  resetState();
}

bool SteeringAgent::place(Vec2 p) {
  if (!canMove(*walls_, p, p, radius)) return false;
  position = p;
  resetState();
  return true;
}

bool SteeringAgent::wasTried(const Key& key) const {
  return std::find(tried_.begin(), tried_.end(), key) != tried_.end();
}

std::optional<SteeringAgent::Candidate> SteeringAgent::makeCandidate(
    SteerDirection direction, const CornerTangent* tangent, double step, double horizon,
    bool shortPass) const {
  const Vec2 to = target - position;
  const double d = length(to);
  Candidate c;
  c.key = {direction, false, 0, {}, shortPass};
  if (direction == SteerDirection::Direct) {
    c.bearing = std::atan2(to.y, to.x);
    c.unit = {to.x / d, to.y / d};
  } else if (tangent) {
    c.bearing = std::atan2(tangent->unit.y, tangent->unit.x);
    c.unit = tangent->unit;
    c.tangent = *tangent;
    c.key.isUnit = tangent->obstacle.isUnit;
    if (c.key.isUnit) c.key.id = tangent->obstacle.id;
    else c.key.corner = tangent->corner;
  } else {
    c.bearing = axisBearing(direction);
    c.unit = axisVector(direction);
  }
  const double projection = to.x * c.unit.x + to.y * c.unit.y;
  c.length = step;
  c.next = position + c.unit * c.length;
  c.distance = nv::distance(c.next, target);
  // When a full step overshoots the closest point, stop at that point instead.
  if (c.distance > d + 1e-8 && projection > 1e-6 && projection < c.length) {
    c.length = projection;
    c.next = position + c.unit * c.length;
    c.distance = nv::distance(c.next, target);
  }
  if (!(c.length > 1e-6) || c.distance > d + 1e-8) return std::nullopt;
  if (c.distance >= d - 1e-8)
    for (Vec2 p : neutralTrail_)
      if (nv::distance(c.next, p) < 1e-5) return std::nullopt;
  c.probeLength = shortPass ? c.length : std::max(c.length, std::min(horizon, projection));
  return c;
}

std::vector<SteeringAgent::Candidate> SteeringAgent::candidates(double step, double horizon,
                                                                bool shortPass) const {
  std::vector<Candidate> list;
  const auto add = [&](const std::optional<Candidate>& c) {
    if (!c) return;
    for (const auto& o : list)
      if (std::abs(o.unit.x - c->unit.x) < 1e-8 && std::abs(o.unit.y - c->unit.y) < 1e-8) return;
    list.push_back(*c);
  };
  // Keep a successful detour until the next scheduled straight-line check.
  const bool hold = goalCheckTravel_ < horizon * 0.8;
  if (hold && headingAxis_) add(makeCandidate(*headingAxis_, nullptr, step, horizon, shortPass));
  if (hold && headingCorner_)
    for (const auto& t : cornerTangents(position, radius, headingCorner_->obstacle))
      if (t.direction == headingCorner_->direction)
        add(makeCandidate(t.direction, &t, step, horizon, shortPass));
  add(makeCandidate(SteerDirection::Direct, nullptr, step, horizon, shortPass));

  for (const auto& pair : pairs_) {
    std::vector<Candidate> options;
    for (SteerDirection d : pair)
      if (auto c = makeCandidate(d, nullptr, step, horizon, shortPass)) options.push_back(*c);
    std::stable_sort(options.begin(), options.end(), [&](const Candidate& a, const Candidate& b) {
      if (std::abs(a.distance - b.distance) > 1e-8) return a.distance < b.distance;
      return headingAxis_ && a.key.direction == *headingAxis_ && b.key.direction != *headingAxis_;
    });
    for (const auto& c : options) add(c);
  }
  // Corner tangents are the fallback when the wall directions fail.
  for (const auto& o : tangentObstacles_) {
    std::vector<Candidate> options;
    for (const auto& t : cornerTangents(position, radius, o))
      if (auto c = makeCandidate(t.direction, &t, step, horizon, shortPass)) options.push_back(*c);
    std::stable_sort(options.begin(), options.end(), [](const Candidate& a, const Candidate& b) {
      return a.distance < b.distance;
    });
    for (const auto& c : options) add(c);
  }
  return list;
}

void SteeringAgent::rememberBlocker(const Obstacle& o) {
  blocker_ = o;
  const auto pair = obstacleDirections(position, o.rect);
  if (std::find(pairs_.begin(), pairs_.end(), pair) == pairs_.end()) pairs_.push_back(pair);
  if (cornerTangents(position, radius, o).empty()) return;
  for (auto& known : tangentObstacles_) {
    const bool same = o.isUnit ? known.isUnit && known.id == o.id
                               : !known.isUnit && known.rect == o.rect;
    if (same) {
      known = o;
      return;
    }
  }
  tangentObstacles_.push_back(o);
}

void SteeringAgent::tick(double dt) {
  const double d = nv::distance(target, position);
  if (d <= arrivalRadius) {
    state_ = SteerState::Arrived;
    tried_.clear();
    pairs_.clear();
    tangentObstacles_.clear();
    return;
  }
  const double step = std::min(speed * dt, d);
  if (!(step > 1e-6)) return;
  const double horizon = std::max({step * 2, radius * 1.05, lookahead});
  const double shift = nv::distance(target, goalSample_);
  if (nv::distance(target, plateauGoal_) > 1e-7) {
    neutralTrail_.clear();
    plateauGoal_ = target;
  }
  if (shift > std::max(1.0, step * 0.5) || (shift > 1e-7 && state_ == SteerState::Stopped)) {
    goalSample_ = target;
    invalidate();
    goalCheckTravel_ = kInf;
  }
  if (state_ == SteerState::Stopped && !retrying_) {
    // Static walls cannot change, so only units near moving blockers retry.
    if (!dynamicBlocker) return;
    retry_ -= dt;
    if (retry_ > 0) return;
    tried_.clear();
    pairs_.clear();
    tangentObstacles_.clear();
    goalCheckTravel_ = kInf;
    retrying_ = true;
  }

  const auto full = candidates(step, horizon, false);
  std::optional<Candidate> chosen;
  for (const auto& c : full)
    if (!wasTried(c.key)) {
      chosen = c;
      break;
    }
  if (!chosen) {
    // The long preview can fail although the actual step is still safe.
    for (const auto& c : candidates(step, horizon, true)) {
      Key longKey = c.key;
      longKey.shortPass = false;
      const bool shortened = std::any_of(full.begin(), full.end(), [&](const Candidate& q) {
        return q.key == longKey && q.probeLength > c.length + 1e-8;
      });
      if (shortened && !wasTried(c.key)) {
        chosen = c;
        break;
      }
    }
  }
  if (!chosen) {
    state_ = SteerState::Stopped;
    retry_ = 0.2;
    retrying_ = false;
    return;
  }

  const Candidate& c = *chosen;
  const Vec2 from = position, to = from + c.unit * c.probeLength;
  std::optional<Obstacle> obstacle;
  if (const auto wall = firstSteeringWall(*walls_, from, to, radius)) {
    obstacle.emplace();
    obstacle->rect = *wall;
  } else if (dynamicBlocker) {
    obstacle = dynamicBlocker(from, to);
  }
  checks_++;
  last_ = Probe{c.key.direction, c.bearing, from, to, !obstacle, c.probeLength, d, c.distance};
  if (obstacle) {
    tried_.push_back(c.key);
    rememberBlocker(*obstacle);
    if (state_ != SteerState::Stopped) state_ = SteerState::Blocked;
    return;
  }

  if (c.distance >= d - 1e-8) {
    if (neutralTrail_.empty()) neutralTrail_.push_back(from);
    neutralTrail_.push_back(c.next);
  } else {
    neutralTrail_.clear();
  }
  const bool direct = c.key.direction == SteerDirection::Direct;
  heading_ = c.bearing;
  headingAxis_.reset();
  if (!direct && !c.tangent) headingAxis_ = c.key.direction;
  // A unit may move, so only static corners are kept between ticks.
  headingCorner_.reset();
  if (c.tangent && !c.tangent->obstacle.isUnit) headingCorner_ = c.tangent;
  const bool testedDirect = direct || std::any_of(tried_.begin(), tried_.end(), [](const Key& k) {
                              return k.direction == SteerDirection::Direct;
                            });
  if (testedDirect) goalCheckTravel_ = 0;
  goalCheckTravel_ += c.length;
  position = c.next;
  moves_++;
  if (trackTrail) {
    trail_.push_back(position);
    if (trail_.size() > 3000) trail_.erase(trail_.begin());
  }
  tried_.clear();
  pairs_.clear();
  tangentObstacles_.clear();
  retry_ = 0;
  retrying_ = false;
  if (direct) blocker_.reset();
  state_ = c.distance <= arrivalRadius ? SteerState::Arrived : SteerState::Moving;
}

int facingOf(double angle) {
  const int octant = static_cast<int>(std::floor(angle * 4 / kPi + 0.5));
  return ((octant % kFacingCount) + kFacingCount) % kFacingCount;
}

int turnFacing(int current, double angle) {
  constexpr double kMargin = 0.12;
  const double off = std::abs(std::remainder(angle - current * kPi / 4, kTau));
  return off > kPi / kFacingCount + kMargin ? facingOf(angle) : current;
}

}  // namespace nv
