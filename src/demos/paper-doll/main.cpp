// Paper Doll test program: equipment, Layers, Animations and Facings.
#include "rendering-layer/greybox/greybox-adapter.h"
#include "rendering-layer/test-characters.h"
#include "rendering-layer/ui.h"
#include "world-system/movement-collision.h"
using namespace nv;

namespace {

constexpr double kTop = 56, kLeftWidth = 270, kRightWidth = 270, kMargin = 16, kPadding = 14;
constexpr int kCharacterCount = 3;
const char* const kCharacterNames[kCharacterCount] = {"Hero", "Bram", "Elara"};
const char* const kCharacterButtons[] = {"Take off everything", "Reset"};

class PaperDollDemo {
 public:
  PaperDollDemo() { choose(0); }

  void unload() { greybox_.unload(); }
  void frame(double dt) {
    advance(dt);
    ClearBackground(hex("#111922"));
    ui_.beginFrame();
    canvas_.text("Paper Doll", kMargin, 12, 20, palette::text);
    canvas_.text("The equipment is hard-coded and does not change attributes.", kMargin, 36, 10, palette::muted);
    const double width = GetScreenWidth(), height = GetScreenHeight() - kTop - kMargin;
    const double middle = width - kLeftWidth - kRightWidth - 4 * kMargin;
    drawEquipment({kMargin, kTop, kLeftWidth, height});
    drawFigures({2 * kMargin + kLeftWidth, kTop, middle, height});
    drawLayers({width - kMargin - kRightWidth, kTop, kRightWidth, height});
  }

 private:
  void choose(int character) {
    character_ = character;
    doll_ = createTestCharacter(static_cast<TestCharacter>(character));
    // The mage fights with the rapier in the Off hand.
    attackHand_ = static_cast<TestCharacter>(character) == TestCharacter::Mage ? Hand::Off : Hand::Main;
  }
  void showFrame(int frame) {
    frame_ = (frame + kFrameCount) % kFrameCount;
    playing_ = false;
  }
  void advance(double dt) {
    if (!playing_) return;
    seconds_ += dt * speed_;
    // An Animation that does not loop starts again after a short break.
    const AnimationInfo& info = animationInfo(animation_);
    if (!info.loop && seconds_ > info.seconds + 0.6) seconds_ = 0;
    frame_ = frameAt(animation_, seconds_);
  }

  Figure figure(int facing, int frame) const {
    return compose(doll_, {facing, animation_, frame, {}, 1, attackHand_});
  }

