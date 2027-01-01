// A character as it is saved in a file, and how it becomes a Paper Doll. The
// files are the same as those of the HTML Paper Doll Viewer. They only say how a
// character looks, and have no attributes.
#pragma once
#include <filesystem>
#include <string>
#include <vector>

#include "rendering-layer/paper-doll/paper-doll.h"
#include "rendering-layer/paper-doll/rules.h"

namespace nv::paperdoll {

struct Character {
  std::string name, title;
  BodyType type = BodyType::Male;
  std::string build = "standard", face = "face-1";
  std::string hairstyle, beard;  // Nothing: no hair, no beard.
  Tint skin, hair;
  std::optional<Tint> underwear, emblem;
  Table<Hand, std::string> held;                // Nothing: an empty hand.
  std::vector<std::pair<std::string, std::string>> worn;  // The key of a row, and an equipment.
  // Chosen colours, by the key of a row or the id of a hand, and by the art of extra images. The others are the usual ones.
  std::vector<std::pair<std::string, Tint>> tints, partTints;

  static Character fromJson(const Json& data);  // Throws when it is not a saved character.
  static Character load(const std::filesystem::path& file) { return fromJson(Json::load(file)); }
  Json toJson() const;
  void save(const std::filesystem::path& file) const;

  // Nothing when this row is empty.
  const std::string* wornAt(std::string_view row) const;
  void wear(const std::string& row, const std::string& id);  // An empty id takes off what is there.
  // The chosen colour of a row or a hand, or the usual one of this item.
  Tint tintOf(std::string_view key, const EquipmentKind& kind, const Choices& choices) const;

  // For the rules of the Animations. An arrow is no weapon, so a hand with an arrow counts as empty.
  HeldKinds heldKinds(const Equipment& equipment) const;
  PaperDoll doll(const Rules& rules) const;
};

// Finds and changes entries of a list that keeps its order.
template <class T>
T* findEntry(std::vector<std::pair<std::string, T>>& list, std::string_view key) {
  for (auto& [name, value] : list)
    if (name == key) return &value;
  return nullptr;
}
template <class T>
const T* findEntry(const std::vector<std::pair<std::string, T>>& list, std::string_view key) {
  return findEntry(const_cast<std::vector<std::pair<std::string, T>>&>(list), key);
}
template <class T>
void setEntry(std::vector<std::pair<std::string, T>>& list, const std::string& key, T value) {
  if (T* found = findEntry(list, key)) *found = std::move(value);
  else list.emplace_back(key, std::move(value));
}
template <class T>
void removeEntry(std::vector<std::pair<std::string, T>>& list, std::string_view key) {
  std::erase_if(list, [key](const auto& entry) { return entry.first == key; });
}

}  // namespace nv::paperdoll
