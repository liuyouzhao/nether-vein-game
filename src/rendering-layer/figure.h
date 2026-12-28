// One character to draw. The Paper Doll creates it and a Render adapter draws
// it. It names the art of every visible Layer, but not how the art looks.
#pragma once
#include <cstdint>
#include <optional>
#include <string_view>
#include <vector>

#include "combat-system/unit-attributes.h"
#include "rendering-layer/animations.h"
#include "world-system/geometry.h"

namespace nv {

enum class BodyType { Male, Female };

// Where a held item is:
//   Front   in front of the whole character
//   Arm     in front of the arm that holds it, but behind the rest of the
//           character, because this arm is on the far side of the body. The
//           Render adapter must draw this arm first.
//   Behind  behind the whole character
enum class HeldPlace { Front, Arm, Behind };

inline constexpr std::string_view kBodyArt = "body";

struct FigureLayer {
  std::string_view art;
  std::uint32_t tint = 0xffffff;  // 0xRRGGBB
  std::optional<Hand> hand;       // Only for held items, like the place.
  HeldPlace place = HeldPlace::Front;
  friend bool operator==(const FigureLayer&, const FigureLayer&) = default;
};

struct Figure {
  Vec2 at;  // The ground point between the feet.
  double scale = 1;
  int facing = 1;
  Animation animation = Animation::Idle;
  int frame = 0;
  Hand attackHand = Hand::Main;
  BodyType body = BodyType::Male;
  std::vector<FigureLayer> layers;  // From back to front.
  friend bool operator==(const Figure&, const Figure&) = default;
};

}  // namespace nv
