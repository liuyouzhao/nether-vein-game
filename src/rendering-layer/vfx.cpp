#include "rendering-layer/vfx.h"

namespace nv {

void drawFireball(Canvas& c, double x, double y) {
  c.glow(x, y, 52, hex("#ff4b12dd"));
  c.oval(x, y, 11, 10, hex("#ff761f"));
  c.oval(x, y, 7, 6, hex("#ffed99"));
}

void drawBolt(Canvas& c, Vec2 at, Vec2 tail, ::Color color) {
  c.line(fade(color, 0.6), 4, {at.x, at.y, tail.x, tail.y});
  c.glow(at.x, at.y, 26, fade(color, 0.73));
  c.oval(at.x, at.y, 5, 5, WHITE, color, 2);
}

void drawLightning(Canvas& c, Vec2 from, Vec2 to, double timeLeft, const std::vector<double>& jitter) {
  std::vector<Vec2> p{from};
  const double parts = static_cast<double>(jitter.size()) + 1;
  for (std::size_t i = 0; i < jitter.size(); i++) {
    const double offset = jitter[i] * 9;
    p.push_back(from + (to - from) * ((i + 1) / parts) + Vec2{offset, offset * 0.6});
  }
  p.push_back(to);
  c.push();
  c.multiplyAlpha(std::min(1.0, timeLeft * 6));
  c.line(hex("#ffd84a77"), 11, p);
  c.line(hex("#fff6c8"), 3.5, p);
  c.pop();
  c.glow(to.x, to.y, 46, hex("#ffe066cc"));
}

void drawWhirlwind(Canvas& c, double x, double y, double radius, double progress) {
  c.push();
  c.translate(x, y);
  c.scale(1, 0.53);
  c.multiplyAlpha(0.9 - progress * 0.6);
  for (int i = 0; i < 2; i++) {
    const double from = progress * 12 + i * 3;
    c.arc({0, 0}, radius * 1.25 * (0.8 + i * 0.2), from, from + 2.6, hex(i ? "#c8ffff" : "#63d8d8"), 6);
  }
  c.pop();
}

void drawFallingParticle(Canvas& c, double x, double y, const Particle& p) {
  c.line(p.color, 2.5,
         {x, y, x - p.velocity.x * 0.027 + p.velocity.y * 0.027, y + (p.fallSpeed > 200 ? -14 : 3)});
}

void drawSlash(Canvas& c, double x, double y, const Slash& s) {
  c.push();
  c.translate(x, y);
  c.scale(1, 0.53);
  c.arc({0, 0}, s.reach * 1.25, s.angle - 0.48, s.angle + 2.05,
        fade(hex(s.fromAlly ? "#fff1ac" : "#ff6552"), s.timeLeft / kSlashTime), 5);
  c.pop();
}

void drawFloatingText(Canvas& c, double x, double y, const FloatingText& t) {
  c.push();
  c.multiplyAlpha(std::min(1.0, t.timeLeft * 4));
  c.text(t.text, x, y - t.height - (kFloatingTextTime - t.timeLeft) * 42 - 10, t.large ? 26 : 17,
         t.color, Align::Centre, true);
  c.pop();
}

void drawBlastWarning(Canvas& c, double x, double y, double progress) {
  c.oval(x, y, 165, 87, hex("#ff282835"), hex("#ff4a39"), 2);
  c.oval(x, y, 165 * progress, 87 * progress, kNone, hex("#ff9565"), 3);
}

}  // namespace nv
