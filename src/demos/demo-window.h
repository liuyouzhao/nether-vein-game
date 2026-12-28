// Shared layout of the six demo programs: a map on the left with a toolbar and
// a legend, and a panel with values and settings on the right.
#pragma once
#include <string>
#include <vector>

#include "rendering-layer/ui.h"

namespace nv {

class DemoWindow {
 public:
  DemoWindow(std::string title, std::string subtitle, double mapWidth, double mapHeight)
      : title_(std::move(title)), subtitle_(std::move(subtitle)), map_{20, 88, mapWidth, mapHeight} {}

  int width() const { return static_cast<int>(map_.w) + 20 + 280 + 20; }
  int height() const { return static_cast<int>(map_.h) + 88 + 48; }

  void begin();

  // Toolbar, from left to right.
  bool toolButton(const std::string& label, bool selected = false);
  bool toolSelector(const std::vector<std::string>& options, int& index, double width = 170);

  // Map coordinates start at the top left corner of the map.
  bool mouseOnMap() const { return ui.hovered(map_); }
  bool mapPressed() const { return mouseOnMap() && IsMouseButtonPressed(MOUSE_BUTTON_LEFT); }
  bool mapDragged() const { return mouseOnMap() && IsMouseButtonDown(MOUSE_BUTTON_LEFT); }
  Vec2 mapMouse() const;
  void beginMap(::Color background);
  void endMap();
  void clip(const Rect& r);  // Limits drawing to part of the map.
  void unclip();

  // Below the map.
  void legend(::Color color, const std::string& label);

  // Panel, from top to bottom.
  void heading(const std::string& label);
  void value(const std::string& label, const std::string& text, ::Color color = palette::text);
  bool slider(const std::string& label, double& v, double min, double max, double step,
              const std::string& unit = "");
  bool checkbox(const std::string& label, bool& v);
  bool selector(const std::string& label, const std::vector<std::string>& options, int& index);
  bool panelButton(const std::string& label);
  void note(const std::string& text, ::Color color = palette::muted);

  Canvas canvas;
  Ui ui{canvas};

 private:
  std::string title_, subtitle_;
  Rect map_;
  double toolX_ = 0, legendX_ = 0, panelY_ = 0;
  double panelX() const { return map_.x + map_.w + 20; }
  static constexpr double kPanelWidth = 260;
};

std::string number(double v, int decimals = 0);
void drawGrid(Canvas& c, double width, double height, double step, ::Color color);
void drawWallRect(DemoWindow& w, const Rect& r);

}  // namespace nv
