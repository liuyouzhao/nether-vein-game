// Finished pictures of Greybox figures. All Layers of a figure are drawn once
// into one texture. Figures that look the same share it.
#pragma once
#include "rendering-layer/canvas.h"
#include "rendering-layer/figure.h"
#include "rendering-layer/greybox/recent-cache.h"

namespace nv::greybox {

// Sizes are in pixels of the screen, not in units of the window.
struct FigurePicture {
  Texture2D texture{};
  int left = 0, top = 0;  // From the ground point to the upper left corner.
};

struct FigureHash {
  std::size_t operator()(const Figure& f) const;
};

class FigurePictures {
 public:
  using Draw = std::function<void(Canvas&, const Figure&)>;

  // Larger figures are not worth a picture, for example a big preview.
  static constexpr double kLargestScale = 6;

  // The figure stands at (0, 0) and its scale is in pixels. If there is no
  // picture yet, draw is called to make it.
  const FigurePicture& get(const Figure& look, const Draw& draw);
  // Call before the window closes.
  void unload();

  std::size_t count() const { return pictures_.count(); }
  std::size_t bytes() const { return pictures_.size(); }

 private:
  FigurePicture make(const Figure& look, const Draw& draw);

  static constexpr std::size_t kMemoryLimit = 128 * 1024 * 1024;
  RecentCache<Figure, FigurePicture, FigureHash> pictures_{kMemoryLimit, [](FigurePicture& p) { UnloadTexture(p.texture); }};
  RenderTexture2D sheet_{};   // A figure is first drawn here, twice as large.
  unsigned int target_ = 0;  // Framebuffer to fill the texture of a picture.
};

}  // namespace nv::greybox
