#include "rendering-layer/greybox/figure-pictures.h"

#include <rlgl.h>

namespace nv::greybox {
namespace {

// Every pixel of a picture is the average of 2 x 2 pixels, for smooth edges.
constexpr int kSmooth = 2;
// Room around the ground point for the largest pose, at scale 1.
constexpr double kSide = 100, kAbove = 140, kBelow = 70;

int pixels(double size, double scale) { return static_cast<int>(std::ceil(size * scale)); }

}  // namespace

std::size_t FigureHash::operator()(const Figure& f) const {
  std::size_t h = 0;
  const auto mix = [&h](std::size_t v) { h ^= v + 0x9e3779b97f4a7c15ULL + (h << 6) + (h >> 2); };
  mix(std::hash<double>{}(f.scale));
  for (int v : {f.facing, static_cast<int>(f.animation), f.frame, static_cast<int>(f.attackHand), static_cast<int>(f.body)}) mix(static_cast<std::size_t>(v));
  for (const FigureLayer& l : f.layers) {
    mix(std::hash<std::string_view>{}(l.art));
    mix(l.tint);
  }
  return h;
}

const FigurePicture& FigurePictures::get(const Figure& look, const Draw& draw) {
  if (const FigurePicture* found = pictures_.find(look)) return *found;
  const FigurePicture made = make(look, draw);
  return pictures_.add(look, made, static_cast<std::size_t>(made.texture.width) * static_cast<std::size_t>(made.texture.height) * 4);
}

FigurePicture FigurePictures::make(const Figure& look, const Draw& draw) {
  const int side = pixels(kSide, look.scale), above = pixels(kAbove, look.scale), below = pixels(kBelow, look.scale);
  const int width = 2 * side * kSmooth, height = (above + below) * kSmooth;
  if (sheet_.texture.width < width || sheet_.texture.height < height) {
    if (sheet_.id) UnloadRenderTexture(sheet_);
    sheet_ = LoadRenderTexture(width, height);
    SetTextureFilter(sheet_.texture, TEXTURE_FILTER_BILINEAR);
  }

  BeginTextureMode(sheet_);
  ClearBackground(kNone);
  // The colours in the texture are multiplied by their alpha.
  rlSetBlendFactorsSeparate(RL_SRC_ALPHA, RL_ONE_MINUS_SRC_ALPHA, RL_ONE, RL_ONE_MINUS_SRC_ALPHA, RL_FUNC_ADD, RL_FUNC_ADD);
  BeginBlendMode(BLEND_CUSTOM_SEPARATE);
  Canvas canvas;
  canvas.scale(kSmooth, kSmooth);
  canvas.translate(side, above);
  draw(canvas, look);
  EndBlendMode();
  EndTextureMode();

  // Keep only the part that was drawn.
  const Rect used = canvas.covered();
  const int x0 = std::max(0, static_cast<int>(std::floor(used.x / kSmooth))), y0 = std::max(0, static_cast<int>(std::floor(used.y / kSmooth)));
  const int x1 = std::min(2 * side, pixels(used.x + used.w, 1.0 / kSmooth)), y1 = std::min(above + below, pixels(used.y + used.h, 1.0 / kSmooth));
  FigurePicture made;
  made.left = x0 - side;
  made.top = y0 - above;
  Texture2D& t = made.texture;
  t = {0, x1 - x0, y1 - y0, 1, PIXELFORMAT_UNCOMPRESSED_R8G8B8A8};
  t.id = rlLoadTexture(nullptr, t.width, t.height, t.format, t.mipmaps);
  if (!target_) target_ = rlLoadFramebuffer();
  rlFramebufferAttach(target_, t.id, RL_ATTACHMENT_COLOR_CHANNEL0, RL_ATTACHMENT_TEXTURE2D, 0);

  BeginTextureMode({target_, t, {}});
  ClearBackground(kNone);
  BeginBlendMode(BLEND_ALPHA_PREMULTIPLY);
  // Textures that were drawn into are upside down, so the height is negative.
  const float w = static_cast<float>(t.width), h = static_cast<float>(t.height);
  const Rectangle from{static_cast<float>(x0 * kSmooth), static_cast<float>(sheet_.texture.height - y1 * kSmooth), w * kSmooth, -h * kSmooth};
  DrawTexturePro(sheet_.texture, from, {0, 0, w, h}, {0, 0}, 0, WHITE);
  EndBlendMode();
  EndTextureMode();
  return made;
}

void FigurePictures::unload() {
  pictures_.clear();
  if (sheet_.id) UnloadRenderTexture(sheet_);
  if (target_) rlUnloadFramebuffer(target_);
  sheet_ = {};
  target_ = 0;
}

}  // namespace nv::greybox
