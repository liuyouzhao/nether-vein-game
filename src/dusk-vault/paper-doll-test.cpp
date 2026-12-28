// paperDollTest: a temporary panel to test the Paper Doll inside the game. It
// shows or hides every Layer of a party member. It only changes the picture,
// never attributes or combat.
#include "dusk-vault/presentation.h"

namespace nv::vault {

void Presentation::drawPaperDollTest(const Game& g, bool enabled, HudResult& out) {
  if (!paperDollTestOpen_) return;
  constexpr double kWidth = 250, kPadding = 12;
  const double W = g.view.width, H = g.view.height;
  const bool small = W <= 950 || H <= 620;
  const double top = small ? 8 : 208, room = H - top - (small ? 122 : 116);
  const Rect box{W - 16 - kWidth, top, kWidth, std::min(room, paperDollTestHeight_ + 2 * kPadding)};
  drawFrame(canvas_, box);
  out.overHud |= ui_.hovered(box);
  const Rect inside{box.x + kPadding, box.y + kPadding, box.w - 2 * kPadding, box.h - 2 * kPadding};
  const double offset = ui_.beginScroll(inside, paperDollTestHeight_, false, paperDollTestScroll_);
  paperDollTestHeight_ = drawPaperDollTestContent(g, {inside.x, inside.y - offset, inside.w, 0}, enabled);
  ui_.popClip();
}

double Presentation::drawPaperDollTestContent(const Game& g, const Rect& area, bool enabled) {
  double y = area.y;
  canvas_.text("Paper Doll Test", area.x, y + 6, 10, hex("#edc891"));
  if (ui_.button({area.x + area.w - 24, y, 24, 22}, "x") && enabled) paperDollTestOpen_ = false;
  y += 30;

  testedMember_ = std::min(testedMember_, g.party.size() - 1);
  double x = area.x;
  for (std::size_t i = 0; i < g.party.size(); i++) {
    const std::string& name = g.unit(g.party[i]).profile.name;
    const double width = Canvas::textWidth(name, 10) + 16;
    if (x + width > area.x + area.w) {
      x = area.x;
      y += 26;
    }
    if (ui_.button({x, y, width, 22}, name, i == testedMember_) && enabled) testedMember_ = i;
    x += width + 4;
  }
  y += 30;

  // Slots from head to hands, with the outer Layers first.
  PaperDoll& doll = dollOf(g.unit(g.party[testedMember_]));
  const auto layers = doll.layers();
  const auto show = [&](const DollLayer& l, bool shown) { doll.setShown(l.slot, equipmentKind(l.item).layer, shown); };
  for (int slot = 0; slot < kSlotCount; slot++)
    for (std::size_t i = layers.size(); i-- > 0;) {
      const DollLayer& l = layers[i];
      if (static_cast<int>(l.slot) != slot) continue;
      bool shown = !l.off;
      if (ui_.checkbox({area.x, y, area.w, 18}, equipmentKind(l.item).name, shown) && enabled) show(l, shown);
      const std::string status = l.off ? "Off" : l.hiddenBy ? std::string("Hidden by ") + equipmentKind(*l.hiddenBy).name : "";
      canvas_.text(status, area.x + area.w, y + 2, 10, hex("#a89d8f"), Align::Right);
      y += 20;
    }
  y += 6;
  const bool all = ui_.button({area.x, y, 70, 22}, "Show all"), none = ui_.button({area.x + 76, y, 70, 22}, "Hide all");
  if (enabled && (all || none))
    for (const DollLayer& l : layers) show(l, all);
  return y + 22 - area.y;
}

}  // namespace nv::vault
