// Shared 2D geometry for the World System. World units, x right, y down.
#pragma once
#include <algorithm>
#include <cmath>
#include <cstdint>
#include <vector>

namespace nv {

inline constexpr double kPi = 3.14159265358979323846;
inline constexpr double kTau = 2 * kPi;

struct Vec2 {
  double x = 0;
  double y = 0;
  friend Vec2 operator+(Vec2 a, Vec2 b) { return {a.x + b.x, a.y + b.y}; }
  friend Vec2 operator-(Vec2 a, Vec2 b) { return {a.x - b.x, a.y - b.y}; }
  friend Vec2 operator*(Vec2 a, double k) { return {a.x * k, a.y * k}; }
  friend bool operator==(Vec2, Vec2) = default;
};

struct Rect {
  double x = 0, y = 0, w = 0, h = 0;
  friend bool operator==(const Rect&, const Rect&) = default;
};

inline double length(Vec2 a) { return std::hypot(a.x, a.y); }
inline double distance(Vec2 a, Vec2 b) { return std::hypot(a.x - b.x, a.y - b.y); }
inline double angleTo(Vec2 from, Vec2 to) { return std::atan2(to.y - from.y, to.x - from.x); }
inline Vec2 polar(Vec2 origin, double angle, double r) {
  return {origin.x + std::cos(angle) * r, origin.y + std::sin(angle) * r};
}
inline double radians(double degrees) { return degrees * kPi / 180; }

double pointRectDistance2(double x, double y, const Rect& r);
double pointSegmentDistance2(Vec2 p, Vec2 a, Vec2 b);
bool segmentIntersectsRect(Vec2 a, Vec2 b, const Rect& r);
double segmentRectDistance2(Vec2 a, Vec2 b, const Rect& r);

// 0 is walkable and 1 is blocked. Cells outside the grid count as blocked.
struct OccupancyGrid {
  int cols = 0;
  int rows = 0;
  std::vector<std::uint8_t> cells;

  OccupancyGrid() = default;
  OccupancyGrid(int cols_, int rows_, std::uint8_t fill)
      : cols(cols_), rows(rows_), cells(static_cast<std::size_t>(cols_) * rows_, fill) {}
  bool contains(int x, int y) const { return x >= 0 && y >= 0 && x < cols && y < rows; }
  bool blocked(int x, int y) const { return !contains(x, y) || cells[index(x, y)] != 0; }
  void set(int x, int y, std::uint8_t v) {
    if (contains(x, y)) cells[index(x, y)] = v;
  }

 private:
  std::size_t index(int x, int y) const { return static_cast<std::size_t>(y) * cols + x; }
};

inline int cellOf(double v, double cellSize) { return static_cast<int>(std::floor(v / cellSize)); }

// Seeded generator shared with the HTML demos, so a seed gives the same map.
class SeededRandom {
 public:
  explicit SeededRandom(std::uint32_t seed) : state_(seed) {}
  double next() {
    state_ = state_ * 1664525u + 1013904223u;
    return state_ / 4294967296.0;
  }

 private:
  std::uint32_t state_;
};

}  // namespace nv
