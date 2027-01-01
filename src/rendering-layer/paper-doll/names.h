// The words of the Paper Doll that the code has to know, and their ids in the
// data files. Everything else, such as equipment and art, is only known by its id.
#pragma once
#include <array>
#include <stdexcept>
#include <string>
#include <string_view>

#include "combat-system/unit-attributes.h"

namespace nv::paperdoll {

// As in Movement / Collision.
enum class Facing { SouthEast, South, SouthWest, West, NorthWest, North, NorthEast, East };
enum class BodyType { Male, Female };
enum class Slot { Head, Face, Neck, Torso, Gauntlets, Waist, Legs, Feet, Back, MainHand, OffHand };
enum class Layer {
  Hair, Beard, Headgear, Decoration, Mask, Necklace, Shirt, Mail, Plate, Robe, Gauntlets,
  Belt, Hanging, Stockings, Shorts, Footwear, Cloak, Held, Gem
};
enum class Animation {
  IdlePeace, IdleBattle, IdleBattleTwoHanded, WalkPeace, WalkBattle, WalkBattleTwoHanded, Run,
  MainHandAttack, OffHandAttack, TwoHandedAttack, BowShoot, MagicShoot, Kicking, KickingTwoHanded,
  OffHandParry, DoubleHandParry, ShieldBlock, Dodge, DodgeTwoHanded, Hurt, HurtTwoHanded,
  Falldown, GetUp, Death
};

// The ids of an enum, in its order.
template <class E>
inline constexpr std::array<std::string_view, 0> kIds{};
template <>
inline constexpr std::array<std::string_view, 8> kIds<Facing>{
    "south-east", "south", "south-west", "west", "north-west", "north", "north-east", "east"};
template <>
inline constexpr std::array<std::string_view, 2> kIds<BodyType>{"male", "female"};
template <>
inline constexpr std::array<std::string_view, 2> kIds<Hand>{"mainHand", "offHand"};
template <>
inline constexpr std::array<std::string_view, 11> kIds<Slot>{
    "head", "face", "neck", "torso", "gauntlets", "waist", "legs", "feet", "back", "mainHand", "offHand"};
template <>
inline constexpr std::array<std::string_view, 19> kIds<Layer>{
    "hair", "beard", "headgear", "decoration", "mask", "necklace", "shirt", "mail", "plate", "robe", "gauntlets",
    "belt", "hanging", "stockings", "shorts", "footwear", "cloak", "held", "gem"};
template <>
inline constexpr std::array<std::string_view, 24> kIds<Animation>{
    "idlePeace", "idleBattle", "idleBattleTwoHanded", "walkPeace", "walkBattle", "walkBattleTwoHanded", "run",
    "mainHandAttack", "offHandAttack", "twoHandedAttack", "bowShoot", "magicShoot", "kicking", "kickingTwoHanded",
    "offHandParry", "doubleHandParry", "shieldBlock", "dodge", "dodgeTwoHanded", "hurt", "hurtTwoHanded",
    "falldown", "getUp", "death"};

template <class E>
inline constexpr std::size_t kCount = kIds<E>.size();

template <class E>
constexpr std::size_t indexOf(E value) {
  return static_cast<std::size_t>(value);
}
template <class E>
constexpr std::string_view idOf(E value) {
  return kIds<E>[indexOf(value)];
}
// Throws when there is no such id.
template <class E>
E fromId(std::string_view id) {
  for (std::size_t i = 0; i < kCount<E>; i++)
    if (kIds<E>[i] == id) return static_cast<E>(i);
  throw std::runtime_error("Unknown id: " + std::string(id));
}

// One value for every value of an enum: a table that is indexed with the enum.
template <class E, class T>
class Table {
 public:
  T& operator[](E key) { return values_[indexOf(key)]; }
  const T& operator[](E key) const { return values_[indexOf(key)]; }
  auto begin() const { return values_.begin(); }
  auto end() const { return values_.end(); }

 private:
  std::array<T, kCount<E>> values_{};
};

constexpr Slot slotOf(Hand hand) { return hand == Hand::Main ? Slot::MainHand : Slot::OffHand; }
constexpr Hand otherHand(Hand hand) { return hand == Hand::Main ? Hand::Off : Hand::Main; }
inline constexpr std::array<Hand, 2> kHands{Hand::Main, Hand::Off};

}  // namespace nv::paperdoll
