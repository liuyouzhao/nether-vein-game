// What weapons and armour are in physical combat. Pure data, without any values of real items.
// See docs/modules/combat-system/physical-combat.md
#pragma once
#include <algorithm>
#include <array>
#include <cstddef>
#include <string>

#include "combat-system/unit-attributes.h"

namespace nv {

enum class BodyPart { Head, Chest, Arms, Legs };
inline constexpr std::size_t kBodyParts = 4;

// Cutting damage and Blunt damage, or one share for each of them.
struct CuttingAndBlunt {
  double cutting = 0;
  double blunt = 0;
};

struct Range {
  double least = 0;
  double most = 0;
  double at(double share) const { return least + (most - least) * share; }
};

// What each point of an attribute adds, and the most that the attribute can add.
struct AttributeBonus {
  AttributeWeights perPoint;
  AttributeWeights limits;
  double of(const InternalAttributes& a) const {
    return std::min(perPoint.strength * a.strength, limits.strength) +
           std::min(perPoint.dexterity * a.dexterity, limits.dexterity) +
           std::min(perPoint.intelligence * a.intelligence, limits.intelligence);
  }
};

// From the outermost to the innermost. This is the order of the Deduction stack.
enum class ArmourKind {
  Shield, Mask, Headgear, Gauntlets, Plate, Mail, Shirt, LegPlate, LegMail, Trousers, Stockings
};

struct ArmourItem {
  std::string id;
  ArmourKind kind = ArmourKind::Shirt;
  std::array<bool, kBodyParts> covers{};
  double weight = 0;
  double mostArmour = 0;
  double armour = 0;             // What is left. The item is broken at 0.
  CuttingAndBlunt normal;        // Shares of the damage that it stops.
  CuttingAndBlunt critical;      // The same against a critical strike.
  CuttingAndBlunt lossRate;      // Armour lost for each point that it stops.

  bool whole() const { return armour > 0; }
  bool protects(BodyPart part) const { return whole() && covers[static_cast<std::size_t>(part)]; }
};

// A shield stops damage only after a block, on every Body part.
struct Shield {
  ArmourItem item;
  double blockRate = 0;
  AttributeBonus blockBonus;
  double blockSpCost = 0;
};

enum class Blow { Light, Medium, Heavy, Shoot, Kick };

// The times come from the Animation, at its normal speed.
struct BlowTime {
  Blow blow = Blow::Light;
  double seconds = 0;
  double hitAt = 0;  // When the weapon lands.
};

struct PhysicalWeapon {
  std::string id;
  Range cutting, blunt;
  double armourBreaking = 0;
  double criticalRate = 0;    // Added to that of the attributes.
  double criticalDamage = 1;  // How many times the damage a critical strike has.
  double bleedingRate = 0;
  double knockdownRate = 0;
  AttributeBonus damageBonus;
  double weight = 0;
  double pause = 1;  // Seconds after a blow.
  AttributeBonus shorterPause;
  double spCost = 0;
  bool shootsArrows = false;
  // Who is strong enough for the weight uses the easy blow.
  BlowTime easyBlow, hardBlow;
};

// Added to the values of a bow.
struct Quiver {
  Range cutting;
  double criticalRate = 0;
  double bleedingRate = 0;
};
PhysicalWeapon withQuiver(PhysicalWeapon bow, const Quiver& quiver);

}  // namespace nv
