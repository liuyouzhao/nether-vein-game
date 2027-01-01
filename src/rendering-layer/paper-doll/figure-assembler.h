// Puts the sheets of a figure on each other and makes one picture of it. It paints
// nothing itself, and needs no window.
#pragma once
#include <memory>
#include <optional>
#include <unordered_map>

#include "rendering-layer/paper-doll/figure.h"
#include "rendering-layer/paper-doll/holes.h"
#include "rendering-layer/paper-doll/picture.h"
#include "rendering-layer/paper-doll/rules.h"
#include "rendering-layer/paper-doll/sheet-index.h"
#include "rendering-layer/paper-doll/sheet-list.h"
#include "rendering-layer/paper-doll/sheet-store.h"

namespace nv::paperdoll {

// A whole figure, in the size of its sheets. Empty when nothing of it was painted.
struct FigurePicture {
  Picture picture;
  Corner corner;  // From the ground point between the feet.
};

class FigureAssembler {
 public:
  FigureAssembler(const Rules& rules, const SheetIndex& index, SheetStore& store) : rules_(rules), index_(index), store_(store) {}

  // Nothing while its sheets are not loaded. Asking for it also loads them.
  std::optional<FigurePicture> assemble(const Figure& figure, int size);
  // Loads all sheets for all Facings and frames of its Animation. True when they are there.
  bool prepare(const Figure& figure, int size);

  const SheetIndex& index() const { return index_; }

 private:
  // One cell of a sheet, in its tint.
  struct Cell {
    SheetUse use;
    Corner corner;
    Picture picture;
  };
  // Cells by what they have to do with a hole.
  using Cells = std::vector<const Cell*>;

  void cutHoles(std::vector<Cell>& cells, const Figure& figure, double unit) const;
  static void cutHeldHole(std::vector<Cell>& cells, DrawStep hand, const Cells& cloaks, double unit);
  void cutWaistHole(std::vector<Cell>& cells, const DrawContext& context, const Cells& cloaks, bool isRobe) const;

  const Rules& rules_;
  const SheetIndex& index_;
  SheetStore& store_;
};

}  // namespace nv::paperdoll
