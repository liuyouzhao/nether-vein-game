#include "character-panel.h"

#include <algorithm>

namespace nv::paperdoll {
namespace {

constexpr double kPadding = 14, kRowHeight = 26, kHeading = 30, kName = 130, kSwatch = 34;
const std::string kNothing;

// The name of a file for a character: only letters and digits, with a line between words.
std::string fileNameOf(const Character& character) {
  std::string out;
  for (const char c : character.title + " " + character.name) {
    const bool isPart = std::isalnum(static_cast<unsigned char>(c)) || static_cast<unsigned char>(c) >= 0x80;
    if (isPart) out += c;
    else if (!out.empty() && out.back() != '-') out += '-';
  }
  while (!out.empty() && out.back() == '-') out.pop_back();
  return out.empty() ? "paper-doll" : out;
}

std::string nameOf(const ChoiceList& list, const std::string& id) {
  const Choice* choice = findChoice(list, id);
  return choice ? choice->name : "None";
}

}  // namespace

void CharacterPanel::draw(Ui& ui, const Rect& area) {
  constexpr double kFiles = 62;
  static double contentHeight = 0;
  ui.canvas().rect(area, palette::panel, palette::border);
  drawFiles(ui, {area.x + kPadding, area.y + kPadding, area.w - 2 * kPadding, kFiles});

  const Rect list{area.x + kPadding, area.y + kPadding + kFiles, area.w - 2 * kPadding, area.h - kFiles - 2 * kPadding};
  const double top = list.y - ui.beginScroll(list, contentHeight, false, scroll_);
  x_ = list.x;
  y_ = top;
  width_ = list.w;
  addHeading(ui, "Body");
  addBody(ui);
  addHeading(ui, "Weapons");
  addHands(ui);
  addEquipment(ui, true);
  addHeading(ui, "Equipment");
  addEquipment(ui, false);
  contentHeight = y_ - top;
  ui.popClip();
}

// ---- Files ----

void CharacterPanel::drawFiles(Ui& ui, const Rect& area) {
  const double width = (area.w - 12) / 3;
  if (ui.button({area.x, area.y, width, 26}, "Save")) current_.empty() ? saveAs() : save();
  if (ui.button({area.x + width + 6, area.y, width, 26}, "Save as new file")) saveAs();
  if (ui.button({area.x + 2 * (width + 6), area.y, width, 26}, "Load")) openFiles();
  ui.canvas().wrappedText(message_, area.x, area.y + 34, area.w, 10, palette::muted);
}

void CharacterPanel::openFiles() {
  std::vector<std::filesystem::path> files;
  for (const auto& entry : std::filesystem::recursive_directory_iterator(folder_))
    if (entry.path().extension() == ".json") files.push_back(entry.path());
  std::sort(files.begin(), files.end());
  std::vector<Picker::Item> items;
  for (const auto& file : files) {
    const std::string group = file.parent_path() == folder_ ? "" : file.parent_path().filename().string();
    items.push_back({file.string(), file.stem().string(), group, {}});
  }
  picker_.openList("Load", std::move(items), current_.string(), [this](const std::string& file) { load(file); });
}

void CharacterPanel::load(const std::filesystem::path& file) {
  try {
    const std::vector<std::string> lost = editor_.load(Character::load(file));
    current_ = file;
    message_ = "Loaded " + file.filename().string() + ".";
    for (const std::string& id : lost) message_ += (id == lost.front() ? " Not available: " : ", ") + id;
  } catch (const std::exception& error) {
    message_ = error.what();
  }
}

void CharacterPanel::save() {
  try {
    editor_.character().save(current_);
    message_ = "Saved " + current_.filename().string();
  } catch (const std::exception& error) {
    message_ = error.what();
  }
}

// Never writes over another file.
void CharacterPanel::saveAs() {
  const std::string name = fileNameOf(editor_.character());
  current_ = folder_ / (name + ".json");
  for (int i = 2; std::filesystem::exists(current_); i++) current_ = folder_ / (name + "-" + std::to_string(i) + ".json");
  save();
}

// ---- Rows ----

void CharacterPanel::addHeading(Ui& ui, const std::string& text) {
  ui.canvas().text(text, x_, y_ + 10, 20, palette::accent);
  y_ += kHeading + 4;
}

void CharacterPanel::addRow(Ui& ui, const Row& row) {
  const double right = row.tint || row.chooseTint ? kSwatch + 6 : 0;
  ui.canvas().text(row.name, x_, y_ + 7, 10, palette::muted);
  if (row.choose) {
    if (ui.button({x_ + kName, y_, width_ - kName - right, kRowHeight - 4}, row.value)) row.choose();
  }
  if (row.chooseTint) {
    const Rect swatch{x_ + width_ - kSwatch, y_, kSwatch, kRowHeight - 4};
    if (ui.button(swatch, row.tint ? "" : "None")) row.chooseTint();
    if (row.tint) ui.canvas().rect({swatch.x + 2, swatch.y + 2, swatch.w - 4, swatch.h - 4}, toColor(*row.tint));
  }
  y_ += kRowHeight;
  if (row.note.empty()) return;
  ui.canvas().text(row.note, x_ + kName, y_, 10, palette::muted);
  y_ += 16;
}

CharacterPanel::Row CharacterPanel::tinted(Row row, const Palette& palette, Tint tint, Picker::ChooseTint choose) const {
  row.tint = tint;
  row.chooseTint = [this, name = row.name.substr(row.name.find_first_not_of(' ')), &palette, tint, choose] { picker_.openTints(name, palette, tint, choose); };
  return row;
}

void CharacterPanel::addChoice(Ui& ui, const std::string& name, const ChoiceList& list, const std::string& chosen, bool canBeEmpty, Picker::Choose choose) {
  addRow(ui, {name, nameOf(list, chosen), [=, this, &list] {
                std::vector<Picker::Item> items;
                if (canBeEmpty) items.push_back({"", "None", "", {}});
                for (const Choice& choice : list) items.push_back({choice.id, choice.name, "", {}});
                picker_.openList(name, std::move(items), chosen, choose);
              }, {}, {}, {}});
}

CharacterPanel::Row CharacterPanel::withItems(const std::string& name, const std::string& chosen, Slot slot, Layer layer, Picker::Choose choose) const {
  const EquipmentKind* kind = rules_.equipment.find(chosen);
  const std::string nothing = layer == Layer::Held ? "Empty" : "None";
  const auto open = [=, this] {
    std::vector<Picker::Item> items{{"", nothing, "", {}}};
    const auto all = editor_.itemsFor(slot, layer);
    if (layer != Layer::Held) {
      for (const EquipmentKind* item : all) items.push_back({item->id, item->name, "", {}});
    } else {
      // Weapons are in groups, by what they are held like.
      const Hand hand = slot == Slot::MainHand ? Hand::Main : Hand::Off;
      for (const HeldGroup& group : rules_.choices.heldGroups)
        for (const EquipmentKind* item : all)
          if (std::find(group.kinds.begin(), group.kinds.end(), item->heldLike(hand)) != group.kinds.end()) items.push_back({item->id, item->name, group.name, {}});
    }
    picker_.openList(name, std::move(items), chosen, choose);
  };
  return {name, kind ? kind->name : nothing, open, {}, {}, {}};
}

void CharacterPanel::addBody(Ui& ui) {
  const Character& c = editor_.character();
  const Choices& choices = rules_.choices;
  const auto orNone = [](const std::string& text) { return text.empty() ? "None" : text; };
  addRow(ui, {"Name", orNone(c.name), [this] { picker_.openText("Name", editor_.character().name, [this](const std::string& text) { editor_.setName(text); }); }, {}, {}, {}});
  addRow(ui, {"Title", orNone(c.title), [this] { picker_.openText("Title", editor_.character().title, [this](const std::string& text) { editor_.setTitle(text); }); }, {}, {}, {}});
  addChoice(ui, "Body type", {{"male", "Male"}, {"female", "Female"}}, std::string(idOf(c.type)), false, [this](const std::string& id) { editor_.setType(fromId<BodyType>(id)); });
  addChoice(ui, "Build", choices.builds[c.type], c.build, false, [this](const std::string& id) { editor_.setBuild(id); });
  addChoice(ui, "Face", choices.faces, c.face, false, [this](const std::string& id) { editor_.setFace(id); });
  addChoice(ui, "Hairstyle", choices.hairstyles[c.type], c.hairstyle, true, [this](const std::string& id) { editor_.setHairstyle(id); });
  if (c.type == BodyType::Male) addChoice(ui, "Beard", choices.beards, c.beard, true, [this](const std::string& id) { editor_.setBeard(id); });
  addRow(ui, tinted({"Hair colour", "", {}, {}, {}, {}}, choices.hairColours, c.hair, [this](Tint tint) { editor_.setHair(tint); }));
  addRow(ui, tinted({"Skin", "", {}, {}, {}, {}}, choices.skins, c.skin, [this](Tint tint) { editor_.setSkin(tint); }));
  addRow(ui, tinted({"Underwear", "", {}, {}, {}, {}}, choices.underwear, c.underwear.value_or(Tint{}), [this](Tint tint) { editor_.setUnderwear(tint); }));
}

// The other pictures of an item, each with its colour.
void CharacterPanel::addParts(Ui& ui, const EquipmentKind& kind) {
  for (const ExtraImage& image : kind.extraImages) {
    if (image.fixed || image.aboveCloak) continue;
    const Tint* chosen = findEntry(editor_.character().partTints, image.art);
    const Tint tint = chosen ? *chosen : image.tint.value_or(Tint{});
    addRow(ui, tinted({"    " + image.name, "", {}, {}, {}, {}}, rules_.choices.allTints, tint, [this, art = image.art](Tint t) { editor_.setPartTint(art, t); }));
  }
}

void CharacterPanel::addHands(Ui& ui) {
  for (const Hand hand : kHands) {
    const Character& c = editor_.character();
    const std::string key(idOf(hand)), id = c.held[hand];
    Row row = withItems(hand == Hand::Main ? "Main hand" : "Off hand", id, slotOf(hand), Layer::Held, [this, hand](const std::string& next) { editor_.hold(hand, next); });
    const EquipmentKind* kind = rules_.equipment.find(id);
    if (kind && !kind->fixed) row = tinted(std::move(row), rules_.choices.paletteOf(*kind), c.tintOf(key, *kind, rules_.choices), [this, key](Tint tint) { editor_.setTint(key, tint); });
    addRow(ui, row);
    if (kind) addParts(ui, *kind);
  }
}

void CharacterPanel::addEquipment(Ui& ui, bool inHand) {
  const Character& c = editor_.character();
  const std::vector<DollLayer> layers = c.doll(rules_).layers();
  for (const WearRow& place : rules_.choices.rows) {
    if ((place.slot == Slot::MainHand) != inHand) continue;
    const std::string key = place.key(), *worn = c.wornAt(key), id = worn ? *worn : kNothing;
    Row row = withItems(place.name, id, place.slot, place.layer, [this, place](const std::string& next) { editor_.wear(place, next); });
    const EquipmentKind* kind = rules_.equipment.find(id);
    if (kind) {
      row = tinted(std::move(row), rules_.choices.paletteOf(*kind), c.tintOf(key, *kind, rules_.choices), [this, key](Tint tint) { editor_.setTint(key, tint); });
      for (const DollLayer& layer : layers)
        if (layer.item->kind == kind && layer.hiddenBy) row.note = "Hidden by " + layer.hiddenBy->name;
    }
    addRow(ui, row);
    if (!kind) continue;
    addParts(ui, *kind);
    if (kind->showsEmblem)
      addRow(ui, {"    Emblem", c.emblem ? "Shown" : "None",
                  [this] { editor_.setEmblem(editor_.character().emblem ? std::nullopt : std::optional(rules_.choices.emblemColours.front().tint)); }, c.emblem,
                  [this] { picker_.openTints("Emblem", rules_.choices.emblemColours, editor_.character().emblem.value_or(Tint{}), [this](Tint tint) { editor_.setEmblem(tint); }); }, {}});
  }
}

}  // namespace nv::paperdoll
