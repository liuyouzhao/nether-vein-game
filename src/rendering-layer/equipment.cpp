#include "rendering-layer/equipment.h"

#include <algorithm>

namespace nv {

const SlotInfo& slotInfo(EquipmentSlot slot) {
  static const SlotInfo info[kSlotCount] = {
      {"Head", {"hair", "headgear"}},
      {"Torso", {"shirt", "mail", "plate", "robe"}},
      {"Legs", {"shorts", "mail", "plate"}},
      {"Feet", {"footwear"}},
      {"Back", {"cloak"}},
      {"Main hand", {"held"}},
      {"Off hand", {"held"}},
  };
  return info[static_cast<int>(slot)];
}

bool EquipmentKind::fits(EquipmentSlot slot) const { return std::find(slots.begin(), slots.end(), slot) != slots.end(); }

const EquipmentKind& equipmentKind(Equipment e) {
  using enum EquipmentSlot;
  static const EquipmentKind kinds[kEquipmentCount] = {
      {"Short hair", "short-hair", {Head}, 0},
      {"Long hair", "long-hair", {Head}, 0},
      {"Full helmet", "full-helmet", {Head}, 1, true},
      {"Wizard hat", "wizard-hat", {Head}, 1},
      {"Shirt", "shirt", {Torso}, 0},
      {"Mail shirt", "mail-shirt", {Torso}, 1, true},
      {"Plate armour", "plate-armour", {Torso}, 2},
      {"Robe", "robe", {Torso}, 3, true},
      {"Shorts", "shorts", {Legs}, 0},
      {"Mail leggings", "mail-leggings", {Legs}, 1, true},
      {"Plate leggings", "plate-leggings", {Legs}, 2},
      {"Boots", "boots", {Feet}, 0},
      {"Shoes", "shoes", {Feet}, 0},
      {"Cloak", "cloak", {Back}, 0},
      {"Sword", "sword", {MainHand, OffHand}, 0},
      {"Rapier", "rapier", {MainHand, OffHand}, 0},
      {"Staff", "staff", {MainHand}, 0},
      {"Shield", "shield", {OffHand}, 0},
  };
  return kinds[static_cast<int>(e)];
}

}  // namespace nv
