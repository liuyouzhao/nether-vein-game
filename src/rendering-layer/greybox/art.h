// How the Greybox adapter draws each art.
#pragma once
#include "rendering-layer/greybox/greybox-figure.h"

namespace nv::greybox {

// Adds the parts of one Layer to the figure. layer is its position in the
// figure, which decides what covers what on the same limb. Throws
// std::invalid_argument for an unknown art.
void addArt(GreyboxFigure& figure, const FigureLayer& art, int layer);

}  // namespace nv::greybox
