#include "stage.h"

#include <cmath>

namespace nv::paperdoll {
namespace {

constexpr int kLargeSize = 233;  // Only Idle Peace that faces south.
const ::Color kBackground = hex("#666677");

}  // namespace

// ---- What is shown ----

Stage::Shown Stage::wanted(const Character& character) const {
  PaperDoll doll = character.doll(rules_);
  const Animation animation = rules_.animations.versionFor(animation_, character.heldKinds(rules_.equipment));
  std::string look = std::to_string(size_) + " " + compose(doll, {Facing::South, animation, 0}).look();
  return {std::move(doll), std::move(look), animation, size_};
}

void Stage::update(const Character& character, double seconds) {
  character_ = character;
  if (!missing(animation_).empty()) choose(Animation::IdlePeace);
  Shown next = wanted(character);
  isLoading_ = !shown_ || shown_->look != next.look;
  if (isLoading_ && assembler_.prepare(compose(next.doll, {Facing::South, next.animation, 0}), next.size)) {
    if (!shown_ || shown_->animation != next.animation) seconds_ = frame_ = 0;
    shown_ = std::move(next);
    isLoading_ = false;
  }
  if (!shown_ || !isPlaying_) return;
  // Every Animation starts again at once.
  seconds_ = std::fmod(seconds_ + seconds * speed_, kind().play(play_).seconds());
  frame_ = kind().frameAt(seconds_, play_);
}

void Stage::choose(Animation animation) {
  animation_ = animation;
  play_.clear();
  isPlaying_ = true;
}

std::string Stage::missing(Animation animation) const {
  if (size_ != SheetAdapter::kGameSize && animation != Animation::IdlePeace) return "Only in 180 px";
  const HeldKinds held = character_.heldKinds(rules_.equipment);
  return rules_.animations.canPlay(rules_.animations.versionFor(animation, held), held) ? "" : "Not with these weapons";
}

Figure Stage::figure(Facing facing, int frame, Vec2 at) const { return compose(shown_->doll, {facing, shown_->animation, frame}, at); }

void Stage::showFrame(int frame) {
  frame_ = (frame + kind().frames) % kind().frames;
  isPlaying_ = false;
}

// Goes on from the shown frame, if this way to play the Animation has it.
void Stage::play() {
  isPlaying_ = !isPlaying_;
  seconds_ = 0;
  for (const PlayStep& step : kind().play(play_).steps) {
    if (step.frame == frame_) return;
    seconds_ += step.milliseconds / 1000;
  }
  seconds_ = 0;
}

// ---- Picture ----

void Stage::draw(Ui& ui, const Rect& area) {
  constexpr double kNames = 50, kControls = 66, kFacings = 150, kFrames = 110, kGap = 8, kTitle = 16;
  Canvas& canvas = ui.canvas();
  const double middle = area.x + area.w / 2;
  canvas.text(character_.name.empty() ? "No name" : character_.name, middle, area.y, 20, palette::accent, Align::Centre);
  canvas.text(character_.title, middle, area.y + 26, 10, palette::muted, Align::Centre);
  const double top = area.y + kNames + drawButtons(ui, {area.x, area.y + kNames, area.w, 0}) + kGap;
  const double below = kControls + kFacings + kFrames + 2 * (kTitle + kGap) + kGap;
  const Rect stage{area.x, top, area.w, area.y + area.h - top - below};
  canvas.rect(stage, kBackground, palette::border);
  if (!shown_) {
    const std::string error = store_.error();
    canvas.text(error.empty() ? "Loading sheets" : error, middle, stage.y + stage.h / 2, 10, palette::text, Align::Centre);
    return;
  }

  adapter_.sheetSize = shown_->size;
  drawFigure(ui, stage);
  drawControls(ui, {area.x, stage.y + stage.h + kGap, area.w, kControls});
  const Rect facings{area.x, stage.y + stage.h + kGap + kControls + kTitle, area.w, kFacings};
  if (const auto pressed = drawRow(ui, facings, "8 Facings (click to choose)", kCount<Facing>, static_cast<int>(facing_), 1.25,
                                   [&](int i, Vec2 at) { return figure(static_cast<Facing>(i), frame_, at); }))
    if (size_ == SheetAdapter::kGameSize) facing_ = static_cast<Facing>(*pressed);
  const Rect frames{area.x, facings.y + kFacings + kGap + kTitle, area.w, kFrames};
  if (const auto pressed = drawRow(ui, frames, "Frames (click to choose)", kind().frames, frame_, 0.9, [&](int i, Vec2 at) { return figure(facing_, i, at); }))
    showFrame(*pressed);
}

double Stage::drawButtons(Ui& ui, const Rect& area) {
  constexpr double kHeight = 24, kGap = 5;
  double x = area.x, y = area.y;
  const auto button = [&](const std::string& name, bool isOn) {
    const double width = Canvas::textWidth(name, 10) + 20;
    if (x + width > area.x + area.w) {
      x = area.x;
      y += kHeight + kGap;
    }
    const Rect place{x, y, width, kHeight};
    x += width + kGap;
    return ui.button(place, name, isOn);
  };
  for (std::size_t i = 0; i < kCount<Animation>; i++) {
    const auto animation = static_cast<Animation>(i);
    if (rules_.animations.isVersion(animation)) continue;
    // What does not go with these weapons is not offered.
    if (!missing(animation).empty()) continue;
    if (button(rules_.animations[animation].name, animation == animation_)) choose(animation);
  }
  x = area.x;
  y += kHeight + kGap;
  if (const auto& plays = rules_.animations[animation_].plays; plays.size() > 1)
    for (const Play& play : plays)
      if (button(play.name, rules_.animations[animation_].play(play_).name == play.name)) {
        play_ = play.name;
        seconds_ = 0;
        isPlaying_ = true;
      }
  return y + kHeight - area.y;
}

void Stage::drawFigure(Ui& ui, const Rect& area) {
  constexpr double kUnits = 107, kGround = 0.73;  // So many units of the world fit into the height.
  const double pixels = index_[shown_->size].scale;
  const double zoom = isPixelForPixel_ ? pixels / GetWindowScaleDPI().x : area.h / kUnits;
  const double tremble = isPlaying_ ? kind().trembleAt(seconds_, play_) / pixels : 0;
  ui.pushClip(area);
  renderer_.begin({area.x + area.w / 2, area.y + area.h * kGround, zoom});
  renderer_.submit(figure(facing_, frame_, {tremble, 0}));
  renderer_.end();
  if (isLoading_) ui.canvas().text("Loading sheets", area.x + 10, area.y + 10, 10, palette::text);
  ui.popClip();
}

void Stage::drawControls(Ui& ui, const Rect& area) {
  if (ui.button({area.x, area.y, 60, 24}, isPlaying_ ? "Pause" : "Play")) play();
  if (ui.button({area.x + 66, area.y, 100, 24}, "Previous frame")) showFrame(frame_ - 1);
  if (ui.button({area.x + 172, area.y, 80, 24}, "Next frame")) showFrame(frame_ + 1);
  ui.canvas().text("Frame " + std::to_string(frame_ + 1) + " / " + std::to_string(kind().frames), area.x + 264, area.y + 7, 10, palette::text);
  ui.slider({area.x + area.w - 180, area.y - 2, 180, 28}, "Speed", speed_, 0.1, 1.5, 0.1);

  if (ui.button({area.x, area.y + 32, 166, 24}, "Pixel for pixel", isPixelForPixel_)) isPixelForPixel_ = !isPixelForPixel_;
  const bool isLarge = size_ == kLargeSize;
  if (ui.button({area.x + 172, area.y + 32, 260, 24}, "233 px, only Idle Peace facing south", isLarge)) {
    size_ = isLarge ? SheetAdapter::kGameSize : kLargeSize;
    facing_ = Facing::South;
  }
}

std::optional<int> Stage::drawRow(Ui& ui, const Rect& area, const char* title, int count, int chosen, double zoom, const std::function<Figure(int, Vec2)>& make) {
  constexpr double kGround = 0.69;
  Canvas& canvas = ui.canvas();
  canvas.text(title, area.x, area.y - 14, 10, palette::muted);
  canvas.rect(area, kBackground, palette::border);
  const double cell = area.w / count;
  ui.pushClip(area);
  renderer_.begin({area.x, area.y + area.h * kGround, zoom});
  for (int i = 0; i < count; i++) renderer_.submit(make(i, {(i + 0.5) * cell / zoom, 0}));
  renderer_.end();
  canvas.rect({area.x + chosen * cell + 3, area.y + area.h - 4, cell - 6, 3}, palette::accent);
  ui.popClip();
  if (!ui.hovered(area) || !IsMouseButtonPressed(MOUSE_BUTTON_LEFT)) return std::nullopt;
  return std::min(count - 1, static_cast<int>((GetMousePosition().x - area.x) / cell));
}

}  // namespace nv::paperdoll
