#include "rendering-layer/paper-doll.h"

#include <stdexcept>

#include "world-system/movement-collision.h"

namespace nv {
namespace {

HeldPlace heldPlace(Hand hand, int facing) {
  using enum HeldPlace;
  static constexpr HeldPlace main[kFacingCount] = {Front, Front, Front, Arm, Behind, Behind, Front, Front};
  static constexpr HeldPlace off[kFacingCount] = {Front, Front, Front, Front, Front, Behind, Behind, Arm};
  return (hand == Hand::Main ? main : off)[facing];
}

// The slots from back to front. No value stands for the body.
using DrawOrder = std::vector<std::optional<EquipmentSlot>>;

DrawOrder drawOrder(int facing, Animation animation, int frame) {
  using enum EquipmentSlot;
  // The back of the character faces the viewer. A dead one lies on its cloak.
  const bool lying = isLying(animation, frame);
  const bool cloakInFront = facing >= 4 && facing <= 6 && !lying;
  DrawOrder order;
  const auto addHeld = [&](HeldPlace place) {
    if (heldPlace(Hand::Main, facing) == place) order.push_back(MainHand);
    if (heldPlace(Hand::Off, facing) == place) order.push_back(OffHand);
  };
  addHeld(HeldPlace::Behind);
  if (!cloakInFront) order.push_back(Back);
  addHeld(HeldPlace::Arm);
  order.insert(order.end(), {std::nullopt, Legs, Feet, Torso});
  if (cloakInFront) order.push_back(Back);
  order.push_back(Head);
  addHeld(HeldPlace::Front);
  return order;
}

std::optional<Hand> handOf(EquipmentSlot slot) {
  if (slot == EquipmentSlot::MainHand) return Hand::Main;
  if (slot == EquipmentSlot::OffHand) return Hand::Off;
  return std::nullopt;
}

}  // namespace

PaperDoll& PaperDoll::wear(EquipmentSlot slot, Equipment item, std::uint32_t tint) {
  const EquipmentKind& kind = equipmentKind(item);
  if (!kind.fits(slot)) throw std::invalid_argument(std::string(kind.name) + " does not fit the slot " + slotInfo(slot).name);
  items_.insert_or_assign({slot, kind.layer}, Item{item, tint});
  return *this;
}

void PaperDoll::remove(EquipmentSlot slot, int layer) { items_.erase({slot, layer}); }

void PaperDoll::setShown(EquipmentSlot slot, int layer, bool shown) {
  const auto found = items_.find({slot, layer});
  if (found != items_.end()) found->second.off = !shown;
}

std::optional<Equipment> PaperDoll::worn(EquipmentSlot slot, int layer) const {
  const auto found = items_.find({slot, layer});
  if (found == items_.end()) return std::nullopt;
  return found->second.id;
}

std::vector<DollLayer> PaperDoll::layers() const {
  std::vector<DollLayer> out;
  for (const auto& [place, item] : items_) out.push_back({place.first, item.id, item.tint, item.off, std::nullopt});
  // From the outside to the inside, an item can hide what follows in its slot.
  std::optional<Equipment> hiddenBy;
  for (std::size_t i = out.size(); i-- > 0;) {
    if (i + 1 == out.size() || out[i].slot != out[i + 1].slot) hiddenBy.reset();
    out[i].hiddenBy = hiddenBy;
    if (!out[i].off && !hiddenBy && equipmentKind(out[i].item).hideLowerLayers) hiddenBy = out[i].item;
  }
  return out;
}

Figure compose(const PaperDoll& doll, const FigureState& s) {
  if (s.facing < 0 || s.facing >= kFacingCount) throw std::out_of_range("Unknown facing");
  if (s.frame < 0 || s.frame >= kFrameCount) throw std::out_of_range("Unknown frame");
  Figure figure{s.at, s.scale, s.facing, s.animation, s.frame, s.attackHand, doll.body(), {}};
  const auto worn = doll.layers();
  for (const auto& slot : drawOrder(s.facing, s.animation, s.frame)) {
    if (!slot) {
      figure.layers.push_back({kBodyArt, doll.skin(), std::nullopt, HeldPlace::Front});
      continue;
    }
    const auto hand = handOf(*slot);
    for (const DollLayer& l : worn)
      if (l.slot == *slot && l.visible())
        figure.layers.push_back({equipmentKind(l.item).art, l.tint, hand, hand ? heldPlace(*hand, s.facing) : HeldPlace::Front});
  }
  return figure;
}

}  // namespace nv
