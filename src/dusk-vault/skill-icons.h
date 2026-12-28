#pragma once
#include "dusk-vault/demo-values.h"
#include "rendering-layer/canvas.h"

namespace nv::vault {

void drawSlashIcon(Canvas& c);
void drawPotionIcon(Canvas& c);
void drawInteractIcon(Canvas& c);
void drawSkillIcon(Canvas& c, SkillId id);
::Color skillTint(SkillId id);

}  // namespace nv::vault
