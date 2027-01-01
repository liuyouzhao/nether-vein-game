// One character to draw. The Paper Doll creates it and a Render adapter draws
// it. It names the art of every visible Layer, but not how the art looks.
#pragma once
#include <optional>
#include <string>
#include <vector>

#include "rendering-layer/paper-doll/equipment.h"
#include "world-system/geometry.h"

namespace nv::paperdoll {

// A picture and its colour. Without a tint it stays as it was painted.
struct TintedArt {
  std::string art;
  std::optional<Tint> tint;
};

struct FigureLayer {
  Slot slot = Slot::Head;
  const EquipmentKind* kind = nullptr;
  std::optional<Tint> tint;
  std::vector<TintedArt> extraImages;
};

struct Figure {
  Vec2 at;  // The ground point between the feet.
  double scale = 1;
  Facing facing = Facing::South;
  Animation animation = Animation::IdlePeace;
  int frame = 0;

  BodyType type = BodyType::Male;
  std::string build, face;
  Tint skin;
  std::optional<Tint> underwear;
  std::optional<Tint> emblem;       // Only when something shows it.
  std::vector<FigureLayer> layers;  // The visible ones, from the inside to the outside of each slot.

  // The first Layer of this kind, or nothing.
  const FigureLayer* find(Slot slot, Layer layer) const;
  // A text that is the same for two figures that look the same. It leaves out the place and the scale.
  std::string look() const;
};

}  // namespace nv::paperdoll
