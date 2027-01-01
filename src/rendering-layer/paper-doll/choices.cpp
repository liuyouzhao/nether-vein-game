#include "rendering-layer/paper-doll/choices.h"

namespace nv::paperdoll {
namespace {

ChoiceList readChoices(const Json& data) {
  ChoiceList out;
  for (const auto& [id, name] : data.object()) out.push_back({id, name.text()});
  return out;
}

Palette readPalette(const Json& data) {
  Palette out;
  for (const auto& [tint, name] : data.object()) out.push_back({Tint::parse(tint), name.text()});
  return out;
}

}  // namespace

Choices::Choices(const Json& data)
    : faces(readChoices(data.at("faces"))),
      beards(readChoices(data.at("beards"))),
      skins(readPalette(data.at("skins"))),
      hairColours(readPalette(data.at("hairColours"))),
      underwear(readPalette(data.at("underwear"))),
      emblemColours(readPalette(data.at("emblemColours"))) {
  for (const BodyType type : {BodyType::Male, BodyType::Female}) {
    builds[type] = readChoices(data.at("builds").at(idOf(type)));
    hairstyles[type] = readChoices(data.at("hairstyles").at(idOf(type)));
  }
  for (const auto& [name, palette] : data.at("palettes").object()) palettes_[name] = readPalette(palette);
  allTints = palettes_.at("all");
  for (const Json& row : data.at("rows").array())
    rows.push_back({fromId<Slot>(row.at("slot").text()), fromId<Layer>(row.at("layer").text()), row.at("name").text()});
  for (const auto& [name, kinds] : data.at("heldGroups").object()) heldGroups.push_back({name, kinds.texts()});
  for (const auto& [id, colours] : data.at("equipment").object())
    colours_[id] = {Tint::parse(colours.at("usual").text()), colours.at("palette").text()};
}

const Palette& Choices::paletteOf(const EquipmentKind& kind) const { return palettes_.at(colours_.at(kind.id).palette); }

Tint Choices::usualTint(const EquipmentKind& kind) const { return colours_.at(kind.id).usual; }

const Choice* findChoice(const ChoiceList& list, std::string_view id) {
  for (const Choice& choice : list)
    if (choice.id == id) return &choice;
  return nullptr;
}

}  // namespace nv::paperdoll
