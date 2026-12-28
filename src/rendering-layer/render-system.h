// Render system. See docs/modules/rendering-layer/render-system.md
// Collects what should be drawn in one picture, sorts it by depth and gives it
// to a Render adapter. It knows nothing about equipment, and it does not know
// how anything looks.
#pragma once
#include <vector>

#include "rendering-layer/figure.h"

namespace nv {

struct RenderView {
  double x = 0, y = 0, zoom = 1;
};

// Turns the items of a picture into pixels. To use other art, write another
// adapter. Nothing else has to change.
class RenderAdapter {
 public:
  virtual ~RenderAdapter() = default;
  virtual void begin(const RenderView& view) = 0;
  virtual void drawFigure(const Figure& figure) = 0;
  virtual void end() = 0;
};

class RenderSystem {
 public:
  explicit RenderSystem(RenderAdapter& adapter) : adapter_(&adapter) {}
  void useAdapter(RenderAdapter& adapter) { adapter_ = &adapter; }

  void begin(const RenderView& view = {});
  void submit(Figure figure) { figures_.push_back(std::move(figure)); }
  // Farther items are drawn first. Items at the same depth keep their order.
  void end();

 private:
  RenderAdapter* adapter_;
  RenderView view_;
  std::vector<Figure> figures_;
};

}  // namespace nv
