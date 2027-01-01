// Pictures in memory, and how they are tinted and put on each other. Everything
// here works on single pixels, needs no window, and has nothing to do with characters.
#pragma once
#include <cstdint>
#include <vector>

#include "rendering-layer/paper-doll/tint.h"

namespace nv::paperdoll {

// The colours are already multiplied by alpha, so that pictures can be put on
// each other and made smaller without dark edges.
struct Pixel {
  std::uint8_t r = 0, g = 0, b = 0, a = 0;
  friend bool operator==(const Pixel&, const Pixel&) = default;
};

struct Picture {
  int width = 0, height = 0;
  std::vector<Pixel> pixels;  // Row by row.

  Picture() = default;
  Picture(int w, int h) : width(w), height(h), pixels(static_cast<std::size_t>(w) * static_cast<std::size_t>(h)) {}

  // From bytes of red, green, blue and alpha whose colours are not multiplied by alpha.
  static Picture fromStraight(int width, int height, const std::uint8_t* rgba);

  Pixel* row(int y) { return pixels.data() + static_cast<std::ptrdiff_t>(y) * width; }
  const Pixel* row(int y) const { return pixels.data() + static_cast<std::ptrdiff_t>(y) * width; }
  std::size_t bytes() const { return pixels.size() * sizeof(Pixel); }

  // A part of this picture. It must be inside.
  Picture part(int x, int y, int w, int h) const;
  // Puts a picture on this one, with its upper left corner at x, y. What is outside is cut off.
  void put(const Picture& top, int x, int y, double opacity = 1);
};

// What a colour is multiplied with, from 0 to 255 for each part.
struct Factor {
  int r = 255, g = 255, b = 255;
};
// Turns the light colour that something was painted in into the wanted one.
Factor factorFor(Tint wanted, Tint painted);
void multiply(Picture& picture, const Factor& factor);
// For a crystal or a gem. What is darker than the grey that it was painted in gets the tint, and what is
// brighter is on its way from the tint to white. So its glints are white in every tint.
void tintStone(Picture& picture, Tint wanted, Tint painted);

}  // namespace nv::paperdoll
