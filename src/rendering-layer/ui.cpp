#include "rendering-layer/ui.h"

#include <rlgl.h>

#include <cstdio>
#include <cstdlib>

namespace nv {
namespace {

bool contains(const Rect& r, Vec2 p) { return p.x >= r.x && p.y >= r.y && p.x < r.x + r.w && p.y < r.y + r.h; }

}  // namespace

void Ui::beginFrame() {
  const Vector2 m = GetMousePosition();
  mouse_ = {m.x, m.y};
  pressed_ = IsMouseButtonPressed(MOUSE_BUTTON_LEFT);
  down_ = IsMouseButtonDown(MOUSE_BUTTON_LEFT);
  wheel_ = GetMouseWheelMove();
  if (!down_) activeSlider_.clear();
}

bool Ui::hovered(const Rect& r) const {
  if (!active_) return false;
  if (canvas_.clip() && !contains(*canvas_.clip(), mouse_)) return false;
  return contains(r, mouse_);
}

double Ui::beginScroll(const Rect& view, double contentSize, bool horizontal, double& offset) {
  if (hovered(view)) offset -= wheel_ * 40;
  offset = std::clamp(offset, 0.0, std::max(0.0, contentSize - (horizontal ? view.w : view.h)));
  pushClip(view);
  return offset;
}

bool Ui::iconButton(const IconButton& b) {
  const Rect& r = b.rect;
  const bool over = hovered(r);
  canvas_.rect(r, fade(b.back, over ? 0.95 : 0.7), hex(b.highlighted ? "#ffe9a9" : "#a47d50"), b.highlighted ? 2 : 1);
  canvas_.push();
  canvas_.translate(r.x + r.w / 2, r.y + r.h / 2);
  canvas_.scale(0.85, 0.85);
  if (!b.affordable) canvas_.multiplyAlpha(0.35);
  if (b.icon) b.icon(canvas_);
  canvas_.pop();
  if (b.owner) {
    const Rect badge{r.x + r.w - 23, r.y + r.h - 23, 22, 22};
    canvas_.rect(badge, hex("#14111e"));
    pushClip(badge);
    canvas_.push();
    canvas_.translate(badge.x + badge.w / 2, badge.y + badge.h / 2);
    b.owner(canvas_);
    canvas_.pop();
    popClip();
    canvas_.rect(badge, kNone, b.ownerColor, 1.5);
  }
  const double share = std::clamp(b.cooldownLeft / b.cooldown, 0.0, 1.0);
  canvas_.rect({r.x, r.y + r.h * (1 - share), r.w, r.h * share}, hex("#0a0810b0"));
  char left[16];
  std::snprintf(left, sizeof left, "%.1f", b.cooldownLeft);
  if (b.cooldownLeft > 0.35) canvas_.text(left, r.x + r.w / 2, r.y + 17, 20, WHITE, Align::Centre, true);
  canvas_.text(b.key, r.x + 4, r.y + 4, 10, hex("#f3e6d0"), Align::Left, true);
  canvas_.text(b.count, r.x + r.w - 5, r.y + 4, 10, hex("#f3e6d0"), Align::Right, true);
  canvas_.text(b.name, r.x + r.w / 2, r.y + r.h + 5, 10, hex(b.highlighted ? "#ffe9a9" : "#b9a58c"), Align::Centre);
  if (!b.available) canvas_.rect(r, hex("#0a0810c0"));
  return over && pressed_;
}

bool Ui::button(const Rect& r, const std::string& label, bool selected) {
  const bool over = hovered(r);
  canvas_.rect(r, selected ? hex("#2f5b8c") : over ? hex("#364860") : palette::control,
               selected ? palette::accent : palette::border);
  canvas_.text(label, r.x + r.w / 2, r.y + r.h / 2 - 5, 10, palette::text, Align::Centre);
  return over && pressed_;
}

bool Ui::slider(const Rect& r, const std::string& label, double& value, double min, double max,
                double step, const std::string& unit) {
  char number[32];
  std::snprintf(number, sizeof number, "%g", value);
  canvas_.text(label, r.x, r.y, 10, palette::muted);
  canvas_.text(number + unit, r.x + r.w, r.y, 10, palette::text, Align::Right);
  const Rect bar{r.x, r.y + 14, r.w, 14};
  if (hovered(bar) && pressed_) activeSlider_ = label;
  const double before = value;
  if (activeSlider_ == label) {
    const double share = std::clamp((mouse_.x - bar.x) / bar.w, 0.0, 1.0);
    value = std::clamp(min + std::round(share * (max - min) / step) * step, min, max);
  }
  const double x = bar.x + bar.w * (value - min) / (max - min);
  canvas_.rect({bar.x, bar.y + 5, bar.w, 4}, palette::control);
  canvas_.rect({bar.x, bar.y + 5, x - bar.x, 4}, palette::accent);
  canvas_.circle({x, bar.y + 7}, 6, palette::text);
  return value != before;
}

bool Ui::checkbox(const Rect& r, const std::string& label, bool& value) {
  canvas_.rect({r.x, r.y, 14, 14}, value ? palette::accent : palette::control, palette::border);
  if (value) canvas_.line(hex("#10202f"), 2, {r.x + 3, r.y + 7, r.x + 6, r.y + 10, r.x + 11, r.y + 4});
  canvas_.text(label, r.x + 21, r.y + 2, 10, palette::text);
  if (!hovered(r) || !pressed_) return false;
  value = !value;
  return true;
}

bool Ui::selector(const Rect& r, const std::vector<std::string>& options, int& index) {
  const int n = static_cast<int>(options.size()), before = index;
  if (button({r.x, r.y, 22, r.h}, "<")) index = (index + n - 1) % n;
  if (button({r.x + r.w - 22, r.y, 22, r.h}, ">")) index = (index + 1) % n;
  canvas_.rect({r.x + 22, r.y, r.w - 44, r.h}, palette::panel, palette::border);
  canvas_.text(options[index], r.x + r.w / 2, r.y + r.h / 2 - 5, 10, palette::text, Align::Centre);
  return index != before;
}

void Ui::meter(const Rect& r, double share, ::Color color, const std::string& label) {
  canvas_.rect(r, hex("#0c0a12e0"), hex("#5a4a42"));
  canvas_.rect({r.x + 1, r.y + 1, (r.w - 2) * std::clamp(share, 0.0, 1.0), r.h - 2}, color);
  if (!label.empty())
    canvas_.text(label, r.x + r.w / 2, r.y + r.h / 2 - 5, 10, hex("#fff6e6"), Align::Centre, true);
}

namespace {

// Only one thing may set the pace of the frames. On macOS, vsync waits for an
// uneven time on displays with a variable refresh rate, so frames are limited
// by time there. The system prevents tearing.
#ifdef __APPLE__
constexpr bool kVsync = false;
#else
constexpr bool kVsync = true;
#endif

// Follows the window when it moves to another display.
void limitFrameRate(int& limit) {
  if (kVsync) return;
  constexpr int kUnknown = 60;
  const int rate = GetMonitorRefreshRate(GetCurrentMonitor()), wanted = rate > 0 ? rate : kUnknown;
  if (wanted == limit) return;
  limit = wanted;
  SetTargetFPS(limit);
}

}  // namespace

void runWindow(const char* title, int width, int height, const std::function<void(double)>& frame,
               const std::function<void()>& setup, const std::function<void()>& shutdown) {
  const char* screenshot = std::getenv("NV_SCREENSHOT");
  const char* frames = std::getenv("NV_FRAMES");
  const int lastFrame = frames ? std::atoi(frames) : 120;
  SetTraceLogLevel(LOG_WARNING);
  SetConfigFlags(FLAG_MSAA_4X_HINT | FLAG_WINDOW_HIGHDPI | FLAG_WINDOW_RESIZABLE | (kVsync ? FLAG_VSYNC_HINT : 0));
  InitWindow(width, height, title);
  SetWindowMinSize(800, 560);
  SetExitKey(KEY_NULL);
  Canvas::disableCulling();
  if (setup) setup();
  int limit = 0;
  for (int i = 1; !WindowShouldClose(); i++) {
    limitFrameRate(limit);
    BeginDrawing();
    frame(screenshot ? 1.0 / 60 : GetFrameTime());
    if (screenshot && i == lastFrame) {
      EndDrawing();
      BeginDrawing();
      frame(0);
      rlDrawRenderBatchActive();  // Otherwise the last shapes are missing.
      const Image image = LoadImageFromScreen();
      ExportImage(image, screenshot);
      UnloadImage(image);
      EndDrawing();
      break;
    }
    EndDrawing();
  }
  if (shutdown) shutdown();
  CloseWindow();
}

}  // namespace nv
