// A small window in front of everything else, to choose one thing of a long list
// or a colour, or to write a text. Typing letters shortens the list.
#pragma once
#include <functional>
#include <optional>
#include <string>
#include <vector>

#include "rendering-layer/paper-doll/choices.h"
#include "rendering-layer/ui.h"

namespace nv::paperdoll {

::Color toColor(Tint tint);

class Picker {
 public:
  struct Item {
    std::string id, name;
    std::string group;  // Items of one group come one after another, below its name.
    std::optional<Tint> tint;
  };
  using Choose = std::function<void(const std::string& id)>;
  using ChooseTint = std::function<void(Tint)>;

  void openList(std::string title, std::vector<Item> items, std::string chosen, Choose choose);
  // The colours of a palette, and any other one.
  void openTints(std::string title, const Palette& palette, Tint chosen, ChooseTint choose);
  // A text to write. The name of a character, for example.
  void openText(std::string title, std::string text, Choose choose);
  bool isOpen() const { return isOpen_; }
  // Draws it, and closes it when something was chosen, or with a click beside it.
  void draw(Ui& ui);

 private:
  void open(std::string title, std::vector<Item> items, std::string chosen);
  void readKeys();
  void drawText(Ui& ui, const Rect& area);
  double drawOwnTint(Ui& ui, const Rect& area);  // Returns its height.
  void drawItems(Ui& ui, const Rect& area);
  void pick(const std::string& id);

  bool isOpen_ = false, isNew_ = false, isText_ = false;
  std::string title_, chosen_;
  std::string typed_;  // What is searched for, or the text.
  std::vector<Item> items_;
  double scroll_ = 0;
  Choose choose_;
  ChooseTint chooseTint_;  // Only for colours.
  Tint tint_;
};

}  // namespace nv::paperdoll
