#include "rendering-layer/greybox/greybox-adapter.h"

#include "rendering-layer/greybox/art.h"

namespace nv {
namespace {

void drawLayers(Canvas& canvas, const Figure& figure) {
  canvas.push();
  canvas.translate(figure.at.x, figure.at.y);
  canvas.scale(figure.scale, figure.scale);
  greybox::GreyboxFigure model(canvas, figure);
  // The shadow follows a figure that falls.
  const double lying = std::sin(model.pose.fall);
  const Vec2 centre = lying > 0 ? model.screen({0, 0, 24 * lying}) + Vec2{0, 5 * lying} : Vec2{};
  canvas.oval(centre.x, centre.y, 15 + 9 * lying, 7 + 3 * lying, hex("#05050b88"));
  for (std::size_t i = 0; i < figure.layers.size(); i++) greybox::addArt(model, figure.layers[i], static_cast<int>(i));
  model.draw();
  canvas.pop();
}

}  // namespace

void GreyboxAdapter::begin(const RenderView& view) {
  canvas_.push();
  canvas_.translate(view.x, view.y);
  canvas_.scale(view.zoom, view.zoom);
}
void GreyboxAdapter::end() { canvas_.pop(); }

void GreyboxAdapter::drawFigure(const Figure& figure) {
  const double density = GetWindowScaleDPI().x;  // Pixels in one unit of the window.
  Figure look = figure;
  look.at = {};
  look.scale = figure.scale * canvas_.scaleFactor() * density;
  if (!keepPictures || look.scale > greybox::FigurePictures::kLargestScale) return drawLayers(canvas_, figure);

  canvas_.suspendClip();
  const greybox::FigurePicture& picture = pictures_.get(look, drawLayers);
  canvas_.resumeClip();
  // On whole pixels, so that the picture stays sharp.
  const Vec2 ground = canvas_.toScreen(figure.at);
  const Texture2D& t = picture.texture;
  const Rectangle to{static_cast<float>((std::round(ground.x * density) + picture.left) / density),
                     static_cast<float>((std::round(ground.y * density) + picture.top) / density),
                     static_cast<float>(t.width / density), static_cast<float>(t.height / density)};
  const auto light = static_cast<unsigned char>(std::lround(255 * canvas_.alpha()));
  BeginBlendMode(BLEND_ALPHA_PREMULTIPLY);
  DrawTexturePro(t, {0, 0, static_cast<float>(t.width), static_cast<float>(-t.height)}, to, {0, 0}, 0, {light, light, light, light});
  EndBlendMode();
}

}  // namespace nv
