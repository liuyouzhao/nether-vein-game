#include "rendering-layer/paper-doll/figure.h"

namespace nv::paperdoll {

const FigureLayer* Figure::find(Slot slot, Layer layer) const {
  for (const FigureLayer& l : layers)
    if (l.slot == slot && l.kind->layer == layer) return &l;
  return nullptr;
}

std::string Figure::look() const {
  std::string out;
  const auto add = [&out](std::string_view part) { (out += part) += ' '; };
  const auto addTint = [&add](const std::optional<Tint>& tint) { add(tint ? tint->text() : "-"); };
  for (const std::string_view part : {idOf(facing), idOf(animation), idOf(type), std::string_view(build), std::string_view(face)}) add(part);
  add(std::to_string(frame));
  addTint(skin);
  addTint(underwear);
  addTint(emblem);
  for (const FigureLayer& layer : layers) {
    add(idOf(layer.slot));
    add(layer.kind->id);
    addTint(layer.tint);
    for (const TintedArt& image : layer.extraImages) addTint(image.tint);
  }
  return out;
}

}  // namespace nv::paperdoll
