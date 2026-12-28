#include "rendering-layer/lighting.h"

namespace nv {

void drawTorchLight(Canvas& c, double x, double y) { c.glow(x, y, 138, hex("#ff873d40"), 0.71); }

void drawTorch(Canvas& c, double x, double y, double h, double clock) {
  const ::Color border = hex("#13121e");
  c.oval(x, y, 19, 8, hex("#08071377"));
  c.cube(x, y, 13, 7, hex("#7c6b55"), hex("#493930"), hex("#302930"), border);
  c.cube(x, y - 7, 8, h - 16, hex("#827052"), hex("#4a3832"), hex("#251f29"), border);
  c.cube(x, y - h + 9, 15, 9, hex("#ffc45d"), hex("#8b5027"), hex("#643529"), border);
  const double f = std::sin(clock * 12 + x) * 4;
  c.glow(x, y - h - 5, 81, hex("#ff8c2359"));
  c.glow(x, y - h - 6, 39, hex("#ff8629a6"));
  c.poly(hex("#ff8624"), {x - 10, y - h, x - 8, y - h - 15, x - 3, y - h - 9, x + f, y - h - 31, x + 7, y - h - 13,
                          x + 10, y - h - 20, x + 9, y - h, x, y - h + 4});
  c.oval(x, y - h - 5, 5, 10 + f * 0.7, hex("#fff3a7"));
  for (int i = 0; i < 5; i++)
    c.oval(x + std::sin(i * 7 + clock * 3) * 8, y - h - std::fmod(clock * 35 + i * 9, 43), 1, 1.6, hex("#ffc657"));
}

void drawHeroLight(Canvas& c, double x, double y) { c.glow(x, y - 15, 245, hex("#ffd59b2a"), 0.77); }

void drawVignette(Canvas& c, double w, double h) {
  const double x = w / 2, y = h * 0.46;
  const double inner = std::min(w, h) * 0.21, outer = std::hypot(w, h) * 0.54;
  const double middle = inner + (outer - inner) * 0.72;
  c.ring(x, y, inner, hex("#04040b00"), middle, hex("#05040c54"));
  c.ring(x, y, middle, hex("#05040c54"), outer, hex("#04020cdd"));
  c.ring(x, y, outer, hex("#04020cdd"), outer * 1.6, hex("#04020cdd"));
}

void drawDamageFlash(Canvas& c, double w, double h, double strength) {
  if (strength > 0) c.rect({0, 0, w, h}, fade(::Color{140, 0, 10, 255}, strength * 0.6));
}

}  // namespace nv
