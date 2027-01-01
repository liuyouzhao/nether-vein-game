#include "rendering-layer/paper-doll/holes.h"

#include <algorithm>

namespace nv::paperdoll {
namespace {

// Pixels of an item that touch each other.
struct Piece {
  std::vector<int> pixels;
  int border = 0;         // How many pixels beside it are not of the item.
  int borderOnCloak = 0;  // How many of these are of the cloak.

  double shareOnCloak() const { return static_cast<double>(borderOnCloak) / std::max(1, border); }
};

Piece pieceFrom(int start, const Mask& item, const Mask& cloak, std::vector<std::uint8_t>& seen) {
  const int width = item.width, count = static_cast<int>(item.on.size());
  Piece piece{{start}, 0, 0};
  seen[static_cast<std::size_t>(start)] = 1;
  for (std::size_t i = 0; i < piece.pixels.size(); i++) {
    const int at = piece.pixels[i], x = at % width;
    for (const int beside : {x > 0 ? at - 1 : -1, x < width - 1 ? at + 1 : -1, at - width, at + width}) {
      if (beside < 0 || beside >= count) continue;
      const auto b = static_cast<std::size_t>(beside);
      if (!item.on[b]) {
        piece.border++;
        piece.borderOnCloak += cloak.on[b];
      } else if (!seen[b]) {
        seen[b] = 1;
        piece.pixels.push_back(beside);
      }
    }
  }
  return piece;
}

}  // namespace

bool Mask::isEmpty() const { return std::find(on.begin(), on.end(), 1) == on.end(); }

void Mask::add(const Mask& other) {
  for (std::size_t i = 0; i < on.size(); i++) on[i] |= other.on[i];
}

void Mask::remove(const Mask& other) {
  for (std::size_t i = 0; i < on.size(); i++) on[i] &= !other.on[i];
}

Mask waistHole(const Mask& thing, const Mask& cloak, const Mask& wholeRobe) {
  constexpr int kFewPixels = 2;  // So little cloth does not count.
  Mask hole(thing.width, thing.height);
  for (int y = 0; y < thing.height; y++) {
    const auto row = static_cast<std::size_t>(y) * static_cast<std::size_t>(thing.width);
    int edge = -1;  // The last pixel of the robe in this row.
    for (int x = 0; x < thing.width; x++)
      if (wholeRobe.on[row + static_cast<std::size_t>(x)]) edge = x;
    int covered = 0;
    for (int x = 0; x < thing.width; x++) {
      const std::size_t at = row + static_cast<std::size_t>(x);
      if (cloak.on[at]) covered++;
      else if (thing.on[at]) hole.on[at] = covered > kFewPixels || (edge >= 0 && x > edge);
    }
  }
  return hole;
}

Mask heldHole(const Mask& item, const Mask& cloak, double unit) {
  constexpr double kLargestShare = 0.5, kLargestArea = 12, kInTheMiddle = 0.8;
  std::vector<std::uint8_t> seen(item.on.size());
  std::vector<Piece> pieces;
  std::size_t largest = 0;
  for (std::size_t at = 0; at < item.on.size(); at++) {
    if (!item.on[at] || seen[at]) continue;
    pieces.push_back(pieceFrom(static_cast<int>(at), item, cloak, seen));
    largest = std::max(largest, pieces.back().pixels.size());
  }
  const double limit = std::min(kLargestShare * static_cast<double>(largest), kLargestArea * unit * unit);
  Mask hole(item.width, item.height);
  for (const Piece& piece : pieces)
    if (static_cast<double>(piece.pixels.size()) < limit && piece.shareOnCloak() > kInTheMiddle)
      for (const int at : piece.pixels) hole.on[static_cast<std::size_t>(at)] = 1;
  return hole;
}

}  // namespace nv::paperdoll
