// Hard-coded characters for testing. There is no equipment system yet, so this
// equipment only changes how a character looks.
#pragma once
#include "rendering-layer/paper-doll.h"

namespace nv {

enum class TestCharacter { Hero, Warrior, Mage };
PaperDoll createTestCharacter(TestCharacter character);

}  // namespace nv
