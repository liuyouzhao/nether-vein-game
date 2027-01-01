#include "rendering-layer/paper-doll/figure-assembler.h"

#include <algorithm>

namespace nv::paperdoll {
namespace {

constexpr int kHalfSolid = 127;

// A rectangle around the ground point, in pixels.
struct Area {
  int left = 0, top = 0, width = 0, height = 0;
};

Area areaAround(const auto& cells) {
  Area area;
  if (cells.empty()) return area;
  int left = 1 << 20, top = left, right = -left, bottom = -left;
  for (const auto& [corner, picture] : cells) {
    left = std::min(left, corner.x);
    top = std::min(top, corner.y);
    right = std::max(right, corner.x + picture->width);
    bottom = std::max(bottom, corner.y + picture->height);
  }
  return {left, top, right - left, bottom - top};
}

}  // namespace

std::optional<FigurePicture> FigureAssembler::assemble(const Figure& figure, int size) {
  const SheetSize& sheets = index_[size];
  const int row = sheets.rowOf(figure.facing);
  if (row < 0) return FigurePicture{};
  const int cellNumber = row * rules_.animations[figure.animation].frames + figure.frame;

  std::vector<Cell> cells;
  bool isComplete = true;
  for (SheetUse& use : listSheets(figure, rules_, index_, sheets)) {
    const Corner corner = use.sheet->corners[cellNumber];
    if (isEmpty(corner)) continue;
    const std::shared_ptr<const Picture> sheet = store_.find(size, use.name);
    isComplete &= sheet != nullptr;
    if (!isComplete) continue;  // Still asks for the others.
    const auto [width, height] = std::pair{use.sheet->width, use.sheet->height};
    Picture picture = sheet->part(figure.frame * width, row * height, width, height);
    if (use.tint) {
      const Tint painted = index_.groundColour(use.ground);
      if (use.ground == Ground::Stone) tintStone(picture, *use.tint, painted);
      else multiply(picture, factorFor(*use.tint, painted));
    }
    cells.push_back({std::move(use), corner, std::move(picture)});
  }
  if (!isComplete) return std::nullopt;
  cutHoles(cells, figure, sheets.scale);

  std::vector<std::pair<Corner, const Picture*>> places;
  for (const Cell& cell : cells) places.emplace_back(cell.corner, &cell.picture);
  const Area area = areaAround(places);
  FigurePicture out{Picture(area.width, area.height), {area.left, area.top}};
  for (const Cell& cell : cells) out.picture.put(cell.picture, cell.corner.x - area.left, cell.corner.y - area.top, cell.use.opacity);
  return out;
}

bool FigureAssembler::prepare(const Figure& figure, int size) {
  const SheetSize& sheets = index_[size];
  bool isReady = true;
  Figure moment = figure;
  // Some sheets are only shown in some Facings and frames.
  std::unordered_set<std::string> asked;
  for (const Facing facing : sheets.facings)
    for (int frame = 0; frame < rules_.animations[figure.animation].frames; frame++) {
      moment.facing = facing;
      moment.frame = frame;
      for (const SheetUse& use : listSheets(moment, rules_, index_, sheets))
        if (asked.insert(use.name).second) isReady &= store_.find(size, use.name) != nullptr;
    }
  return isReady;
}

// ---- Holes ----

namespace {

// Where some cells are, seen from the area of the thing that gets a hole.
Mask maskOf(const auto& cells, const Area& area, int least = kHalfSolid) {
  Picture all(area.width, area.height);
  for (const auto* cell : cells) all.put(cell->picture, cell->corner.x - area.left, cell->corner.y - area.top);
  Mask mask(area.width, area.height);
  for (std::size_t i = 0; i < all.pixels.size(); i++) mask.on[i] = all.pixels[i].a > least;
  return mask;
}

Area areaOf(const auto& cells) {
  std::vector<std::pair<Corner, const Picture*>> places;
  for (const auto* cell : cells) places.emplace_back(cell->corner, &cell->picture);
  return areaAround(places);
}

void cut(const auto& cells, const Mask& hole, const Area& area) {
  for (auto* cell : cells)
    for (int y = 0; y < cell->picture.height; y++)
      for (int x = 0; x < cell->picture.width; x++) {
        const int inHole = (cell->corner.y - area.top + y) * hole.width + cell->corner.x - area.left + x;
        if (hole.on[static_cast<std::size_t>(inHole)]) cell->picture.row(y)[x] = {};
      }
}

// The cells for which a condition is true.
auto cellsWhere(auto& cells, const auto& condition) {
  std::vector<decltype(cells.data())> out;
  for (auto& cell : cells)
    if (condition(cell)) out.push_back(&cell);
  return out;
}

bool isHeld(DrawStep step) { return step == DrawStep::MainHand || step == DrawStep::OffHand; }

}  // namespace

void FigureAssembler::cutHoles(std::vector<Cell>& cells, const Figure& figure, double unit) const {
  const DrawContext context = drawContextOf(figure, index_);
  const FigureLayer* cloak = coveringCloak(figure);
  Cells cloaks;
  for (const Cell& cell : cells)
    if (cell.use.kind == SheetKind::Cloak) cloaks.push_back(&cell);
  if (cloak && rules_.drawOrder.heldHoleBehindCloak(context))
    for (const Hand hand : kHands) cutHeldHole(cells, stepOf(hand), cloaks, unit);
  if ((cloak && rules_.drawOrder.waistInCloak(context)) || rules_.drawOrder.heldBackBeforeWaist(context))
    cutWaistHole(cells, context, cloaks, cloak && isRobe(*cloak));
}

void FigureAssembler::cutHeldHole(std::vector<Cell>& cells, DrawStep hand, const Cells& cloaks, double unit) {
  const auto items = cellsWhere(cells, [&](const Cell& cell) { return cell.use.step == hand; });
  if (items.empty() || cloaks.empty()) return;
  const Area area = areaOf(items);
  cut(items, heldHole(maskOf(items, area), maskOf(cloaks, area), unit), area);
}

void FigureAssembler::cutWaistHole(std::vector<Cell>& cells, const DrawContext& context, const Cells& cloaks, bool isRobe) const {
  const auto things = cellsWhere(cells, [](const Cell& cell) { return cell.use.step == DrawStep::Waist; });
  if (things.empty()) return;
  const Area area = areaOf(things);
  const auto isBeforeThing = [&](const Cell& cell) { return &cell < things.front(); };

  // Inside a cloak, the thing is only seen beside the part of the cloak in front of it.
  const auto inFront = cellsWhere(cells, [](const Cell& cell) { return cell.use.kind == SheetKind::CloakOver; });
  const bool isInside = isRobe && rules_.drawOrder.waistInCloak(context);
  Mask hole = waistHole(maskOf(things, area, 0), maskOf(inFront, area), maskOf(isInside ? cloaks : Cells{}, area));

  // What a hand holds can be closer than the thing, but be drawn before it.
  hole.add(maskOf(cellsWhere(cells, [&](const Cell& cell) {
                    if (!isBeforeThing(cell) || !isHeld(cell.use.step)) return false;
                    return rules_.drawOrder.heldBeforeWaist(cell.use.step == DrawStep::MainHand ? Hand::Main : Hand::Off, context);
                  }),
                  area));

  // The same for the left hand behind the body. Only what the body and the clothes do not cover counts.
  if (rules_.drawOrder.heldBackBeforeWaist(context)) {
    const std::string leftHand = "-" + std::string(idOf(Hand::Off)) + "-";
    const auto behind = cellsWhere(cells, [&](const Cell& cell) { return cell.use.kind == SheetKind::HeldBack && cell.use.name.find(leftHand) != std::string::npos; });
    if (!behind.empty()) {
      Mask seen = maskOf(behind, area);
      seen.remove(maskOf(cellsWhere(cells, [&](const Cell& cell) { return &cell > behind.back() && isBeforeThing(cell) && !isHeld(cell.use.step); }), area));
      hole.add(seen);
    }
  }
  cut(things, hole, area);
}

}  // namespace nv::paperdoll
