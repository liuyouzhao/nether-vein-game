// Paper Doll. Decides which Layers of a character are visible. It never draws
// anything itself: compose() returns a description of the figure for the render
// system. See docs/modules/rendering-layer/paper-doll.md
#pragma once
#include <map>
#include <optional>
#include <string>
#include <vector>

#include "rendering-layer/paper-doll/figure.h"

namespace nv::paperdoll {

// The colours of the extra images of an item, by the name of their art.
using ExtraTints = ById<Tint>;

struct Body {
  BodyType type = BodyType::Male;
  std::string build = "standard";
  std::string face = "face-1";
  Tint skin;
  std::optional<Tint> underwear;  // Without it, it stays light.
};

struct WornItem {
  const EquipmentKind* kind = nullptr;
  std::optional<Tint> tint;
  ExtraTints extraTints;  // Without an entry, an image has its usual colour.
  bool off = false;       // Drawn as if it was not worn.
};

// A worn item, and the item whose hide_lower_layers hides it.
struct DollLayer {
  Slot slot;
  const WornItem* item;
  const EquipmentKind* hiddenBy = nullptr;

  bool isVisible() const { return !item->off && !hiddenBy; }
};

class PaperDoll {
 public:
  PaperDoll(const Equipment& equipment, Body body) : equipment_(&equipment), body_(std::move(body)) {}

  // Puts an item on its Layer and replaces what was there. Throws when the item does not fit.
  PaperDoll& wear(Slot slot, std::string_view id, std::optional<Tint> tint = {}, ExtraTints extraTints = {});
  void remove(Slot slot, Layer layer) { worn_[slot].erase(layer); }
  // An item that is switched off hides nothing either.
  void setShown(Slot slot, Layer layer, bool shown) { worn_[slot].at(layer).off = !shown; }
  const WornItem* worn(Slot slot, Layer layer) const;

  const Body& body() const { return body_; }
  // The emblem of the Party. It is only on some cloaks.
  std::optional<Tint> emblem;

  // Everything worn, from the inside to the outside of each slot.
  std::vector<DollLayer> layers() const;

 private:
  const Equipment* equipment_;
  Body body_;
  Table<Slot, std::map<Layer, WornItem>> worn_;
};

// A moment of an Animation.
struct Moment {
  Facing facing = Facing::South;
  Animation animation = Animation::IdlePeace;
  int frame = 0;
};

// The figure names every visible Layer, but not how it looks.
Figure compose(const PaperDoll& doll, const Moment& moment, Vec2 at = {}, double scale = 1);

}  // namespace nv::paperdoll
