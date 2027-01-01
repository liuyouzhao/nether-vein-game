// Changes a character so that it always stays possible: the rules about what
// goes together. Whoever lets somebody dress a character uses this.
#pragma once
#include <string>
#include <vector>

#include "rendering-layer/paper-doll/character.h"
#include "rendering-layer/paper-doll/sheet-index.h"

namespace nv::paperdoll {

class CharacterEditor {
 public:
  CharacterEditor(const Rules& rules, const SheetIndex& index, Character character) : rules_(rules), index_(index), character_(std::move(character)) {}

  const Character& character() const { return character_; }
  // Takes over a saved character. Returns the ids that do not exist any more. They are left out.
  std::vector<std::string> load(Character character);

  void setType(BodyType type);
  void setBuild(const std::string& build) { character_.build = build; }
  void setFace(const std::string& face) { character_.face = face; }
  void setHairstyle(const std::string& id) { character_.hairstyle = id; }
  void setBeard(const std::string& id) { character_.beard = id; }
  void setSkin(Tint tint) { character_.skin = tint; }
  void setHair(Tint tint) { character_.hair = tint; }
  void setUnderwear(std::optional<Tint> tint) { character_.underwear = tint; }
  void setEmblem(std::optional<Tint> tint) { character_.emblem = tint; }
  void setName(const std::string& name) { character_.name = name; }
  void setTitle(const std::string& title) { character_.title = title; }

  // An empty id takes off what is there. A new item begins with its usual colour.
  void wear(const WearRow& row, const std::string& id);
  void hold(Hand hand, const std::string& id);
  void setTint(const std::string& key, Tint tint) { setEntry(character_.tints, key, tint); }
  void setPartTint(const std::string& art, Tint tint) { setEntry(character_.partTints, art, tint); }

  // Everything that this character can put there. It only has equipment that has sheets.
  std::vector<const EquipmentKind*> itemsFor(Slot slot, Layer layer) const;

 private:
  bool hasSheets(const EquipmentKind& kind) const;
  bool isPossible(Slot slot, Layer layer, const std::string& id) const;
  bool needsBothHands(Hand hand) const;
  // The other hand gives way to this one, where they do not go together.
  void makeHandsFit(Hand changed);
  // Takes off a decoration or a gem that does not fit any more.
  void dropLooseParts();

  const Rules& rules_;
  const SheetIndex& index_;
  Character character_;
};

}  // namespace nv::paperdoll
