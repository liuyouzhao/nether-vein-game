#include "rendering-layer/paper-doll/draw-order.h"

#include <algorithm>
#include <cmath>
#include <numbers>
#include <stdexcept>

namespace nv::paperdoll {
namespace {

template <class E>
std::vector<E> readList(const Json& data) {
  std::vector<E> out;
  for (const std::string& id : data.texts()) out.push_back(fromId<E>(id));
  return out;
}

// A word for all frames, or one letter for each frame.
std::uint32_t readFrames(const std::string& text) {
  if (text == "all" || text == "below") return ~0u;
  if (text == "none" || text == "above") return 0;
  std::uint32_t frames = 0;
  for (std::size_t i = 0; i < text.size(); i++) {
    // "b" below the cloak, "c" covered by the robe, "h" before the thing at the waist. "a" and "-" mean that it is not so.
    if (std::string_view("bch").find(text[i]) != std::string_view::npos) frames |= 1u << i;
    else if (text[i] != 'a' && text[i] != '-') throw std::runtime_error("Unknown letter for a frame: " + text);
  }
  return frames;
}

}  // namespace

DrawOrder::FacingSet DrawOrder::readFacings(const Json& data) {
  FacingSet set = 0;
  for (const Json& facing : data.array()) set |= static_cast<FacingSet>(1 << facing.integer());
  return set;
}

DrawOrder::FrameRules DrawOrder::readFrameRules(const Json& data) {
  FrameRules rules;
  for (const auto& [animation, facings] : data.object())
    for (const auto& [facing, frames] : facings.object())
      rules[fromId<Animation>(animation)][fromId<Facing>(facing)] = readFrames(frames.text());
  return rules;
}

DrawOrder::DrawOrder(const Json& data) {
  for (const Position position : {Position::Standing, Position::OnItsBack, Position::OnItsFront}) {
    const Json& from = data.at(idOf(position));
    Orders& to = orders_[position];
    for (std::size_t f = 0; f < kCount<Facing>; f++) {
      to.steps[static_cast<Facing>(f)] = readList<DrawStep>(from.at("steps").array().at(f));
      to.behind[static_cast<Facing>(f)] = readList<BehindPart>(from.at("behind").array().at(f));
    }
    to.onlyHairBehind = readFacings(from.at("onlyHairBehind"));
    to.hiddenByCloak = readFacings(from.at("hiddenByCloak"));
    to.waistInCloak = readFacings(from.at("waistInCloak"));
    to.heldHoleBehindCloak = readFacings(from.at("heldHoleBehindCloak"));
  }
  for (const Hand hand : kHands) {
    belowCloak_[hand] = readFacings(data.at("heldBelowCloak").at(idOf(hand)));
    beforeWaist_[hand] = readFacings(data.at("heldBeforeWaist").at(idOf(hand)));
    belowCloakInAnimation_[hand] = readFrameRules(data.at("heldInAnimation").at(idOf(hand)));
    for (const auto& [kind, rules] : data.at("heldInRobe").at(idOf(hand)).object()) coveredByRobe_[hand][kind] = readFrameRules(rules);
  }
  backBeforeWaist_ = readFrameRules(data.at("heldBackBeforeWaist"));
  for (const auto& [shape, rules] : data.at("shapeInRobe").object()) shapeCoveredByRobe_[shape] = readFrameRules(rules);
}

std::optional<bool> DrawOrder::lookUp(const FrameRules& rules, const DrawContext& context) {
  const auto& frames = rules[context.animation][context.facing];
  if (!frames) return std::nullopt;
  return (*frames >> context.frame & 1) != 0;
}

std::optional<bool> DrawOrder::lookUp(const ById<FrameRules>& rules, std::string_view key, const DrawContext& context) {
  const auto found = rules.find(key);
  return found == rules.end() ? std::nullopt : lookUp(found->second, context);
}

DrawOrder::Place DrawOrder::placeOf(const DrawContext& context) {
  constexpr double kLying = 0.8, kOneFacing = std::numbers::pi / 4;
  const auto [fall, turned] = context.stance;
  const Position position = fall > kLying ? Position::OnItsBack : fall < -kLying ? Position::OnItsFront : Position::Standing;
  const int turn = static_cast<int>(std::floor(turned / kOneFacing + 0.5)), count = static_cast<int>(kCount<Facing>);
  return {position, static_cast<Facing>((static_cast<int>(context.facing) + turn + count) % count)};
}

std::vector<DrawStep> DrawOrder::steps(const DrawContext& context) const {
  const Place place = placeOf(context);
  const Orders& orders = ordersOf(place);
  std::vector<DrawStep> order = orders.steps[place.body];
  if (!context.cloak) return order;

  if (has(orders.hiddenByCloak, place.body)) std::erase(order, DrawStep::Waist);
  // What the cloak covers moves to the place just before it. A thing at the waist moves into it: behind its outer side.
  const bool inside = waistInCloak(context);
  const auto isCovered = [&](DrawStep step) {
    return (step == DrawStep::MainHand && heldBelowCloak(Hand::Main, context)) || (step == DrawStep::OffHand && heldBelowCloak(Hand::Off, context));
  };
  std::vector<DrawStep> out;
  for (const DrawStep step : order) {
    if (step == DrawStep::Cloak) {
      std::copy_if(order.begin(), order.end(), std::back_inserter(out), isCovered);
      out.push_back(step);
      if (inside) out.insert(out.end(), {DrawStep::Waist, DrawStep::CloakOver});
    } else if (!isCovered(step) && !(inside && step == DrawStep::Waist)) {
      out.push_back(step);
    }
  }
  return out;
}

std::vector<BehindPart> DrawOrder::behind(const DrawContext& context) const {
  const Place place = placeOf(context);
  std::vector<BehindPart> covered, others;
  for (const Hand hand : kHands) (heldBelowCloak(hand, context) ? covered : others).push_back(behindPartOf(hand));
  std::vector<BehindPart> out = covered;
  const auto& middle = ordersOf(place).behind[place.body];
  out.insert(out.end(), middle.begin(), middle.end());
  out.insert(out.end(), others.begin(), others.end());
  return out;
}

bool DrawOrder::heldBelowCloak(Hand hand, const DrawContext& context) const {
  // The most special rule counts. First the shape of an item in the Off hand, then its kind, then the Animation.
  if (context.robe) {
    const std::string& kind = context.held[hand];
    if (hand == Hand::Off)
      if (const auto covered = lookUp(shapeCoveredByRobe_, context.offHandShape.empty() ? kind : context.offHandShape, context)) return *covered;
    // A wand is held like a sword.
    if (lookUp(coveredByRobe_[hand], kind == "wand" ? "sword" : kind, context).value_or(false)) return true;
  }
  if (const auto below = lookUp(belowCloakInAnimation_[hand], context)) return *below;
  return has(belowCloak_[hand], placeOf(context).body);
}

bool DrawOrder::heldBeforeWaist(Hand hand, const DrawContext& context) const { return has(beforeWaist_[hand], placeOf(context).body); }

bool DrawOrder::heldBackBeforeWaist(const DrawContext& context) const { return lookUp(backBeforeWaist_, context).value_or(false); }

bool DrawOrder::onlyHairBehind(const DrawContext& context) const {
  const Place place = placeOf(context);
  return has(ordersOf(place).onlyHairBehind, place.body);
}

bool DrawOrder::waistInCloak(const DrawContext& context) const {
  const Place place = placeOf(context);
  return has(ordersOf(place).waistInCloak, place.body);
}

bool DrawOrder::heldHoleBehindCloak(const DrawContext& context) const {
  const Place place = placeOf(context);
  return has(ordersOf(place).heldHoleBehindCloak, place.body);
}

}  // namespace nv::paperdoll
