#include "rendering-layer/paper-doll/picture.h"

#include <algorithm>
#include <array>
#include <cmath>

namespace nv::paperdoll {
namespace {

// a * b / 255, rounded.
std::uint8_t share(int a, int b) { return static_cast<std::uint8_t>((a * b + 127) / 255); }

// The painters make all colours a little grey, so that is done here, too.
std::array<double, 3> greyed(Tint tint) {
  constexpr double kGrey = 0.2;
  const double middle = (tint.r + tint.g + tint.b) / 3.0;
  return {tint.r * (1 - kGrey) + middle * kGrey, tint.g * (1 - kGrey) + middle * kGrey, tint.b * (1 - kGrey) + middle * kGrey};
}

// How solid a half transparent edge counts while it is tinted. See multiply().
int solid(int alpha) {
  static const std::array<int, 256> kSolid = [] {
    constexpr int kTimes = 7;  // As if the picture was put on itself again and again.
    std::array<int, 256> out{};
    for (int a = 0; a < 256; a++) out[static_cast<std::size_t>(a)] = static_cast<int>(std::lround(255 * (1 - std::pow(1 - a / 255.0, kTimes))));
    return out;
  }();
  return kSolid[static_cast<std::size_t>(alpha)];
}

}  // namespace

Picture Picture::fromStraight(int width, int height, const std::uint8_t* rgba) {
  Picture out(width, height);
  for (Pixel& p : out.pixels) {
    p = {share(rgba[0], rgba[3]), share(rgba[1], rgba[3]), share(rgba[2], rgba[3]), rgba[3]};
    rgba += 4;
  }
  return out;
}

Picture Picture::part(int x, int y, int w, int h) const {
  Picture out(w, h);
  for (int line = 0; line < h; line++) std::copy_n(row(y + line) + x, w, out.row(line));
  return out;
}

void Picture::put(const Picture& top, int x, int y, double opacity) {
  const int alpha = static_cast<int>(std::lround(std::clamp(opacity, 0.0, 1.0) * 255));
  const int left = std::max(0, -x), right = std::min(top.width, width - x);
  for (int line = std::max(0, -y); line < std::min(top.height, height - y); line++) {
    const Pixel* from = top.row(line);
    Pixel* to = row(y + line) + x;
    for (int i = left; i < right; i++) {
      Pixel p = from[i];
      if (alpha != 255) p = {share(p.r, alpha), share(p.g, alpha), share(p.b, alpha), share(p.a, alpha)};
      if (p.a == 0) continue;
      const int rest = 255 - p.a;
      Pixel& q = to[i];
      q = rest == 0 ? p
                    : Pixel{static_cast<std::uint8_t>(p.r + share(q.r, rest)), static_cast<std::uint8_t>(p.g + share(q.g, rest)),
                            static_cast<std::uint8_t>(p.b + share(q.b, rest)), static_cast<std::uint8_t>(p.a + share(q.a, rest))};
    }
  }
}

Factor factorFor(Tint wanted, Tint painted) {
  const auto to = greyed(wanted), from = greyed(painted);
  const auto part = [&](std::size_t i) { return std::min(255, static_cast<int>(std::floor(to[i] / from[i] * 255 + 0.5))); };
  return {part(0), part(1), part(2)};
}

void multiply(Picture& picture, const Factor& factor) {
  for (Pixel& p : picture.pixels) {
    if (p.a == 0) continue;
    if (p.a == 255) {
      p = {share(p.r, factor.r), share(p.g, factor.g), share(p.b, factor.b), 255};
      continue;
    }
    // A half transparent edge has too little of its own colour, and the tint would shine through it. So its
    // colour counts as much as if the edge was nearly solid, and only the rest is filled with the tint.
    const int own = solid(p.a);
    const auto part = [&](int colour, int f) {
      const int plain = std::min(own, (colour * own + p.a / 2) / p.a);
      return share(share(f, 255 - own + plain), p.a);
    };
    p = {part(p.r, factor.r), part(p.g, factor.g), part(p.b, factor.b), p.a};
  }
}

void tintStone(Picture& picture, Tint wanted, Tint painted) {
  const int grey = painted.r, rest = 255 - grey;
  for (Pixel& p : picture.pixels) {
    if (p.a == 0) continue;
    const auto part = [&](int colour, int tint) {
      // As if an edge was solid.
      const int plain = std::min(255, (colour * 255 + p.a / 2) / p.a);
      const int inside = share(std::min(255, (plain * 255 + grey / 2) / grey), tint);
      const int glint = std::max(0, 255 - ((255 - plain) * 255 + rest / 2) / rest);
      return share(inside + glint - share(inside, glint), p.a);
    };
    p = {part(p.r, wanted.r), part(p.g, wanted.g), part(p.b, wanted.b), p.a};
  }
}

}  // namespace nv::paperdoll
