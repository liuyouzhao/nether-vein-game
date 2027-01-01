// The right side of the viewer: shows a character in an Animation, from all
// Facings and in all frames.
#pragma once
#include <functional>
#include <optional>
#include <string>

#include "rendering-layer/paper-doll/character.h"
#include "rendering-layer/paper-doll/sheet-adapter.h"
#include "rendering-layer/ui.h"

namespace nv::paperdoll {

class Stage {
 public:
  Stage(const Rules& rules, const SheetIndex& index, SheetStore& store, Canvas& canvas)
      : rules_(rules), store_(store), assembler_(rules, index, store), adapter_(canvas, assembler_), index_(index) {}

  // Call once per frame with the newest character. It is shown as soon as its sheets are loaded, and until
  // then the old one stays.
  void update(const Character& character, double seconds);
  void draw(Ui& ui, const Rect& area);
  void unload() { adapter_.unload(); }

  void choose(Animation animation);

 private:
  // What is on the screen, or will be when it is loaded.
  struct Shown {
    PaperDoll doll;
    std::string look;
    Animation animation;  // With the weapons of the character.
    int size;
  };

  Shown wanted(const Character& character) const;
  const AnimationKind& kind() const { return rules_.animations[shown_->animation]; }
  // Why an Animation cannot be played, or nothing when it can.
  std::string missing(Animation animation) const;
  Figure figure(Facing facing, int frame, Vec2 at = {}) const;

  double drawButtons(Ui& ui, const Rect& area);  // Returns its height.
  void drawFigure(Ui& ui, const Rect& area);
  void drawControls(Ui& ui, const Rect& area);
  // Figures side by side. Returns the one that was clicked.
  std::optional<int> drawRow(Ui& ui, const Rect& area, const char* title, int count, int chosen, double zoom, const std::function<Figure(int, Vec2)>& make);
  void showFrame(int frame);
  void play();

  const Rules& rules_;
  SheetStore& store_;
  FigureAssembler assembler_;
  SheetAdapter adapter_;
  RenderSystem renderer_{adapter_};
  const SheetIndex& index_;

  Character character_;  // The newest one. Only for the names and the buttons.
  std::optional<Shown> shown_;
  Animation animation_ = Animation::IdlePeace;  // The button that is chosen.
  std::string play_;
  Facing facing_ = Facing::South;
  int size_ = SheetAdapter::kGameSize, frame_ = 0;
  double seconds_ = 0, speed_ = 1;
  bool isPlaying_ = true, isPixelForPixel_ = false, isLoading_ = true;
};

}  // namespace nv::paperdoll
