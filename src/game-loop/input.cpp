#include "game-loop/input.h"

#include <raylib.h>

namespace nv {
namespace {

struct Binding {
  int primary, secondary;
  const char* name;
};
constexpr Binding kBindings[] = {
    {KEY_SPACE, 0, "Space"}, {KEY_Q, 0, "Q"},      {KEY_E, 0, "E"},
    {KEY_R, 0, "R"},         {KEY_F, 0, "F"},      {KEY_C, 0, "C"},
    {KEY_M, 0, "M"},         {KEY_ESCAPE, 0, "Esc"}, {KEY_LEFT_SHIFT, KEY_RIGHT_SHIFT, "Shift"}};
static_assert(std::size(kBindings) == static_cast<int>(Action::Count));

int axis(int negativeA, int negativeB, int positiveA, int positiveB) {
  return (IsKeyDown(positiveA) || IsKeyDown(positiveB)) -
         (IsKeyDown(negativeA) || IsKeyDown(negativeB));
}

}  // namespace

const char* actionKeyName(Action a) { return kBindings[static_cast<int>(a)].name; }

InputFrame pollInput() {
  InputFrame f;
  const Vector2 m = GetMousePosition();
  f.mouse = {m.x, m.y};
  f.leftPressed = IsMouseButtonPressed(MOUSE_BUTTON_LEFT);
  f.leftDown = IsMouseButtonDown(MOUSE_BUTTON_LEFT);
  f.rightPressed = IsMouseButtonPressed(MOUSE_BUTTON_RIGHT);
  f.rightDown = IsMouseButtonDown(MOUSE_BUTTON_RIGHT);
  f.moveX = axis(KEY_A, KEY_LEFT, KEY_D, KEY_RIGHT);
  f.moveY = axis(KEY_W, KEY_UP, KEY_S, KEY_DOWN);
  for (int i = 0; i < static_cast<int>(Action::Count); i++) {
    const Binding& b = kBindings[i];
    f.pressed[i] = IsKeyPressed(b.primary) || (b.secondary && IsKeyPressed(b.secondary));
    f.down[i] = IsKeyDown(b.primary) || (b.secondary && IsKeyDown(b.secondary));
  }
  for (int i = 0; i < 10; i++)
    if (IsKeyPressed(i == 9 ? KEY_ZERO : KEY_ONE + i)) f.numberPressed = i;
  return f;
}

}  // namespace nv
