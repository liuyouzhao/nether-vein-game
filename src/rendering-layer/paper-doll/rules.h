// All rules of the Paper Doll. They are data, made from the HTML version by
// demos/tools/export-paper-doll.mjs. Load them once and hand them around.
#pragma once
#include <filesystem>

#include "rendering-layer/paper-doll/animations.h"
#include "rendering-layer/paper-doll/choices.h"
#include "rendering-layer/paper-doll/draw-order.h"
#include "rendering-layer/paper-doll/equipment.h"
#include "rendering-layer/paper-doll/hidden-parts.h"

namespace nv::paperdoll {

struct Rules {
  // folder is data/paper-doll. Throws when a file is missing or wrong.
  explicit Rules(const std::filesystem::path& folder)
      : animations(Json::load(folder / "animations.json")),
        equipment(Json::load(folder / "equipment.json")),
        drawOrder(Json::load(folder / "draw-order.json")),
        hiding(Json::load(folder / "hidden-parts.json")),
        choices(Json::load(folder / "choices.json")) {}
  // Figures point to equipment in here, so it stays where it is.
  Rules(const Rules&) = delete;
  Rules& operator=(const Rules&) = delete;

  Animations animations;
  Equipment equipment;
  DrawOrder drawOrder;
  HidingRules hiding;
  Choices choices;
};

}  // namespace nv::paperdoll
