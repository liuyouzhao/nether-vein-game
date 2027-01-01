#include "rendering-layer/paper-doll/character.h"

#include <fstream>
#include <stdexcept>

namespace nv::paperdoll {
namespace {

constexpr std::string_view kFileKind = "nether-vein-paper-doll", kNone = "none";
constexpr int kVersion = 1;

std::string orNothing(const std::string& id) { return id == kNone ? "" : id; }
std::string orNone(const std::string& id) { return id.empty() ? std::string(kNone) : id; }

std::optional<Tint> readOptionalTint(const Json& data, std::string_view name) {
  const Json* text = data.find(name);
  if (!text || !Tint::isValid(text->text())) return std::nullopt;
  return Tint::parse(text->text());
}

std::vector<std::pair<std::string, Tint>> readTints(const Json* data) {
  std::vector<std::pair<std::string, Tint>> out;
  if (!data) return out;
  for (const auto& [key, tint] : data->object()) out.emplace_back(key, Tint::parse(tint.text()));
  return out;
}

Json writeTints(const std::vector<std::pair<std::string, Tint>>& tints) {
  Json::Object out;
  for (const auto& [key, tint] : tints) out.push_back({key, tint.text()});
  return out;
}

}  // namespace

Character Character::fromJson(const Json& data) {
  if (!data.isObject() || data.textOr("file", "") != kFileKind) throw std::runtime_error("This is not a saved paper doll");
  Character c;
  c.name = data.textOr("name", "");
  c.title = data.textOr("title", "");
  c.type = fromId<BodyType>(data.at("type").text());
  c.build = data.textOr("build", c.build);
  c.face = data.textOr("face", c.face);
  c.hairstyle = orNothing(data.textOr("hairstyle", kNone));
  c.beard = orNothing(data.textOr("beard", kNone));
  c.skin = Tint::parse(data.at("skin").text());
  c.hair = Tint::parse(data.at("hair").text());
  c.underwear = readOptionalTint(data, "underwear");
  c.emblem = readOptionalTint(data, "emblem");
  for (const Hand hand : kHands) c.held[hand] = orNothing(data.textOr(idOf(hand), kNone));
  if (const Json* worn = data.find("worn"))
    for (const auto& [row, id] : worn->object()) c.worn.emplace_back(row, id.text());
  c.tints = readTints(data.find("tints"));
  c.partTints = readTints(data.find("partTints"));
  return c;
}

Json Character::toJson() const {
  Json::Object wornRows;
  for (const auto& [row, id] : worn) wornRows.push_back({row, id});
  const auto optionalTint = [](const std::optional<Tint>& tint) { return tint ? tint->text() : std::string(kNone); };
  return Json::Object{
      {"file", kFileKind},
      {"version", kVersion},
      {"name", name},
      {"title", title},
      {"type", idOf(type)},
      {"build", build},
      {"face", face},
      {"hairstyle", orNone(hairstyle)},
      {"beard", orNone(beard)},
      {"skin", skin.text()},
      {"hair", hair.text()},
      {"underwear", optionalTint(underwear)},
      {"emblem", optionalTint(emblem)},
      {"mainHand", orNone(held[Hand::Main])},
      {"offHand", orNone(held[Hand::Off])},
      {"worn", wornRows},
      {"tints", writeTints(tints)},
      {"partTints", writeTints(partTints)},
  };
}

void Character::save(const std::filesystem::path& file) const {
  std::ofstream out(file, std::ios::binary);
  out << toJson().write();
  if (!out.flush()) throw std::runtime_error("Cannot write " + file.string());
}

const std::string* Character::wornAt(std::string_view row) const { return findEntry(worn, row); }

void Character::wear(const std::string& row, const std::string& id) {
  if (id.empty()) removeEntry(worn, row);
  else setEntry(worn, row, id);
}

Tint Character::tintOf(std::string_view key, const EquipmentKind& kind, const Choices& choices) const {
  const Tint* chosen = findEntry(tints, key);
  return chosen ? *chosen : choices.usualTint(kind);
}

HeldKinds Character::heldKinds(const Equipment& equipment) const {
  HeldKinds kinds;
  for (const Hand hand : kHands)
    if (!held[hand].empty() && held[hand] != "arrow") kinds[hand] = equipment[held[hand]].heldLike(hand);
  return kinds;
}

PaperDoll Character::doll(const Rules& rules) const {
  PaperDoll doll(rules.equipment, {type, build, face, skin, underwear});
  const ExtraTints extraTints(partTints.begin(), partTints.end());
  const auto wear = [&](Slot slot, std::string_view key, const std::string& id) {
    doll.wear(slot, id, tintOf(key, rules.equipment[id], rules.choices), extraTints);
  };
  for (const std::string& id : {hairstyle, beard})
    if (!id.empty()) doll.wear(Slot::Head, id, hair);
  for (const WearRow& row : rules.choices.rows)
    if (const std::string* id = wornAt(row.key())) wear(row.slot, row.key(), *id);
  for (const Hand hand : kHands)
    if (!held[hand].empty()) wear(slotOf(hand), idOf(hand), held[hand]);
  doll.emblem = emblem;
  return doll;
}

}  // namespace nv::paperdoll