  // One row for every Layer, with the outer Layers first.
  void drawEquipment(const Rect& r) {
    canvas_.rect(r, palette::panel, palette::border);
    const double x = r.x + kPadding, w = r.w - 2 * kPadding;
    double y = r.y + kPadding;
    for (int i = 0; i < kCharacterCount; i++)
      if (ui_.button({x + i * (w + 6) / 3, y, (w + 6) / 3 - 6, 24}, kCharacterNames[i], i == character_)) choose(i);
    y += 36;
    for (int s = 0; s < kSlotCount; s++) {
      const auto slot = static_cast<EquipmentSlot>(s);
      const SlotInfo& info = slotInfo(slot);
      for (int layer = static_cast<int>(info.layers.size()) - 1; layer >= 0; layer--, y += 26)
        drawSelector({x, y, w, 22}, slot, layer);
    }
    y += 6;
    if (ui_.button({x, y, 140, 24}, kCharacterButtons[0]))
      for (const DollLayer& l : doll_.layers())
        if (l.slot != EquipmentSlot::Head || equipmentKind(l.item).layer > 0) doll_.remove(l.slot, equipmentKind(l.item).layer);
    if (ui_.button({x + 146, y, 60, 24}, kCharacterButtons[1])) choose(character_);
  }
  void drawSelector(const Rect& r, EquipmentSlot slot, int layer) {
    constexpr double kLabel = 96;
    const SlotInfo& info = slotInfo(slot);
    canvas_.text(info.layers.size() > 1 ? std::string(info.name) + ": " + info.layers[layer] : info.name, r.x, r.y + 6, 10, palette::muted);
    std::vector<std::string> names{"None"};
    std::vector<Equipment> items;
    int index = 0;
    for (int i = 0; i < kEquipmentCount; i++) {
      const auto item = static_cast<Equipment>(i);
      if (!equipmentKind(item).fits(slot) || equipmentKind(item).layer != layer) continue;
      items.push_back(item);
      names.push_back(equipmentKind(item).name);
      if (doll_.worn(slot, layer) == item) index = static_cast<int>(items.size());
    }
    if (!ui_.selector({r.x + kLabel, r.y, r.w - kLabel, r.h}, names, index)) return;
    if (index == 0) doll_.remove(slot, layer);
    else doll_.wear(slot, items[index - 1], tintFor(slot, layer, items[index - 1]));
  }
  // The colour that the character already uses for this item, or a neutral one.
  std::uint32_t tintFor(EquipmentSlot slot, int layer, Equipment item) const {
    const bool cloth = item == Equipment::Robe || item == Equipment::Cloak;
    std::uint32_t tint = 0x8a7a66;
    for (const DollLayer& l : createTestCharacter(static_cast<TestCharacter>(character_)).layers()) {
      const int own = equipmentKind(l.item).layer;
      if (l.slot == slot && own == layer) return l.tint;
      if (cloth && l.slot == EquipmentSlot::Head && own == 1) tint = l.tint;  // As the headgear.
    }
    return tint;
  }

  void drawFigures(const Rect& r) {
    double x = r.x;
    for (int i = 0; i < kAnimationCount; i++) {
      const auto a = static_cast<Animation>(i);
      const double w = Canvas::textWidth(animationInfo(a).name, 10) + 20;
      if (ui_.button({x, r.y, w, 24}, animationInfo(a).name, a == animation_)) {
        animation_ = a;
        seconds_ = 0;
        playing_ = true;
      }
      x += w + 5;
    }
    constexpr double kFacingsHeight = 130, kFramesHeight = 92, kControls = 78, kTitles = 60;
    const Rect stage{r.x, r.y + 32, r.w, r.h - 32 - kControls - kFacingsHeight - kFramesHeight - kTitles};
    drawStage(stage);
    drawControls({r.x, stage.y + stage.h + 10, r.w, kControls});
    const Rect facings{r.x, stage.y + stage.h + kControls + 16, r.w, kFacingsHeight};
    if (const auto pressed = drawRow(facings, "8 Facings (click to choose)", kFacingCount, facing_, 1.0, [&](int i) { return figure(i, frame_); }))
      facing_ = *pressed;
    const Rect frames{r.x, facings.y + kFacingsHeight + 28, r.w, kFramesHeight};
    if (const auto pressed = drawRow(frames, "16 frames (click to choose)", kFrameCount, frame_, 0.7, [&](int i) { return figure(facing_, i); }))
      showFrame(*pressed);
  }
  void drawStage(const Rect& r) {
    canvas_.rect(r, hex("#2b2837"), palette::border);
    ui_.pushClip(r);
    const double zoom = r.h / 140;
    renderer_.begin({r.x + r.w / 2, r.y + r.h * 0.71, zoom});
    renderer_.submit(figure(facing_, frame_));
    renderer_.end();
    ui_.popClip();
  }
  void drawControls(const Rect& r) {
    if (ui_.button({r.x, r.y, 60, 24}, playing_ ? "Pause" : "Play")) {
      seconds_ = animationInfo(animation_).seconds * frame_ / kFrameCount;
      playing_ = !playing_;
    }
    if (ui_.button({r.x + 66, r.y, 100, 24}, "Previous frame")) showFrame(frame_ - 1);
    if (ui_.button({r.x + 172, r.y, 80, 24}, "Next frame")) showFrame(frame_ + 1);
    canvas_.text("Frame " + std::to_string(frame_ + 1) + " / " + std::to_string(kFrameCount), r.x + 264, r.y + 7, 10, palette::text);
    ui_.slider({r.x, r.y + 34, 180, 28}, "Speed", speed_, 0.1, 1.5, 0.1);
    canvas_.text("Attack with", r.x + 204, r.y + 49, 10, palette::muted);
    if (ui_.button({r.x + 270, r.y + 42, 76, 24}, "Main hand", attackHand_ == Hand::Main)) attackHand_ = Hand::Main;
    if (ui_.button({r.x + 352, r.y + 42, 76, 24}, "Off hand", attackHand_ == Hand::Off)) attackHand_ = Hand::Off;
  }
  // Figures side by side. Returns the one that was clicked.
  std::optional<int> drawRow(const Rect& r, const char* title, int count, int chosen, double zoom, const std::function<Figure(int)>& make) {
    canvas_.text(title, r.x, r.y, 10, palette::muted);
    const Rect box{r.x, r.y + 16, r.w, r.h};
    const double cell = box.w / count;
    canvas_.rect(box, hex("#2b2837"), palette::border);
    ui_.pushClip(box);
    renderer_.begin({box.x, box.y + box.h * 0.68, zoom});
    for (int i = 0; i < count; i++) {
      Figure f = make(i);
      f.at = {(i + 0.5) * cell / zoom, 0};
      renderer_.submit(std::move(f));
    }
    renderer_.end();
    canvas_.rect({box.x + chosen * cell + 3, box.y + box.h - 4, cell - 6, 3}, palette::accent);
    ui_.popClip();
    if (!ui_.hovered(box) || !IsMouseButtonPressed(MOUSE_BUTTON_LEFT)) return std::nullopt;
    return std::min(count - 1, static_cast<int>((GetMousePosition().x - box.x) / cell));
  }

