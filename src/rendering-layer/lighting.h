// Lighting. See docs/modules/rendering-layer/lighting.md
// As in the HTML demo, light is imitated with gradients. No shadows are cast.
#pragma once
#include "rendering-layer/canvas.h"

namespace nv {

void drawTorchLight(Canvas& c, double x, double y);
void drawTorch(Canvas& c, double x, double y, double height, double clock);
void drawHeroLight(Canvas& c, double x, double y);
void drawVignette(Canvas& c, double width, double height);
void drawDamageFlash(Canvas& c, double width, double height, double strength);

}  // namespace nv
