// Icons of the action bar, drawn around the origin and about 50 units wide.
#include "dusk-vault/skill-icons.h"

namespace nv::vault {
namespace {

void drawFireballIcon(Canvas& c) {
  c.glow(0, 0, 25, hex("#ff6535aa"));
  c.poly(hex("#fc641d"), {-13, 12, -17, 2, -10, 8, -7, -11, -2, -4, 10, -24, 9, -6, 16, -11, 13, 9, 6, 16, -5, 18});
  c.poly(hex("#ffce47"), {-10, 10, -5, -2, -1, 5, 6, -11, 8, 9, 3, 16, -6, 15});
  c.oval(-1, 10, 5, 6, hex("#fff8ca"));
}

void drawBlizzardIcon(Canvas& c) {
  c.glow(0, 0, 24, hex("#569affb4"));
  for (int j = 0; j < 6; j++) {
    c.rotate(kTau / 6);
    c.line(hex("#adfaff"), 2, {0, 0, 0, -21});
    c.line(hex("#9ddcff"), 2, {-6, -15, 0, -10, 6, -15});
    c.poly(hex("#eefeff"), {0, 0, -3, -5, 0, -9, 3, -5});
  }
}

void drawLightningIcon(Canvas& c) {
  c.glow(0, 0, 25, hex("#ffe066aa"));
  c.poly(hex("#ffd84a"), {5, -24, -11, 2, -2, 2, -7, 22, 12, -6, 2, -6, 9, -24}, hex("#fff6c8"), 1.4);
}

void drawWhirlwindIcon(Canvas& c) {
  c.glow(0, 0, 25, hex("#52d6d6aa"));
  for (int i = 0; i < 3; i++) {
    c.rotate(kTau / 3);
    c.arc({0, 0}, 17, 0, 1.5, hex("#bff6f6"), 3);
    c.poly(hex("#eaffff"), {19, -7, 22, 3, 12, 1});
  }
  c.oval(0, 0, 5, 5, hex("#e3f6ff"));
}

}  // namespace

void drawSlashIcon(Canvas& c) {
  c.rotate(0.73);
  c.poly(hex("#fff4c2"), {-4, 7, -4, -17, 0, -27, 4, -17, 4, 7});
  c.line(hex("#b89668"), 2, {1, -19, 1, 7});
  c.line(hex("#e6b567"), 4, {0, 6, 0, 23});
  c.line(hex("#ffc15d"), 3, {-11, 5, 0, 9, 11, 5});
}

void drawPotionIcon(Canvas& c) {
  c.oval(0, 5, 13, 13, hex("#81223b"), hex("#ffc7a1"), 2);
  c.oval(0, 8, 10, 8, hex("#eb324b"));
  c.poly(hex("#6f3936"), {-5, -7, -5, -15, 5, -15, 5, -7}, hex("#ffcca5"));
  c.line(hex("#ffb872"), 5, {-7, -15, 7, -15});
  c.line(hex("#fff1ac"), 2, {-5, 7, 5, 7});
  c.line(hex("#fff1ac"), 2, {0, 2, 0, 12});
}

void drawInteractIcon(Canvas& c) {
  c.glow(0, 0, 24, hex("#b297ff7f"));
  c.poly(kNone, {0, -20, 15, 0, 0, 20, -15, 0}, hex("#e2bafa"), 2);
  c.poly(hex("#ffe9a9"), {0, -12, 6, 0, 0, 12, -6, 0});
  c.line(hex("#fff4d7"), 1, {-19, 0, 19, 0});
}

void drawSkillIcon(Canvas& c, SkillId id) {
  switch (id) {
    case SkillId::Fireball: return drawFireballIcon(c);
    case SkillId::Blizzard: return drawBlizzardIcon(c);
    case SkillId::LightningBolt: return drawLightningIcon(c);
    case SkillId::Whirlwind: return drawWhirlwindIcon(c);
  }
}

::Color skillTint(SkillId id) {
  switch (id) {
    case SkillId::Fireball: return hex("#963624");
    case SkillId::Blizzard: return hex("#285789");
    case SkillId::LightningBolt: return hex("#6a5a1e");
    default: return hex("#1f5d66");
  }
}

}  // namespace nv::vault
