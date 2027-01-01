// What a character can look like: the choices for the body, the colours that are
// offered, and the rows of things to wear. Whoever lets somebody dress a
// character asks this. See data/paper-doll/choices.json
#pragma once
#include <string>
#include <utility>
#include <vector>

#include "rendering-layer/paper-doll/equipment.h"

namespace nv::paperdoll {

struct Choice {
  std::string id, name;
};
using ChoiceList = std::vector<Choice>;  // In the order in which a player sees them.

struct NamedTint {
  Tint tint;
  std::string name;
};
using Palette = std::vector<NamedTint>;

// One Layer of a slot that somebody can put something on.
struct WearRow {
  Slot slot;
  Layer layer;
  std::string name;

  std::string key() const { return std::string(idOf(slot)) + "-" + std::string(idOf(layer)); }
};

// The weapons of one group are held like one of these.
struct HeldGroup {
  std::string name;
  std::vector<std::string> kinds;
};

class Choices {
 public:
  explicit Choices(const Json& data);

  ChoiceList faces, beards;
  Table<BodyType, ChoiceList> builds, hairstyles;
  Palette skins, hairColours, underwear, emblemColours, allTints;
  std::vector<WearRow> rows;
  std::vector<HeldGroup> heldGroups;

  const Palette& paletteOf(const EquipmentKind& kind) const;
  // The colour that an item has until somebody chooses another one.
  Tint usualTint(const EquipmentKind& kind) const;

 private:
  struct Colours {
    Tint usual;
    std::string palette;
  };
  ById<Palette> palettes_;
  ById<Colours> colours_;  // For every equipment.
};

// The name of a choice, or nothing when it does not exist.
const Choice* findChoice(const ChoiceList& list, std::string_view id);

}  // namespace nv::paperdoll
