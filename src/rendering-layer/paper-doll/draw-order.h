// The draw order of the sheets: one list of steps for each of the 8 Facings, from
// back to front. All lists and exceptions are data: see data/paper-doll/draw-order.json
// and "Draw order of the sheets" in docs/modules/rendering-layer/paper-doll.md
#pragma once
#include <cstdint>
#include <optional>
#include <string>
#include <vector>

#include "rendering-layer/paper-doll/animations.h"
#include "rendering-layer/paper-doll/equipment.h"

namespace nv::paperdoll {

// A step stands for sheets that always stay together.
enum class DrawStep { Behind, Body, Torso, Belt, Waist, Necklace, Cloak, CloakOver, Head, MainHand, OffHand };
// What is behind the body, in the step Behind.
enum class BehindPart { Cloak, Headgear, Hair, MainHand, OffHand };

// Whether the body stands or lies.
enum class Position { Standing, OnItsBack, OnItsFront };

template <>
inline constexpr std::array<std::string_view, 11> kIds<DrawStep>{"behind", "body", "torso", "belt", "waist", "necklace", "cloak", "cloakOver", "head", "mainHand", "offHand"};
template <>
inline constexpr std::array<std::string_view, 5> kIds<BehindPart>{"cloak", "headgear", "hair", "mainHand", "offHand"};
template <>
inline constexpr std::array<std::string_view, 3> kIds<Position>{"standing", "onItsBack", "onItsFront"};

constexpr DrawStep stepOf(Hand hand) { return hand == Hand::Main ? DrawStep::MainHand : DrawStep::OffHand; }
constexpr BehindPart behindPartOf(Hand hand) { return hand == Hand::Main ? BehindPart::MainHand : BehindPart::OffHand; }

// How the body stands in one frame, in radians. The painters measure this.
struct Stance {
  double fall = 0;    // To its back, or to its front when it is negative.
  double turned = 0;  // To the right, as in Bow Shoot. Then the Facing of the body counts.
};

// Everything that the order depends on.
struct DrawContext {
  Facing facing = Facing::South;
  Animation animation = Animation::IdlePeace;
  int frame = 0;
  Stance stance;
  bool cloak = false;     // A cloak or robe covers the body.
  bool robe = false;      // It is a robe, which goes around the arms.
  HeldKinds held;
  std::string offHandShape;  // See EquipmentKind::shape.
};

class DrawOrder {
 public:
  explicit DrawOrder(const Json& data);

  // From back to front.
  std::vector<DrawStep> steps(const DrawContext& context) const;
  std::vector<BehindPart> behind(const DrawContext& context) const;

  // Whether a helmet that hides the hair before the head shows only the picture of the hair behind the body.
  bool onlyHairBehind(const DrawContext& context) const;
  // Whether the thing at the waist hangs between the inner side of a cloak and its outer side.
  bool waistInCloak(const DrawContext& context) const;
  // Whether what a hand holds comes before the cloak, and is covered by it.
  bool heldBelowCloak(Hand hand, const DrawContext& context) const;
  // Whether what a hand holds is closer than the thing at the waist.
  bool heldBeforeWaist(Hand hand, const DrawContext& context) const;
  // The same for the picture of the left hand behind the body.
  bool heldBackBeforeWaist(const DrawContext& context) const;
  // Whether small pieces of a held item are not drawn behind a cloak.
  bool heldHoleBehindCloak(const DrawContext& context) const;

 private:
  // One bit for each Facing.
  using FacingSet = std::uint8_t;
  // One bit for each frame.
  using FrameSet = std::uint32_t;
  // The frames in which something is so, for some Animations and Facings. Where there is no entry, another rule counts.
  using FrameRules = Table<Animation, Table<Facing, std::optional<FrameSet>>>;

  struct Orders {
    Table<Facing, std::vector<DrawStep>> steps;
    Table<Facing, std::vector<BehindPart>> behind;
    FacingSet onlyHairBehind = 0, hiddenByCloak = 0, waistInCloak = 0, heldHoleBehindCloak = 0;
  };
  struct Place {
    Position position;
    Facing body;  // The Facing of the body, which can be turned.
  };

  static bool has(FacingSet set, Facing facing) { return set >> indexOf(facing) & 1; }
  static FacingSet readFacings(const Json& data);
  static FrameRules readFrameRules(const Json& data);
  static std::optional<bool> lookUp(const FrameRules& rules, const DrawContext& context);
  static std::optional<bool> lookUp(const ById<FrameRules>& rules, std::string_view key, const DrawContext& context);
  static Place placeOf(const DrawContext& context);
  const Orders& ordersOf(const Place& place) const { return orders_[place.position]; }

  Table<Position, Orders> orders_;
  Table<Hand, FacingSet> belowCloak_, beforeWaist_;
  FrameRules backBeforeWaist_;
  Table<Hand, FrameRules> belowCloakInAnimation_;  // "Cloak" in these names is also a robe.
  Table<Hand, ById<FrameRules>> coveredByRobe_;    // For every kind of held item.
  ById<FrameRules> shapeCoveredByRobe_;            // For every shape of an item in the Off hand.
};

}  // namespace nv::paperdoll
