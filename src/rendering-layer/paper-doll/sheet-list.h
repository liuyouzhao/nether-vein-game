// Which sheets a figure needs, from back to front. This is the only place that
// knows how the sheets are named, and which parts of an item have sheets of
// their own. The order itself is in draw-order.h
#pragma once
#include <string>
#include <vector>

#include "rendering-layer/paper-doll/figure.h"
#include "rendering-layer/paper-doll/rules.h"
#include "rendering-layer/paper-doll/sheet-index.h"

namespace nv::paperdoll {

// The kinds of sheets that other code asks for. The others are only names.
enum class SheetKind { Cloak, CloakOver, HeldBack, Other };

struct SheetUse {
  std::string name;  // For example torso/female-slit-dress/run
  const Sheet* sheet = nullptr;
  SheetKind kind = SheetKind::Other;
  DrawStep step = DrawStep::Body;
  std::optional<Tint> tint;  // Without it, the picture stays as it was painted.
  Ground ground = Ground::Light;
  double opacity = 1;
};

// What the draw order has to know about a figure.
DrawContext drawContextOf(const Figure& figure, const SheetIndex& index);
// The cloak or robe of a figure, or nothing when nothing covers its body.
const FigureLayer* coveringCloak(const Figure& figure);
bool isRobe(const FigureLayer& cloak);

// Only has sheets that exist. What was never painted is not drawn.
std::vector<SheetUse> listSheets(const Figure& figure, const Rules& rules, const SheetIndex& index, const SheetSize& size);

}  // namespace nv::paperdoll
