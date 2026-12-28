// VFX. See docs/modules/rendering-layer/vfx.md
#pragma once
#include <string>
#include <vector>

#include "rendering-layer/canvas.h"

namespace nv {

struct Particle {
  Vec2 position;
  Vec2 velocity;
  double height = 0;
  double fallSpeed = 0;  // Downwards, in units per second.
  double life = 0;
  double size = 2;
  ::Color color = WHITE;
  int kind = 0;
};

// Reuses particle objects. Removing swaps in the last active one, so it is O(1)
// and the order of active particles is not kept.
class ParticlePool {
 public:
  Particle& spawn(const Particle& p) {
    if (free_.empty()) {
      active_.push_back(p);
    } else {
      active_.push_back(std::move(free_.back()));
      free_.pop_back();
      active_.back() = p;
    }
    return active_.back();
  }
  void remove(std::size_t i) {
    std::swap(active_[i], active_.back());
    free_.push_back(std::move(active_.back()));
    active_.pop_back();
  }
  void clear() {
    while (!active_.empty()) remove(active_.size() - 1);
  }
  std::vector<Particle>& active() { return active_; }
  std::size_t size() const { return active_.size(); }

 private:
  std::vector<Particle> active_, free_;
};

struct Slash {
  Vec2 position;
  double angle = 0, reach = 0, timeLeft = 0;
  bool fromAlly = false;
};
struct FloatingText {
  Vec2 position;
  double height = 0, timeLeft = 0;
  std::string text;
  ::Color color = WHITE;
  bool large = false;
};
struct LightningFlash {
  Vec2 from, to;
  double timeLeft = 0;
};
inline constexpr double kSlashTime = 0.21;
inline constexpr double kLightningTime = 0.26;
inline constexpr double kFloatingTextTime = 0.84;

// Positions are already projected to the isometric view.
void drawFireball(Canvas& c, double x, double y);
// The bolt of a staff. The tail points to where it came from.
void drawBolt(Canvas& c, Vec2 at, Vec2 tail, ::Color color);
// Each jitter value from -1 to 1 moves one joint of the jagged line.
void drawLightning(Canvas& c, Vec2 from, Vec2 to, double timeLeft, const std::vector<double>& jitter);
void drawWhirlwind(Canvas& c, double x, double y, double radius, double progress);
void drawFallingParticle(Canvas& c, double x, double y, const Particle& p);
void drawSlash(Canvas& c, double x, double y, const Slash& s);
void drawFloatingText(Canvas& c, double x, double y, const FloatingText& t);
void drawBlastWarning(Canvas& c, double x, double y, double progress);

}  // namespace nv
