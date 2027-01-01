#include "rendering-layer/paper-doll/paper-doll.h"

#include <algorithm>
#include <stdexcept>

namespace nv::paperdoll {

PaperDoll& PaperDoll::wear(Slot slot, std::string_view id, std::optional<Tint> tint, ExtraTints extraTints) {
  const EquipmentKind& kind = (*equipment_)[id];
  if (!kind.isFor(slot)) throw std::runtime_error(kind.name + " does not fit the slot " + std::string(idOf(slot)));
  if (!kind.isFor(body_.type)) throw std::runtime_error(kind.name + " is only for the body type " + std::string(idOf(*kind.bodyType)));
  worn_[slot][kind.layer] = {&kind, tint, std::move(extraTints), false};
  return *this;
}

const WornItem* PaperDoll::worn(Slot slot, Layer layer) const {
  const auto found = worn_[slot].find(layer);
  return found == worn_[slot].end() ? nullptr : &found->second;
}

std::vector<DollLayer> PaperDoll::layers() const {
  std::vector<DollLayer> out;
  for (std::size_t i = 0; i < kCount<Slot>; i++) {
    const auto slot = static_cast<Slot>(i);
    const std::vector<Layer>& order = equipment_->layersOf(slot);
    // An outer item decides about the inner ones, so this goes from the outside to the inside.
    std::vector<DollLayer> found;
    const EquipmentKind* hiddenBy = nullptr;
    for (auto layer = order.rbegin(); layer != order.rend(); ++layer) {
      const WornItem* item = worn(slot, *layer);
      if (!item) continue;
      found.push_back({slot, item, hiddenBy});
      if (!item->off && !hiddenBy && item->kind->hideLowerLayers) hiddenBy = item->kind;
    }
    out.insert(out.end(), found.rbegin(), found.rend());
  }
  return out;
}

Figure compose(const PaperDoll& doll, const Moment& moment, Vec2 at, double scale) {
  const Body& body = doll.body();
  Figure figure{at, scale, moment.facing, moment.animation, moment.frame, body.type, body.build, body.face, body.skin, body.underwear, {}, {}};
  for (const DollLayer& layer : doll.layers()) {
    if (!layer.isVisible()) continue;
    const auto& [kind, tint, extraTints, off] = *layer.item;
    FigureLayer& made = figure.layers.emplace_back(FigureLayer{layer.slot, kind, tint, {}});
    for (const ExtraImage& image : kind->extraImages) {
      const auto chosen = extraTints.find(image.art);
      made.extraImages.push_back({image.art, chosen != extraTints.end() ? chosen->second : image.tint ? image.tint : tint});
    }
    if (kind->showsEmblem) figure.emblem = doll.emblem;
  }
  return figure;
}

}  // namespace nv::paperdoll
