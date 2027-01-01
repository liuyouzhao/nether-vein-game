// Holes that depend on two things that are worn together, so they are made when
// a figure is shown. What a cloak has covered does not come out again behind it.
#pragma once
#include <cstdint>
#include <vector>

namespace nv::paperdoll {

// 1 for every pixel that something has.
struct Mask {
  int width = 0, height = 0;
  std::vector<std::uint8_t> on;

  Mask(int w, int h) : width(w), height(h), on(static_cast<std::size_t>(w) * static_cast<std::size_t>(h)) {}
  bool isEmpty() const;
  void add(const Mask& other);
  void remove(const Mask& other);
};

// For a thing at the waist that hangs inside a cloak. In these Facings the front is on the left. So in every row, nothing
// is drawn to the right of cloak, which is the part of the cloak in front of the thing. wholeRobe goes around the body:
// nothing is drawn beyond its outer edge either. It is empty for a cloak, which only hangs at the back.
Mask waistHole(const Mask& thing, const Mask& cloak, const Mask& wholeRobe);

// For a held item behind a cloak: a small piece in the middle of the cloak, away from the rest of the item, is not drawn.
// unit is one unit of the world in pixels.
Mask heldHole(const Mask& item, const Mask& cloak, double unit);

}  // namespace nv::paperdoll
