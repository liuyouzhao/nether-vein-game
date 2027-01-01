// Equipment slots, their Layers, and the kinds of equipment. All of it is data:
// new equipment is a new entry in data/paper-doll/equipment.json, and no code.
#pragma once
#include <map>
#include <optional>
#include <set>
#include <string>
#include <vector>

#include "rendering-layer/paper-doll/json.h"
#include "rendering-layer/paper-doll/names.h"
#include "rendering-layer/paper-doll/tint.h"

namespace nv::paperdoll {

// Ids can be looked up without making a std::string first.
template <class T>
using ById = std::map<std::string, T, std::less<>>;

// One more picture of an item, with a colour of its own.
struct ExtraImage {
  std::string art;
  std::string name;
  std::optional<Tint> tint;  // The usual one. Without it, it has the colour of the item.
  bool fixed = false;        // Its colours never change.
  bool stone = false;        // A crystal, a gem, ice or a bottle of glass. What it mirrors stays white.
  bool aboveCloak = false;   // Shoulder plates, which lie on a cloak.
  bool aboveHair = false;    // The horns of a mask.
};

// What happens to shoulder plates with a cloak or robe.
enum class ShoulderPlates { Above, Below, Hidden };

struct EquipmentKind {
  std::string id;
  std::string name;
  std::string art;  // The name of its picture. Nearly always the id.
  std::vector<Slot> slots;
  Layer layer = Layer::Shirt;
  bool hideLowerLayers = false;        // Hides every inner Layer of the same slot.
  std::optional<BodyType> bodyType;    // Only this one can wear it.
  std::vector<ExtraImage> extraImages;
  std::optional<double> opacity;       // For thin cloth that shows the skin below it.
  std::vector<std::string> fits;       // A decoration or a gem is only used with one of these.
  Table<Hand, std::string> like;       // The item that it is held like in each hand. Nothing: in its own way.
  std::string shape;                   // "upright" or "wide", when a robe covers it in another way.
  bool fixed = false;
  bool stone = false;
  bool showsEmblem = false;
  bool coversBody = true;              // False for something on the back that leaves hips and hands free.
  ShoulderPlates shoulderPlates = ShoulderPlates::Above;

  bool isFor(Slot slot) const;
  bool isFor(BodyType type) const { return !bodyType || *bodyType == type; }
  bool fitsWith(std::string_view other) const;
  const std::string& heldLike(Hand hand) const { return like[hand].empty() ? id : like[hand]; }
};

class Equipment {
 public:
  explicit Equipment(const Json& data);

  // From the inside to the outside.
  const std::vector<Layer>& layersOf(Slot slot) const { return layers_[slot]; }
  // In the order of the data. So lists for a player have this order, too.
  const std::vector<EquipmentKind>& all() const { return kinds_; }
  const EquipmentKind* find(std::string_view id) const;
  const EquipmentKind& operator[](std::string_view id) const;  // Throws when there is no such equipment.
  // Whether the colours of a picture never change.
  bool isFixed(std::string_view art) const { return fixed_.contains(art); }
  // Whether a picture is a crystal, a gem, ice or a bottle of glass.
  bool isStone(std::string_view art) const { return stones_.contains(art); }

 private:
  Table<Slot, std::vector<Layer>> layers_;
  std::vector<EquipmentKind> kinds_;
  ById<std::size_t> places_;
  std::set<std::string, std::less<>> fixed_, stones_;
};

}  // namespace nv::paperdoll
