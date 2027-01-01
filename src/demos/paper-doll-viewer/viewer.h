// The Paper Doll Viewer: dresses a character and shows it in all Animations. It
// reads and writes the same files as demos/paper-doll-viewer.html
#pragma once
#include <filesystem>

#include "character-panel.h"
#include "stage.h"

namespace nv::paperdoll {

class Viewer {
 public:
  // project is the folder of the repository. Throws when rules or sheets are missing.
  explicit Viewer(const std::filesystem::path& project);

  void load(const std::filesystem::path& character) { panel_.load(character); }
  void choose(Animation animation) { stage_.choose(animation); }
  void frame(double seconds);
  void unload() { stage_.unload(); }

 private:
  Canvas canvas_;
  Ui ui_{canvas_};
  Rules rules_;
  SheetIndex index_;
  SheetStore store_;
  CharacterEditor editor_;
  Picker picker_;
  CharacterPanel panel_;
  Stage stage_;
};

}  // namespace nv::paperdoll
