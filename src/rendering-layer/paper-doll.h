// Paper Doll. See docs/modules/rendering-layer/paper-doll.md
// Decides which Layers of a character are visible and in which order they are
// drawn. It never draws anything itself: compose() describes the figure.
#pragma once
#include <map>

#include "rendering-layer/equipment.h"
#include "rendering-layer/figure.h"

namespace nv {

struct DollLayer {
  EquipmentSlot slot{};
  Equipment item{};
  std::uint32_t tint = 0xffffff;
  bool off = false;                   // Switched off by the player.
  std::optional<Equipment> hiddenBy;  // The outer item that hides this one.
  bool visible() const { return !off && !hiddenBy; }
};

class PaperDoll {
 public:
  explicit PaperDoll(BodyType body = BodyType::Male, std::uint32_t skin = 0xe8b991) : body_(body), skin_(skin) {}

  // Puts an item on its Layer and replaces what was there. Throws
  // std::invalid_argument if the item does not fit the slot.
  PaperDoll& wear(EquipmentSlot slot, Equipment item, std::uint32_t tint = 0xffffff);
  void remove(EquipmentSlot slot, int layer);
  // Switches the picture of a worn item on or off. An item that is off is drawn
  // as if it was not worn, so its hideLowerLayers does not work either.
  void setShown(EquipmentSlot slot, int layer, bool shown);
  std::optional<Equipment> worn(EquipmentSlot slot, int layer) const;

  // Everything worn, from the inside to the outside of each slot.
  std::vector<DollLayer> layers() const;
  BodyType body() const { return body_; }
  std::uint32_t skin() const { return skin_; }

 private:
  struct Item {
    Equipment id;
    std::uint32_t tint;
    bool off = false;
  };
  BodyType body_;
  std::uint32_t skin_;
  std::map<std::pair<EquipmentSlot, int>, Item> items_;  // By slot and Layer.
};

struct FigureState {
  int facing = 1;
  Animation animation = Animation::Idle;
  int frame = 0;
  Vec2 at;
  double scale = 1;
  Hand attackHand = Hand::Main;
};
// Throws std::out_of_range for a Facing or a frame that does not exist.
Figure compose(const PaperDoll& doll, const FigureState& state);

}  // namespace nv
