// The Sheet Render adapter: shows characters from finished sheets in a window. It
// keeps the finished pictures of figures, so that figures that look the same
// share them, and most frames only draw one texture for each figure.
#pragma once
#include <string>

#include "rendering-layer/canvas.h"
#include "rendering-layer/paper-doll/figure-assembler.h"
#include "rendering-layer/recent-cache.h"
#include "rendering-layer/render-system.h"

namespace nv::paperdoll {

using RenderAdapter = BasicRenderAdapter<Figure>;
using RenderSystem = BasicRenderSystem<Figure>;

// Unpacks a PNG file. It is for SheetStore, and can run in any thread.
Picture unpackPng(const std::filesystem::path& file);

class SheetAdapter : public RenderAdapter {
 public:
  static constexpr int kGameSize = 180;

  SheetAdapter(Canvas& canvas, FigureAssembler& assembler) : canvas_(canvas), assembler_(assembler) {}
  void begin(const RenderView& view) override;
  // A figure whose sheets are not loaded yet is not drawn.
  void drawFigure(const Figure& figure) override;
  void end() override;
  void unload() { pictures_.clear(); }  // Call before the window closes.

  int sheetSize = kGameSize;

 private:
  struct Finished {
    Texture2D texture{};  // Without an id when there is nothing to see.
    Corner corner;
  };
  const Finished* finishedPicture(const Figure& figure);
  void drawShadow(const Figure& figure);

  static constexpr std::size_t kMemoryLimit = std::size_t{256} * 1024 * 1024;

  Canvas& canvas_;
  FigureAssembler& assembler_;
  RecentCache<std::string, Finished> pictures_{kMemoryLimit, [](Finished& f) { UnloadTexture(f.texture); }};
};

}  // namespace nv::paperdoll
