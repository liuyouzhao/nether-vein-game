// Equipment slots, their Layers and the kinds of equipment. Only for the
// picture of a character. See docs/modules/rendering-layer/paper-doll.md
#pragma once
#include <string_view>
#include <vector>

namespace nv {

enum class EquipmentSlot { Head, Torso, Legs, Feet, Back, MainHand, OffHand };
inline constexpr int kSlotCount = 7;

struct SlotInfo {
  const char* name;
  std::vector<const char*> layers;  // From the inside to the outside.
};
const SlotInfo& slotInfo(EquipmentSlot slot);

// Hair is a replaceable part of the body, but it takes part in the head slot.
enum class Equipment {
  ShortHair, LongHair, FullHelmet, WizardHat,
  Shirt, MailShirt, PlateArmour, Robe,
  Shorts, MailLeggings, PlateLeggings,
  Boots, Shoes, Cloak,
  Sword, Rapier, Staff, Shield
};
inline constexpr int kEquipmentCount = 18;

struct EquipmentKind {
  const char* name;
  std::string_view art;  // What the Render adapter draws.
  std::vector<EquipmentSlot> slots;
  int layer;  // Position in the layers of the slot.
  // Belongs to the kind of equipment, so players cannot change it. It hides
  // every inner Layer of the same slot, never another slot or the body.
  bool hideLowerLayers = false;

  bool fits(EquipmentSlot slot) const;
};
const EquipmentKind& equipmentKind(Equipment e);

}  // namespace nv
