#include "rendering-layer/test-characters.h"

namespace nv {
namespace {

PaperDoll knight(std::uint32_t skin, std::uint32_t hair, std::uint32_t tint) {
  using enum EquipmentSlot;
  PaperDoll doll(BodyType::Male, skin);
  doll.wear(Head, Equipment::ShortHair, hair)
      .wear(Head, Equipment::FullHelmet, tint)
      .wear(Torso, Equipment::Shirt, 0xd9cdb4)
      .wear(Torso, Equipment::MailShirt)
      .wear(Torso, Equipment::PlateArmour, tint)
      .wear(Legs, Equipment::Shorts, 0x7b6a55)
      .wear(Legs, Equipment::MailLeggings)
      .wear(Legs, Equipment::PlateLeggings, tint)
      .wear(Feet, Equipment::Boots, 0x5a4034)
      .wear(Back, Equipment::Cloak, tint)
      .wear(MainHand, Equipment::Sword)
      .wear(OffHand, Equipment::Shield, tint);
  return doll;
}

PaperDoll mage() {
  using enum EquipmentSlot;
  PaperDoll doll(BodyType::Female, 0xf0c8a2);
  doll.wear(Head, Equipment::LongHair, 0xb5572f)
      .wear(Head, Equipment::WizardHat, 0x4a3a8c)
      .wear(Torso, Equipment::Shirt, 0xd9cdb4)
      .wear(Torso, Equipment::MailShirt)
      .wear(Torso, Equipment::Robe, 0x4a3a8c)
      .wear(Legs, Equipment::Shorts, 0x7b6a55)
      .wear(Legs, Equipment::MailLeggings)
      .wear(Feet, Equipment::Shoes, 0x6b4630)
      .wear(MainHand, Equipment::Staff, 0x8fd4ff)
      .wear(OffHand, Equipment::Rapier);
  return doll;
}

}  // namespace

PaperDoll createTestCharacter(TestCharacter character) {
  switch (character) {
    case TestCharacter::Hero: return knight(0xe8b991, 0x5b3a26, 0xb03a40);
    case TestCharacter::Warrior: return knight(0xc98f67, 0x2b2226, 0x1f7f8c);
    default: return mage();
  }
}

}  // namespace nv
