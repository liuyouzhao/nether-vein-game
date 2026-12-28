// Map rendering. See docs/modules/rendering-layer/map.md
#pragma once
#include <functional>
#include <vector>

#include "world-system/geometry.h"

struct RenderTexture;

namespace nv {

class Canvas;

// Isometric view of the 2D world. Only drawing and mouse picking use it.
struct IsoView {
  static constexpr double kFlatten = 0.53;
  static constexpr double kCentreY = 0.49;

  double width = 1280, height = 720, zoom = 1;
  Vec2 focus;  // World position shown at the centre of the view.

  static Vec2 project(Vec2 p) { return {p.x - p.y, (p.x + p.y) * kFlatten}; }
  Vec2 toScreen(Vec2 world) const {
    const Vec2 d = project(world) - project(focus);
    return {width / 2 + d.x * zoom, height * kCentreY + d.y * zoom};
  }
  Vec2 toWorld(Vec2 screen) const {
    const double a = (screen.x - width / 2) / zoom;
    const double b = (screen.y - height * kCentreY) / zoom / kFlatten;
    return {focus.x + (b + a) / 2, focus.y + (b - a) / 2};
  }
  // Leaves a margin for tall sprites. Takes a projected position.
  bool mayBeVisible(Vec2 projected) const {
    const Vec2 d = projected - project(focus);
    return std::abs(d.x) < width / zoom / 2 + 75 && std::abs(d.y) < height / zoom / 2 + 145;
  }
};

// Draws items from back to front by their ground position.
class DepthQueue {
 public:
  void add(double footY, std::function<void()> draw) { items_.push_back({footY, std::move(draw)}); }
  void flush();

 private:
  struct Item {
    double footY;
    std::function<void()> draw;
  };
  std::vector<Item> items_;
};

struct WallBlock {
  Vec2 at;  // Projected position.
  double height = 0;
  int shade = 0;
};
struct Seal {
  Vec2 at;  // World position.
  double radius = 0;
  const char* color = "";
};

// Floor and back walls are baked into one texture. Front walls are drawn every
// frame, because they can hide units and must fade.
class MapArt {
 public:
  MapArt() = default;
  MapArt(const MapArt&) = delete;
  MapArt& operator=(const MapArt&) = delete;
  ~MapArt() { unload(); }

  void build(const OccupancyGrid& grid, double cellSize, std::uint32_t seed, const std::vector<Seal>& seals, Vec2 entrance);
  void unload();
  void drawGround(const IsoView& view) const;  // In screen space.

  std::vector<WallBlock> frontWalls;
  std::vector<Vec2> torches, banners;  // Projected positions.

 private:
  RenderTexture* ground_ = nullptr;
  Vec2 origin_;
};

inline constexpr double kFadedAlpha = 0.32;
inline constexpr double kTorchHeight = 48;

// Positions are projected.
void drawWall(Canvas& c, const WallBlock& w);
void drawSeal(Canvas& c, double x, double y, double r, const char* color);
void drawBanner(Canvas& c, double x, double y);
void drawChest(Canvas& c, double x, double y, bool open);
void drawGate(Canvas& c, double x, double y, const char* color, bool open, double clock);
void drawRemains(Canvas& c, double x, double y);

}  // namespace nv
