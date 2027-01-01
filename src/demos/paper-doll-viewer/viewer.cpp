#include "viewer.h"

namespace nv::paperdoll {
namespace {

// Somebody to begin with.
Character firstCharacter() {
  Character c;
  c.hairstyle = "short-hair";
  c.skin = Tint::parse("#e8b991");
  c.hair = Tint::parse("#5b3a26");
  c.underwear = Tint::parse("#e6e2da");
  c.emblem = Tint::parse("#d8c9a4");
  c.held[Hand::Main] = "knight-sword";
  c.held[Hand::Off] = "large-round-wooden-shield";
  c.worn = {{"torso-shirt", "shirt"}, {"legs-shorts", "trousers"}, {"feet-footwear", "ranger-boots"}, {"back-cloak", "cloak"}, {"waist-hanging", "quiver"}, {"head-headgear", "nasal-helmet"}};
  return c;
}

}  // namespace

Viewer::Viewer(const std::filesystem::path& project)
    : rules_(project / "data/paper-doll"),
      index_(project / "demos/sheets/index.bin"),
      store_(project / "demos/sheets", unpackPng),
      editor_(rules_, index_, firstCharacter()),
      panel_(rules_, editor_, picker_, project / "demos/savings/paperdolls"),
      stage_(rules_, index_, store_, canvas_) {}

void Viewer::frame(double seconds) {
  constexpr double kMargin = 14, kPanel = 380;
  ClearBackground(hex("#111922"));
  stage_.update(editor_.character(), seconds);
  ui_.beginFrame();
  const double width = GetScreenWidth(), height = GetScreenHeight() - 2 * kMargin;
  // While the picker is open, nothing below it reacts.
  ui_.setActive(!picker_.isOpen());
  panel_.draw(ui_, {kMargin, kMargin, kPanel, height});
  stage_.draw(ui_, {2 * kMargin + kPanel, kMargin, width - kPanel - 3 * kMargin, height});
  ui_.setActive(true);
  picker_.draw(ui_);
}

}  // namespace nv::paperdoll
