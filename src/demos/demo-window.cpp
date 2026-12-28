#include "demos/demo-window.h"

#include <cstdio>

namespace nv {

void DemoWindow::begin() {
  ClearBackground(hex("#111922"));
  ui.beginFrame();
  canvas.text(title_, 20, 12, 20, palette::text);
  canvas.text(subtitle_, 20, 36, 10, palette::muted);
  toolX_ = legendX_ = map_.x;
  panelY_ = 56;
  canvas.rect({panelX(), 48, kPanelWidth, map_.y + map_.h - 48}, palette::panel, palette::border);
}

bool DemoWindow::toolButton(const std::string& label, bool selected) {
  const double w = Canvas::textWidth(label, 10) + 24;
  const Rect r{toolX_, 56, w, 24};
  toolX_ += w + 6;
  return ui.button(r, label, selected);
}
bool DemoWindow::toolSelector(const std::vector<std::string>& options, int& index, double w) {
  const Rect r{toolX_, 56, w, 24};
  toolX_ += w + 6;
  return ui.selector(r, options, index);
}

Vec2 DemoWindow::mapMouse() const {
  const Vector2 m = GetMousePosition();
  return {m.x - map_.x, m.y - map_.y};
}
void DemoWindow::beginMap(::Color background) {
  canvas.rect(map_, background);
  BeginScissorMode(static_cast<int>(map_.x), static_cast<int>(map_.y), static_cast<int>(map_.w),
                   static_cast<int>(map_.h));
  canvas.push();
  canvas.translate(map_.x, map_.y);
}
void DemoWindow::endMap() {
  canvas.pop();
  EndScissorMode();
  canvas.rect(map_, kNone, palette::border);
}
void DemoWindow::clip(const Rect& r) {
  const double x0 = std::max(0.0, r.x), y0 = std::max(0.0, r.y);
  const double x1 = std::min(map_.w, r.x + r.w), y1 = std::min(map_.h, r.y + r.h);
  EndScissorMode();
  BeginScissorMode(static_cast<int>(map_.x + x0), static_cast<int>(map_.y + y0),
                   static_cast<int>(std::max(0.0, x1 - x0)), static_cast<int>(std::max(0.0, y1 - y0)));
}
void DemoWindow::unclip() { clip({0, 0, map_.w, map_.h}); }

void DemoWindow::legend(::Color color, const std::string& label) {
  const double y = map_.y + map_.h + 20;
  if (color.a) {
    canvas.circle({legendX_ + 5, y}, 5, color);
    legendX_ += 16;
  }
  canvas.text(label, legendX_, y - 5, 10, palette::muted);
  legendX_ += Canvas::textWidth(label, 10) + 18;
}

void DemoWindow::heading(const std::string& label) {
  canvas.text(label, panelX() + 14, panelY_ + 6, 20, palette::text);
  panelY_ += 34;
}
void DemoWindow::value(const std::string& label, const std::string& text, ::Color color) {
  canvas.text(label, panelX() + 14, panelY_, 10, palette::muted);
  canvas.text(text, panelX() + kPanelWidth - 14, panelY_, 10, color, Align::Right);
  panelY_ += 19;
}
bool DemoWindow::slider(const std::string& label, double& v, double min, double max, double step,
                        const std::string& unit) {
  const Rect r{panelX() + 14, panelY_, kPanelWidth - 28, 28};
  panelY_ += 38;
  return ui.slider(r, label, v, min, max, step, unit);
}
bool DemoWindow::checkbox(const std::string& label, bool& v) {
  const Rect r{panelX() + 14, panelY_, kPanelWidth - 28, 16};
  panelY_ += 24;
  return ui.checkbox(r, label, v);
}
bool DemoWindow::selector(const std::string& label, const std::vector<std::string>& options,
                          int& index) {
  canvas.text(label, panelX() + 14, panelY_, 10, palette::muted);
  const Rect r{panelX() + 14, panelY_ + 14, kPanelWidth - 28, 22};
  panelY_ += 46;
  return ui.selector(r, options, index);
}
bool DemoWindow::panelButton(const std::string& label) {
  const Rect r{panelX() + 14, panelY_, kPanelWidth - 28, 26};
  panelY_ += 34;
  return ui.button(r, label);
}
void DemoWindow::note(const std::string& text, ::Color color) {
  panelY_ += 4 + canvas.wrappedText(text, panelX() + 14, panelY_ + 2, kPanelWidth - 28, 10, color);
}

std::string number(double v, int decimals) {
  char text[32];
  std::snprintf(text, sizeof text, "%.*f", decimals, v);
  return text;
}

void drawGrid(Canvas& c, double width, double height, double step, ::Color color) {
  for (double x = 0; x <= width; x += step) c.line(color, 1, {x, 0, x, height});
  for (double y = 0; y <= height; y += step) c.line(color, 1, {0, y, width, y});
}

void drawWallRect(DemoWindow& w, const Rect& r) {
  w.canvas.rect(r, hex("#4a5867"));
  w.clip(r);
  for (double x = r.x - r.h; x < r.x + r.w; x += 15)
    w.canvas.line(hex("#aabed013"), 1, {x, r.y + r.h, x + r.h, r.y});
  w.unclip();
  w.canvas.rect({r.x + 1, r.y + 1, r.w - 2, r.h - 2}, kNone, hex("#78899b"), 2);
}

}  // namespace nv
