// Unit Attributes. See docs/modules/combat-system/unit-attributes.md
#pragma once
#include <cstdint>
#include <optional>
#include <string>

namespace nv {

// Describes who a unit is. The effect of a background is not decided yet.
struct Profile {
  std::string name;
  std::string gender;
  std::string background;
};

struct InternalAttributes {
  int strength = 1;
  int dexterity = 1;
  int intelligence = 1;
};

// One share per Internal Attribute.
struct AttributeWeights {
  double strength = 0;
  double dexterity = 0;
  double intelligence = 0;
  double apply(const InternalAttributes& a) const {
    return a.strength * strength + a.dexterity * dexterity + a.intelligence * intelligence;
  }
};

enum class WeaponType { Sword, Rapier, Staff, Axe };

// The bolt of a staff: magic damage that costs no MP.
struct RangedAttack {
  double magicDamageShare = 0;  // Multiplies the attacker's magic damage.
  double speed = 0;
  double radius = 0;
  double range = 0;
  std::uint32_t color = 0xffffff;
};

struct Weapon {
  std::string name;
  WeaponType type = WeaponType::Sword;
  double minDamage = 0;
  double maxDamage = 0;
  AttributeWeights damageWeights;
  AttributeWeights speedWeights;
  double baseAttackInterval = 1;
  double penetration = 0;  // 0-1
  bool ignoresArmourOnCritical = false;
  double reach = 0;
  std::optional<RangedAttack> ranged;
};

// Bonuses from equipment or buffs. Rates are 0-1, and debuffs are negative.
struct AttributeModifiers {
  double hp = 0, mp = 0, sp = 0;
  double physicalDamage = 0, magicDamage = 0;
  double magicResistance = 0, armour = 0;
  double carryCapacity = 0;
  double dodgeRate = 0, hitRate = 0, criticalRate = 0;

  AttributeModifiers& operator+=(const AttributeModifiers& o);
};

struct DerivedStats {
  double maxHp = 0, maxMp = 0, maxSp = 0;
  double physicalMin = 0, physicalMax = 0;
  double magicDamage = 0;
  double magicResistance = 0, armour = 0;
  double carryCapacity = 0, loadRatio = 0;
  double dodgeRate = 0, hitRate = 0, criticalRate = 0;
  double runSpeed = 0, attackInterval = 1;
};

// Confirmed limits.
inline constexpr double kMaxDodgeRate = 0.67;
inline constexpr double kMaxHitRate = 1.00;
inline constexpr double kMaxCriticalRate = 0.45;
inline constexpr double kDexterityForMaxRates = 180;

// Prototype values from the HTML demo. They are not final balance values.
struct PrototypeTuning {
  double dodgeLoadPenalty = 0.15;
  double baseRunSpeed = 171;
  double runSpeedPerStrength = 0.65;
  double runSpeedPerDexterity = 0.85;
  double runSpeedLoadPenalty = 0.32;
  double attackSpeedScale = 180;
};

DerivedStats deriveStats(const InternalAttributes& attributes, const Weapon& weapon,
                         const AttributeModifiers& equipment, const AttributeModifiers& buffs,
                         double actualWeight, const PrototypeTuning& tuning = {});

// The Main hand is the right one and the Off hand is the left one.
enum class Hand { Main, Off };
// Melee uses the hand with the higher average physical damage.
Hand chooseMeleeHand(const DerivedStats& mainHand, const std::optional<DerivedStats>& offHand);

// Changes per second, except where noted.
struct ResourceRates {
  double spRunCost = 0, spRecovery = 0;
  double fatigueEndsAt = 0;  // Share of the maximum SP.
  double mpRecovery = 0, hpRecovery = 0;
  double hpRecoveryDelay = 0;  // Seconds out of combat.
};

struct Resources {
  double hp = 0, mp = 0, sp = 0;
  bool tired = false;  // Set when SP runs out, until enough has recovered.
  void fill(const DerivedStats& stats);
  void clampTo(const DerivedStats& stats);  // Never refills.
  bool canRun(const DerivedStats& stats, const ResourceRates& rates);
  void updateStamina(bool ran, const DerivedStats& stats, const ResourceRates& rates, double dt);
  void recover(double timeSinceCombat, const DerivedStats& stats, const ResourceRates& rates, double dt);
};

}  // namespace nv
