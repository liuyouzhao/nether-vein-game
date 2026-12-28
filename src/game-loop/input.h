// Input. See docs/modules/game-loop/input.md
// Key bindings are not defined yet. These are the bindings of the HTML demo.
#pragma once
#include <array>
#include <optional>

#include "world-system/geometry.h"

namespace nv {

enum class Action {
  Slash, Fireball, Blizzard, Potion, Interact, Stats, Map, Pause, Walk, Count
};

struct InputFrame {
  Vec2 mouse;  // Screen coordinates.
  bool leftPressed = false, leftDown = false;
  bool rightPressed = false, rightDown = false;
  int moveX = 0, moveY = 0;  // Screen directions, -1 to 1.
  std::array<bool, static_cast<int>(Action::Count)> pressed{};
  std::array<bool, static_cast<int>(Action::Count)> down{};
  std::optional<int> numberPressed;  // Keys 1-9 and 0, as 0-9 from left to right.
  bool wasPressed(Action a) const { return pressed[static_cast<int>(a)]; }
  bool isDown(Action a) const { return down[static_cast<int>(a)]; }
};

const char* actionKeyName(Action action);
InputFrame pollInput();

}  // namespace nv
