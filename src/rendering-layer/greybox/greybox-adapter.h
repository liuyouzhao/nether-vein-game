// The Greybox Render adapter: draws every item with code, on a Canvas. It keeps
// the finished pictures, because drawing all Layers again is slow.
#pragma once
#include "rendering-layer/canvas.h"
#include "rendering-layer/greybox/figure-pictures.h"
#include "rendering-layer/render-system.h"

namespace nv {

class GreyboxAdapter : public RenderAdapter {
 public:
  explicit GreyboxAdapter(Canvas& canvas) : canvas_(canvas) {}
  void begin(const RenderView& view) override;
  void drawFigure(const Figure& figure) override;
  void end() override;
  void unload() { pictures_.unload(); }  // Call before the window closes.

  // Off draws every figure from its Layers again.
  bool keepPictures = true;
  const greybox::FigurePictures& pictures() const { return pictures_; }

 private:
  Canvas& canvas_;
  greybox::FigurePictures pictures_;
};

}  // namespace nv
