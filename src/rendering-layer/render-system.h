// Render system. See docs/modules/rendering-layer/render-system.md
// Collects what should be drawn in one picture, sorts it by depth and gives it
// to a Render adapter. It knows nothing about equipment, and it does not know
// how anything looks.
//
// FigureType is any struct with a place "at". There are two kinds of figures: that
// of the Greybox characters, and that of the Paper Doll with finished sheets.
#pragma once
#include <algorithm>
#include <utility>
#include <vector>

#include "rendering-layer/figure.h"

namespace nv {

struct RenderView {
  double x = 0, y = 0, zoom = 1;
};

// Turns the items of a picture into pixels. To use other art, write another
// adapter. Nothing else has to change.
template <class FigureType>
class BasicRenderAdapter {
 public:
  virtual ~BasicRenderAdapter() = default;
  virtual void begin(const RenderView& view) = 0;
  virtual void drawFigure(const FigureType& figure) = 0;
  virtual void end() = 0;
};

template <class FigureType>
class BasicRenderSystem {
 public:
  using Adapter = BasicRenderAdapter<FigureType>;
  explicit BasicRenderSystem(Adapter& adapter) : adapter_(&adapter) {}
  void useAdapter(Adapter& adapter) { adapter_ = &adapter; }

  void begin(const RenderView& view = {}) {
    view_ = view;
    figures_.clear();
  }
  void submit(FigureType figure) { figures_.push_back(std::move(figure)); }
  // Farther items are drawn first. Items at the same depth keep their order.
  void end() {
    std::stable_sort(figures_.begin(), figures_.end(), [](const FigureType& a, const FigureType& b) { return a.at.y < b.at.y; });
    adapter_->begin(view_);
    for (const FigureType& figure : figures_) adapter_->drawFigure(figure);
    adapter_->end();
  }

 private:
  Adapter* adapter_;
  RenderView view_;
  std::vector<FigureType> figures_;
};

using RenderAdapter = BasicRenderAdapter<Figure>;
using RenderSystem = BasicRenderSystem<Figure>;

}  // namespace nv
