#include "rendering-layer/paper-doll/equipment.h"

#include <algorithm>

namespace nv::paperdoll {
namespace {

ShoulderPlates readShoulderPlates(const std::string& text) {
  if (text == "below") return ShoulderPlates::Below;
  if (text == "hidden") return ShoulderPlates::Hidden;
  return ShoulderPlates::Above;
}

ExtraImage readImage(const Json& data) {
  ExtraImage image;
  image.art = data.at("art").text();
  image.name = data.at("name").text();
  if (const Json* tint = data.find("tint")) image.tint = Tint::parse(tint->text());
  image.fixed = data.truthOr("fixed", false);
  image.stone = data.truthOr("stone", false);
  image.aboveCloak = data.truthOr("above_cloak", false);
  image.aboveHair = data.truthOr("above_hair", false);
  return image;
}

EquipmentKind readKind(const Json& data) {
  EquipmentKind kind;
  kind.id = data.at("id").text();
  kind.name = data.at("name").text();
  kind.art = data.textOr("art", kind.id);
  for (const std::string& slot : data.at("slots").texts()) kind.slots.push_back(fromId<Slot>(slot));
  kind.layer = fromId<Layer>(data.at("layer").text());
  kind.hideLowerLayers = data.truthOr("hide_lower_layers", false);
  if (const Json* type = data.find("body_type")) kind.bodyType = fromId<BodyType>(type->text());
  if (const Json* images = data.find("extra_images"))
    for (const Json& image : images->array()) kind.extraImages.push_back(readImage(image));
  if (const Json* opacity = data.find("opacity")) kind.opacity = opacity->number();
  if (const Json* fits = data.find("fits")) kind.fits = fits->texts();
  if (const Json* like = data.find("like"))
    for (const Hand hand : kHands) kind.like[hand] = like->textOr(idOf(hand), "");
  kind.shape = data.textOr("shape", "");
  kind.fixed = data.truthOr("fixed", false);
  kind.stone = data.truthOr("stone", false);
  kind.showsEmblem = data.truthOr("shows_emblem", false);
  kind.coversBody = data.truthOr("covers_body", true);
  kind.shoulderPlates = readShoulderPlates(data.textOr("shoulder_plates", "above"));
  return kind;
}

}  // namespace

bool EquipmentKind::isFor(Slot slot) const { return std::find(slots.begin(), slots.end(), slot) != slots.end(); }

bool EquipmentKind::fitsWith(std::string_view other) const { return std::find(fits.begin(), fits.end(), other) != fits.end(); }

Equipment::Equipment(const Json& data) {
  for (const auto& [slot, layers] : data.at("slots").object())
    for (const std::string& layer : layers.texts()) layers_[fromId<Slot>(slot)].push_back(fromId<Layer>(layer));
  for (const Json& item : data.at("equipment").array()) {
    const EquipmentKind& kind = kinds_.emplace_back(readKind(item));
    places_.emplace(kind.id, kinds_.size() - 1);
    if (kind.fixed) fixed_.insert(kind.art);
    if (kind.stone) stones_.insert(kind.art);
    for (const ExtraImage& image : kind.extraImages) {
      if (image.fixed) fixed_.insert(image.art);
      if (image.stone) stones_.insert(image.art);
    }
  }
}

const EquipmentKind* Equipment::find(std::string_view id) const {
  const auto found = places_.find(id);
  return found == places_.end() ? nullptr : &kinds_[found->second];
}

const EquipmentKind& Equipment::operator[](std::string_view id) const {
  if (const EquipmentKind* kind = find(id)) return *kind;
  throw std::runtime_error("Unknown equipment: " + std::string(id));
}

}  // namespace nv::paperdoll
