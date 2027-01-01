#include "rendering-layer/paper-doll/character-editor.h"

#include <algorithm>

#include "rendering-layer/paper-doll/sheet-list.h"

namespace nv::paperdoll {
namespace {

constexpr int kSize = 180;  // Everything has sheets of this size.
const std::string kGemRow = "mainHand-gem", kDecorationRow = "head-decoration", kHeadgearRow = "head-headgear";

}  // namespace

std::vector<std::string> CharacterEditor::load(Character loaded) {
  std::vector<std::string> lost;
  const Choices& choices = rules_.choices;
  // Uses another value for what does not exist, and remembers its id.
  const auto keep = [&lost](std::string& id, const ChoiceList& list, const std::string& other) {
    if (id.empty() || findChoice(list, id)) return;
    lost.push_back(id);
    id = other;
  };
  keep(loaded.build, choices.builds[loaded.type], "standard");
  keep(loaded.face, choices.faces, "face-1");
  keep(loaded.hairstyle, choices.hairstyles[loaded.type], "");
  keep(loaded.beard, choices.beards, "");
  if (loaded.type == BodyType::Female) loaded.beard.clear();
  character_ = std::move(loaded);

  std::erase_if(character_.worn, [&](const auto& entry) {
    const auto row = std::find_if(choices.rows.begin(), choices.rows.end(), [&](const WearRow& r) { return r.key() == entry.first; });
    if (row != choices.rows.end() && isPossible(row->slot, row->layer, entry.second)) return false;
    lost.push_back(entry.second);
    return true;
  });
  for (const Hand hand : kHands) {
    std::string& held = character_.held[hand];
    if (held.empty() || isPossible(slotOf(hand), Layer::Held, held)) continue;
    lost.push_back(held);
    held.clear();
  }
  dropLooseParts();
  makeHandsFit(Hand::Main);
  return lost;
}

// Men and women have different Builds, Hairstyles and equipment.
void CharacterEditor::setType(BodyType type) {
  Character next = character_;
  next.type = type;
  if (!findChoice(rules_.choices.builds[type], next.build)) next.build = "standard";
  const ChoiceList& hairstyles = rules_.choices.hairstyles[type];
  if (!next.hairstyle.empty() && !findChoice(hairstyles, next.hairstyle)) next.hairstyle = hairstyles.front().id;
  load(std::move(next));
}

void CharacterEditor::wear(const WearRow& row, const std::string& id) {
  const std::string key = row.key();
  character_.wear(key, id);
  removeEntry(character_.tints, key);
  // A decoration or a gem comes with something that it fits.
  if (!id.empty() && (key == kDecorationRow || key == kGemRow)) {
    const EquipmentKind& part = rules_.equipment[id];
    if (key == kGemRow && !part.fitsWith(character_.held[Hand::Main])) return hold(Hand::Main, part.fits.front());
    const std::string* headgear = character_.wornAt(kHeadgearRow);
    if (key == kDecorationRow && !(headgear && part.fitsWith(*headgear))) {
      character_.wear(kHeadgearRow, part.fits.front());
      removeEntry(character_.tints, kHeadgearRow);
    }
  }
  dropLooseParts();
}

void CharacterEditor::hold(Hand hand, const std::string& id) {
  character_.held[hand] = id;
  removeEntry(character_.tints, idOf(hand));
  dropLooseParts();
  makeHandsFit(hand);
}

void CharacterEditor::dropLooseParts() {
  const auto drop = [&](const std::string& row, const std::string& carrier) {
    const std::string* part = character_.wornAt(row);
    if (part && !rules_.equipment[*part].fitsWith(carrier)) character_.wear(row, "");
  };
  const std::string* headgear = character_.wornAt(kHeadgearRow);
  drop(kDecorationRow, headgear ? *headgear : "");
  drop(kGemRow, character_.held[Hand::Main]);
}

bool CharacterEditor::needsBothHands(Hand hand) const {
  const std::string& id = character_.held[hand];
  if (id.empty()) return false;
  const std::string& like = rules_.equipment[id].heldLike(hand);
  return like == "two-handed-sword" || like == "bow";
}

void CharacterEditor::makeHandsFit(Hand changed) {
  std::string &main = character_.held[Hand::Main], &off = character_.held[Hand::Off];
  const bool hasArrow = main == "arrow", hasBow = !off.empty() && rules_.equipment[off].heldLike(Hand::Off) == "bow";
  // Only an arrow goes together with a bow, and with nothing else.
  if (hasBow && (hasArrow || main.empty())) return;
  if (hasArrow) {
    if (changed == Hand::Off) main.clear();
    else off = "bow";
  } else if (!character_.held[changed].empty() && (needsBothHands(Hand::Main) || needsBothHands(Hand::Off))) {
    character_.held[otherHand(changed)].clear();
  }
}

std::vector<const EquipmentKind*> CharacterEditor::itemsFor(Slot slot, Layer layer) const {
  std::vector<const EquipmentKind*> out;
  for (const EquipmentKind& kind : rules_.equipment.all())
    if (kind.layer == layer && kind.isFor(slot) && kind.isFor(character_.type) && hasSheets(kind)) out.push_back(&kind);
  return out;
}

bool CharacterEditor::isPossible(Slot slot, Layer layer, const std::string& id) const {
  const EquipmentKind* kind = rules_.equipment.find(id);
  return kind && kind->layer == layer && kind->isFor(slot) && kind->isFor(character_.type) && hasSheets(*kind);
}

// An item has sheets when somebody who wears it needs more of them.
bool CharacterEditor::hasSheets(const EquipmentKind& kind) const {
  PaperDoll doll(rules_.equipment, {character_.type, "standard", "face-1", {}, {}});
  const auto count = [&] { return listSheets(compose(doll, {}), rules_, index_, index_[kSize]).size(); };
  const Slot slot = kind.slots.back();
  if (!kind.fits.empty()) doll.wear(slot, kind.fits.front());
  const std::size_t without = count();
  doll.wear(slot, kind.id);
  return count() > without;
}

}  // namespace nv::paperdoll
