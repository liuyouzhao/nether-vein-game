#include "rendering-layer/map.h"

#include <raylib.h>
#include <rlgl.h>

#include <string>

#include "rendering-layer/canvas.h"

namespace nv {
namespace {

::Color stone(int v) {
  const auto channel = [](int k) { return static_cast<unsigned char>(std::clamp(k, 0, 255)); };
  return {channel(v), channel(v + 3), channel(v + 13), 255};
}

}  // namespace

void DepthQueue::flush() {
  std::stable_sort(items_.begin(), items_.end(), [](const Item& a, const Item& b) { return a.footY < b.footY; });
  for (const auto& i : items_) i.draw();
  items_.clear();
}

void drawWall(Canvas& c, const WallBlock& w) {
  const double x = w.at.x, y = w.at.y, h = w.height;
  const int v = w.shade;
  const ::Color border = hex("#13121e");
  c.cube(x, y, 40, h, stone(v), stone(v - 11), stone(v - 21), border);
  for (int k = 0; k < h; k += 16)
    for (int f : {-1, 1}) {
      const double row = y + 21 - k;
      c.line(hex("#10121ccc"), 1.5, {x, row, x + 40 * f, row - 21});
      const double l = (k / 16) % 2 ? 26 : 12;
      c.line(hex("#13121ecc"), 1.3, {x + l * f, row - 0.53 * l, x + l * f, row - 0.53 * l - 14});
    }
  c.cube(x, y - h + 5, 41, 7, stone(v + 16), stone(v + 4), stone(v - 7), border);
  c.diamond(x, y - h - 2, 35, kNone, hex("#12132177"));
  c.line(hex("#9894ac50"), 1, {x - 33, y - h - 2, x, y - h - 19, x + 33, y - h - 2});
}

void drawSeal(Canvas& c, double x, double y, double r, const char* color) {
  const ::Color col = hex(color);
  for (double d : {1.0, 0.91, 0.64, 0.59}) c.oval(x, y, r * d, r * d * 0.53, kNone, col, d == 1 ? 2 : 1);
  for (int i = 0; i < 16; i++) {
    const double a = i * kTau / 16, m = i % 2 ? 0.73 : 0.65;
    c.line(col, 1.3, {x + r * m * std::cos(a), y + r * m * 0.53 * std::sin(a), x + r * 0.87 * std::cos(a), y + r * 0.87 * 0.53 * std::sin(a)});
  }
  for (int k = 0; k < 2; k++) {
    std::vector<Vec2> star;
    for (int i = 0; i < 8; i++) {
      const double a = i * kTau / 8 + k * 0.7854, reach = r * (i % 2 ? 0.23 : 0.57);
      star.push_back({x + reach * std::cos(a), y + reach * 0.53 * std::sin(a)});
    }
    c.line(col, 1.4, star, true);
  }
}

void drawBanner(Canvas& c, double x, double y) {
  c.line(hex("#211926"), 5, {x, y, x, y - 86});
  c.line(hex("#a88656"), 1, {x - 1, y, x - 1, y - 86});
  c.poly(hex("#ba9558"), {x - 4, y - 82, x, y - 94, x + 4, y - 82});
  c.line(hex("#c09b5a"), 3, {x - 19, y - 77, x + 19, y - 77});
  c.poly(hex("#651d34"), {x - 14, y - 76, x + 14, y - 76, x + 14, y - 23, x, y - 10, x - 14, y - 23}, hex("#bb8655"));
  c.poly(hex("#982e42"), {x - 12, y - 74, x - 4, y - 74, x - 4, y - 21, x - 12, y - 27});
  c.line(hex("#d6ad6b"), 2, {x, y - 65, x, y - 28});
  c.poly(kNone, {x, y - 59, x + 8, y - 49, x, y - 36, x - 8, y - 49}, hex("#d6ad6b"), 1.6);
}

void drawChest(Canvas& c, double x, double y, bool open) {
  const ::Color border = hex("#13121e");
  c.glow(x, y, 57, hex("#ffc9634d"));
  c.cube(x, y, 24, 18, hex("#ba8548"), hex("#95502a"), hex("#5b3427"), border);
  c.cube(x, y - 17, 25, open ? 3 : 12, hex("#d5953d"), hex("#aa6435"), hex("#784328"), hex("#e7b35e"));
  c.line(hex("#efc279"), 4, {x, y + 10, x, y - 9});
  if (!open) c.oval(x, y - 4, 4, 4, hex("#fff0a4"));
}

void drawGate(Canvas& c, double x, double y, const char* color, bool open, double clock) {
  const ::Color col = hex(color), border = hex("#13121e");
  drawSeal(c, x, y, 46, color);
  c.glow(x, y - 30, 88, fade(col, 0.27));
  c.oval(x, y - 35, 26, 37, hex("#100c22ef"), col, 2);
  constexpr double kAlphas[] = {0.4, 0.67, 0.47, 0.27};
  for (int i = 0; i < 4; i++) {
    const double t = std::fmod(clock * 0.6 + i * 0.25, 1);
    c.oval(x, y - 35, 23 * t, 33 * t, kNone, fade(col, kAlphas[i]), 1.3);
  }
  for (int i = 0; i < 9; i++) {
    const double a = i * kPi / 8;
    c.cube(x + 32 * std::cos(a), y - 27 - 39 * std::sin(a), 9, 10, hex("#786981"), hex("#463b57"), hex("#362e47"), border);
  }
  for (int f : {-1, 1}) {
    c.cube(x + f * 32, y, 9, 32, hex("#756575"), hex("#403c53"), hex("#343042"), border);
    c.line(col, 2, {x + f * 32, y - 4, x + f * 32, y - 25});
  }
  if (!open) {
    c.line(col, 3, {x - 14, y - 50, x + 14, y - 22});
    c.line(col, 3, {x + 14, y - 50, x - 14, y - 22});
    return;
  }
  for (int i = 0; i < 13; i++)
    c.oval(x + std::cos(clock * 2 + i * 17) * 21, y - std::fmod(i * 5 + clock * 26, 68), 1.4, 2, hex("#f4defe"));
}

void drawRemains(Canvas& c, double x, double y) {
  c.oval(x, y, 18, 8, hex("#26121c91"));
  c.line(hex("#9a8374"), 2, {x - 9, y - 5, x + 11, y + 2});
  c.line(hex("#857568"), 2, {x - 4, y + 6, x + 9, y - 4});
  c.oval(x - 7, y - 3, 4, 3, hex("#988679"));
}

void MapArt::unload() {
  if (!ground_) return;
  UnloadRenderTexture(*ground_);
  delete ground_;
  ground_ = nullptr;
}

void MapArt::build(const OccupancyGrid& grid, double T, std::uint32_t seed, const std::vector<Seal>& seals, Vec2 entrance) {
  unload();
  frontWalls.clear();
  torches.clear();
  banners.clear();
  std::vector<WallBlock> backWalls;
  const int n = grid.cols;
  origin_ = {n * T + 80, 150};
  const Vec2 hall = IsoView::project(entrance);

  Canvas c;
  const auto cells = [&](bool draw) {
    // The same seed gives the same decorations in both passes.
    SeededRandom random(seed);
    const auto rand = [&] { return random.next(); };
    for (int x = 0; x < n; x++)
      for (int y = 0; y < grid.rows; y++) {
        const Vec2 p = IsoView::project({T * (x + 0.5), T * (y + 0.5)});
        if (grid.blocked(x, y)) {
          bool edge = false;
          for (int i = -1; i <= 1; i++)
            for (int k = -1; k <= 1; k++) edge |= !grid.blocked(x + i, y + k);
          if (!edge) continue;
          const bool back = !grid.blocked(x + 1, y) || !grid.blocked(x, y + 1) || !grid.blocked(x + 1, y + 1);
          const WallBlock w{p, back ? 64.0 : 32.0, static_cast<int>(rand() * 10) + 40};
          const bool farFromHall = distance(p, {hall.x, hall.y + 2}) > 180;
          const bool torch = back && rand() < 0.16 && farFromHall;
          const bool banner = back && rand() < 0.11 && farFromHall;
          if (draw) continue;
          (back ? backWalls : frontWalls).push_back(w);
          if (torch) torches.push_back({p.x, p.y + 9});
          if (banner) banners.push_back({p.x, p.y + 18});
          continue;
        }
        const int v = 55 + static_cast<int>(rand() * 14);
        if (draw) {
          c.diamond(p.x, p.y, 40.8, hex("#1b1a28"));
          c.diamond(p.x, p.y, 39, stone(v - 8));
          c.diamond(p.x, p.y - 1, 38, stone(v));
          c.line(hex("#ffffff21"), 1, {p.x - 37, p.y - 1, p.x, p.y - 21, p.x + 37, p.y - 1});
        }
        for (int i = 0; i < 16; i++) {
          const double a = rand() * 34 - 17, b = rand() * 34 - 17;
          const double rx = rand() * 3 + 0.3, ry = rand() + 0.3;
          const bool dark = rand() > 0.4;
          if (draw) c.oval(p.x + a - b, p.y + (a + b) * 0.53, rx, ry, hex(dark ? "#11112224" : "#bfbacd17"));
        }
        if (rand() < 0.17 && draw)
          c.line(hex("#22202d99"), 1.4, {p.x - 20, p.y - 11, p.x - 7, p.y - 8, p.x - 10, p.y - 2, p.x + 3, p.y + 2, p.x + 6, p.y + 8});
        if (rand() < 0.07 && draw) c.diamond(p.x, p.y, 10, kNone, hex("#d8bd8335"), 1.2);
        if (grid.blocked(x - 1, y) || grid.blocked(x, y - 1) || grid.blocked(x + 1, y) || grid.blocked(x, y + 1)) {
          if (draw) c.diamond(p.x, p.y, 40, hex("#07071936"));
          for (int i = 0; i < 6; i++) {
            const double a = rand() * 31 - 15, b = rand() * 31 - 15, r = rand() * 4 + 1, h = rand() * 3 + 1;
            if (draw) c.cube(p.x + a - b, p.y + (a + b) * 0.53, r, h, hex("#565461"), hex("#393445"), hex("#292635"), hex("#13121e"));
          }
        }
      }
  };
  cells(false);
  const auto byDepth = [](const WallBlock& a, const WallBlock& b) { return a.at.y < b.at.y; };
  std::stable_sort(backWalls.begin(), backWalls.end(), byDepth);
  std::stable_sort(frontWalls.begin(), frontWalls.end(), byDepth);
  for (double x : {-120.0, 120.0}) torches.push_back({hall.x + x, hall.y - 49});
  for (double x : {-164.0, 164.0}) banners.push_back({hall.x + x, hall.y - 62});

  ground_ = new RenderTexture(LoadRenderTexture(static_cast<int>(n * T * 2 + 160), static_cast<int>(n * T * 2 * IsoView::kFlatten + 300)));
  SetTextureFilter(ground_->texture, TEXTURE_FILTER_BILINEAR);
  BeginTextureMode(*ground_);
  ClearBackground(BLANK);
  // Keeps the texture opaque where something was drawn.
  rlSetBlendFactorsSeparate(RL_SRC_ALPHA, RL_ONE_MINUS_SRC_ALPHA, RL_ONE, RL_ONE_MINUS_SRC_ALPHA, RL_FUNC_ADD, RL_FUNC_ADD);
  BeginBlendMode(BLEND_CUSTOM_SEPARATE);
  c.translate(origin_.x, origin_.y);
  for (const auto& w : frontWalls)
    c.cube(w.at.x, w.at.y + 106, 40, 106, hex("#242232"), hex("#191825"), hex("#11101d"), hex("#13121e"));
  cells(true);
  for (const auto& s : seals) {
    const Vec2 p = IsoView::project(s.at);
    drawSeal(c, p.x, p.y, s.radius, s.color);
  }
  for (const auto& w : backWalls) drawWall(c, w);
  EndBlendMode();
  EndTextureMode();
}

void MapArt::drawGround(const IsoView& view) const {
  if (!ground_) return;
  const float w = static_cast<float>(ground_->texture.width), h = static_cast<float>(ground_->texture.height);
  const Vec2 corner = (origin_ * -1) - IsoView::project(view.focus);
  const Rectangle target{static_cast<float>(view.width / 2 + corner.x * view.zoom),
                         static_cast<float>(view.height * IsoView::kCentreY + corner.y * view.zoom),
                         static_cast<float>(w * view.zoom), static_cast<float>(h * view.zoom)};
  BeginBlendMode(BLEND_ALPHA_PREMULTIPLY);
  DrawTexturePro(ground_->texture, {0, 0, w, -h}, target, {0, 0}, 0, WHITE);
  EndBlendMode();
}

}  // namespace nv
