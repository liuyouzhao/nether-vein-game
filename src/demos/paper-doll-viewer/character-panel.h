// The panel on the left: saves and loads characters, and shows a row for
// everything that can be changed on one.
#pragma once
#include <filesystem>
#include <string>

#include "picker.h"
#include "rendering-layer/paper-doll/character-editor.h"

namespace nv::paperdoll {

class CharacterPanel {
 public:
  CharacterPanel(const Rules& rules, CharacterEditor& editor, Picker& picker, std::filesystem::path folder)
      : rules_(rules), editor_(editor), picker_(picker), folder_(std::move(folder)) {}

  void draw(Ui& ui, const Rect& area);
  void load(const std::filesystem::path& file);

 private:
  // A row: a name, what is chosen, and maybe its colour.
  struct Row {
    std::string name, value;
    std::function<void()> choose;
    std::optional<Tint> tint;
    std::function<void()> chooseTint;
    std::string note;
  };
  void drawFiles(Ui& ui, const Rect& area);
  void addHeading(Ui& ui, const std::string& text);
  void addRow(Ui& ui, const Row& row);

  void addBody(Ui& ui);
  void addHands(Ui& ui);
  void addEquipment(Ui& ui, bool inHand);  // inHand is only the gem of a staff.
  void addParts(Ui& ui, const EquipmentKind& kind);
  void addChoice(Ui& ui, const std::string& name, const ChoiceList& list, const std::string& chosen, bool canBeEmpty, Picker::Choose choose);
  Row tinted(Row row, const Palette& palette, Tint tint, Picker::ChooseTint choose) const;
  Row withItems(const std::string& name, const std::string& chosen, Slot slot, Layer layer, Picker::Choose choose) const;

  void openFiles();
  void save();
  void saveAs();

  const Rules& rules_;
  CharacterEditor& editor_;
  Picker& picker_;
  const std::filesystem::path folder_;
  std::filesystem::path current_;  // The file that was loaded or saved last.
  std::string message_;
  double scroll_ = 0, x_ = 0, y_ = 0, width_ = 0;  // Where the next row comes.
};

}  // namespace nv::paperdoll
