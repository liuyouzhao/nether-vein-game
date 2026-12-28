#include "rendering-layer/render-system.h"

#include <algorithm>

namespace nv {

void RenderSystem::begin(const RenderView& view) {
  view_ = view;
  figures_.clear();
}

void RenderSystem::end() {
  std::stable_sort(figures_.begin(), figures_.end(), [](const Figure& a, const Figure& b) { return a.at.y < b.at.y; });
  adapter_->begin(view_);
  for (const Figure& f : figures_) adapter_->drawFigure(f);
  adapter_->end();
}

}  // namespace nv
