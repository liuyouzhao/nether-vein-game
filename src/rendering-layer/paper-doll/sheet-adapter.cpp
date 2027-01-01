#include "rendering-layer/paper-doll/sheet-adapter.h"

#include <cmath>
#include <numbers>
#include <stdexcept>

namespace nv::paperdoll {
namespace {

Texture2D makeTexture(const Picture& picture) {
  if (picture.pixels.empty()) return {};
  // raylib only reads the pixels.
  const Image image{const_cast<Pixel*>(picture.pixels.data()), picture.width, picture.height, 1, PIXELFORMAT_UNCOMPRESSED_R8G8B8A8};
  Texture2D texture = LoadTextureFromImage(image);
  // Most figures are shown smaller than their sheets.
  GenTextureMipmaps(&texture);
  SetTextureFilter(texture, TEXTURE_FILTER_TRILINEAR);
  SetTextureWrap(texture, TEXTURE_WRAP_CLAMP);  // Otherwise one edge would shine through at the other one.
  return texture;
}

}  // namespace

Picture unpackPng(const std::filesystem::path& file) {
  Image image = LoadImage(file.string().c_str());
  if (!image.data) throw std::runtime_error("Cannot load " + file.string());
  ImageFormat(&image, PIXELFORMAT_UNCOMPRESSED_R8G8B8A8);
  Picture picture = Picture::fromStraight(image.width, image.height, static_cast<const std::uint8_t*>(image.data));
  UnloadImage(image);
  return picture;
}

void SheetAdapter::begin(const RenderView& view) {
  canvas_.push();
  canvas_.translate(view.x, view.y);
  canvas_.scale(view.zoom, view.zoom);
}

void SheetAdapter::end() { canvas_.pop(); }

const SheetAdapter::Finished* SheetAdapter::finishedPicture(const Figure& figure) {
  const std::string look = std::to_string(sheetSize) + " " + figure.look();
  if (const Finished* found = pictures_.find(look)) return found;
  const std::optional<FigurePicture> made = assembler_.assemble(figure, sheetSize);
  if (!made) return nullptr;
  return &pictures_.add(look, {makeTexture(made->picture), made->corner}, made->picture.bytes());
}

void SheetAdapter::drawFigure(const Figure& figure) {
  const Finished* finished = finishedPicture(figure);
  // Without a texture, there are no sheets of this size for this Animation and Facing.
  if (!finished || !finished->texture.id) return;
  drawShadow(figure);

  const double density = GetWindowScaleDPI().x;  // Pixels in one unit of the window.
  const double scale = figure.scale * canvas_.scaleFactor() / assembler_.index()[sheetSize].scale;
  // The ground point is on a whole pixel, so that the picture stays sharp in its own size.
  const Vec2 ground = canvas_.toScreen(figure.at);
  const auto toWindow = [&](double place, int pixels) { return static_cast<float>(std::round(place * density) / density + pixels * scale); };
  const Texture2D& t = finished->texture;
  const float width = static_cast<float>(t.width), height = static_cast<float>(t.height);
  const Rectangle to{toWindow(ground.x, finished->corner.x), toWindow(ground.y, finished->corner.y), width * static_cast<float>(scale), height * static_cast<float>(scale)};
  const auto light = static_cast<unsigned char>(std::lround(255 * canvas_.alpha()));
  BeginBlendMode(BLEND_ALPHA_PREMULTIPLY);
  DrawTexturePro(t, {0, 0, width, height}, to, {0, 0}, 0, {light, light, light, light});
  EndBlendMode();
}

// A soft shadow on the ground. It follows a body that falls, and becomes larger.
void SheetAdapter::drawShadow(const Figure& figure) {
  constexpr double kFlatten = 0.53, kRadius = 13, kRadiusLying = 15, kToTheMiddle = 0.42, kCore = 0.45;
  const auto [fall, height, stance] = assembler_.index().poseOf(figure.type, figure.animation, figure.frame);
  const double angle = static_cast<double>(indexOf(figure.facing)) * std::numbers::pi / 4, along = -height * kToTheMiddle * fall * std::numbers::sqrt2 / 2;
  const double radius = kRadius + kRadiusLying * std::abs(fall);
  canvas_.push();
  canvas_.translate(figure.at.x, figure.at.y);
  canvas_.scale(figure.scale, figure.scale);
  canvas_.translate(along * (std::cos(angle) - std::sin(angle)), along * (std::cos(angle) + std::sin(angle)) * kFlatten);
  canvas_.scale(1, kFlatten);
  canvas_.ring(0, 0, 0, hex("#040308cc"), radius * kCore, hex("#04030888"));
  canvas_.ring(0, 0, radius * kCore, hex("#04030888"), radius, hex("#04030800"));
  canvas_.pop();
}

}  // namespace nv::paperdoll
