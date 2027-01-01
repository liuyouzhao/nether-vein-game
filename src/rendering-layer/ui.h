// UI widgets. See docs/modules/rendering-layer/ui.md
#pragma once
#include <functional>
#include <string>
#include <vector>

#include "rendering-layer/canvas.h"

namespace nv {

namespace palette {
inline const ::Color panel = hex("#17202b");
inline const ::Color border = hex("#3a4a5c");
inline const ::Color control = hex("#2a3848");
inline const ::Color accent = hex("#77b4fa");
inline const ::Color text = hex("#e2eaf2");
inline const ::Color muted = hex("#93a5b8");
}  // namespace palette

// A square button with an icon, a cooldown and an optional owner, such as a skill.
struct IconButton {
  Rect rect;
  std::string name;   // Below the icon.
  std::string key;    // Upper left corner.
  std::string count;  // Upper right corner.
  ::Color back = palette::control;
  std::function<void(Canvas&)> icon;   // Drawn around the origin, about 50 units wide.
  std::function<void(Canvas&)> owner;  // Small picture in the lower right corner.
  ::Color ownerColor = kNone;
  double cooldownLeft = 0, cooldown = 1;
  bool affordable = true;
  bool available = true;    // False greys the button out, for example for a dead owner.
  bool highlighted = false;
};

// Immediate-mode widgets. Each call draws the widget and returns its result.
class Ui {
 public:
  explicit Ui(Canvas& canvas) : canvas_(canvas) {}
  void beginFrame();  // Call once per frame, before the widgets.
  // While it is not active, widgets are drawn but do not react. This is for everything below an open window.
  void setActive(bool active) { active_ = active; }

  bool button(const Rect& r, const std::string& label, bool selected = false);
  // True when the value changed. The label and value are drawn above the bar.
  bool slider(const Rect& r, const std::string& label, double& value, double min, double max,
              double step, const std::string& unit = "");
  bool checkbox(const Rect& r, const std::string& label, bool& value);
  // Shows the current option between a previous and a next button.
  bool selector(const Rect& r, const std::vector<std::string>& options, int& index);
  void meter(const Rect& r, double share, ::Color fill, const std::string& label = "");

  bool iconButton(const IconButton& b);

  // Limits drawing and the mouse to an area. Areas can be nested.
  void pushClip(const Rect& r) { canvas_.pushClip(r); }
  void popClip() { canvas_.popClip(); }
  // Clips to the view and scrolls its content with the mouse wheel. Returns the
  // offset to subtract from positions. End with popClip().
  double beginScroll(const Rect& view, double contentSize, bool horizontal, double& offset);

  bool hovered(const Rect& r) const;
  Canvas& canvas() { return canvas_; }

 private:
  Canvas& canvas_;
  Vec2 mouse_;
  bool pressed_ = false, down_ = false, active_ = true;
  double wheel_ = 0;
  std::string activeSlider_;
};

// Opens a window and runs a frame callback until it is closed. For automated
// checks, NV_SCREENSHOT=<file.png> saves frame NV_FRAMES (default 120) and exits.
void runWindow(const char* title, int width, int height, const std::function<void(double dt)>& frame,
               const std::function<void()>& setup = nullptr,
               const std::function<void()>& shutdown = nullptr);

}  // namespace nv