  void drawLayers(const Rect& r) {
    canvas_.rect(r, palette::panel, palette::border);
    const double x = r.x + kPadding, right = r.x + r.w - kPadding;
    double y = r.y + kPadding;
    canvas_.text("Layers", x, y, 20, palette::text);
    y += 30;
    const auto layers = doll_.layers();
    for (auto l = layers.rbegin(); l != layers.rend(); ++l, y += 17) {
      const EquipmentKind& kind = equipmentKind(l->item);
      canvas_.text(std::string(kind.name) + (kind.hideLowerLayers ? " *" : ""), x, y, 10, palette::text);
      if (l->hiddenBy) canvas_.text(std::string("Hidden by ") + equipmentKind(*l->hiddenBy).name, right, y, 10, palette::muted, Align::Right);
      else canvas_.text("Visible", right, y, 10, hex("#9fd8a4"), Align::Right);
    }
    canvas_.text("* hide_lower_layers", x, y + 4, 10, palette::muted);
    y += 32;
    canvas_.text("Back to front", x, y, 20, palette::text);
    y += 30;
    int number = 1;
    for (const FigureLayer& l : figure(facing_, frame_).layers) {
      canvas_.text(std::to_string(number++) + ".  " + std::string(l.art), x, y, 10, palette::text);
      y += 16;
    }
    canvas_.text("Render adapter: Greybox", x, y + 6, 10, palette::muted);
  }

  Canvas canvas_;
  Ui ui_{canvas_};
  GreyboxAdapter greybox_{canvas_};
  RenderSystem renderer_{greybox_};
  PaperDoll doll_;
  int character_ = 0, facing_ = 1, frame_ = 0;
  Animation animation_ = Animation::Idle;
  Hand attackHand_ = Hand::Main;
  double seconds_ = 0, speed_ = 1;
  bool playing_ = true;
};

}  // namespace

int main() {
  PaperDollDemo demo;
  runWindow("Paper Doll", 1280, 800, [&](double dt) { demo.frame(dt); }, nullptr, [&] { demo.unload(); });
}
