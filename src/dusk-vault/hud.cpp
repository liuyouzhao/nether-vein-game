// HUD of the Dusk Vault demo.
#include "dusk-vault/presentation.h"
#include "dusk-vault/skill-icons.h"
#include "game-loop/input.h"

namespace nv::vault {
namespace {

const ::Color kGold = hex("#edc891"), kCream = hex("#f3e6d0"), kDim = hex("#b9a58c");
constexpr double kButton = 62, kButtonGap = 6, kGroupGap = 12, kBarPadding = 10;

Action heroSkillAction(SkillId id) { return id == SkillId::Fireball ? Action::Fireball : Action::Blizzard; }

double groupWidth(const Unit& u) {
  const double buttons = static_cast<double>(u.skills.size()) + (u.id == 0 ? 1 : 0);  // The hero also has Slash.
  return buttons * (kButton + kButtonGap) - kButtonGap;
}

}  // namespace

std::string wholeNumber(double v) { return std::to_string(static_cast<int>(std::ceil(v - 1e-9))); }

void drawFrame(Canvas& c, const Rect& r) {
  c.rect(r, hex("#15101bde"), hex("#8a6b46"));
  c.rect({r.x + 3, r.y + 3, r.w - 6, r.h - 6}, kNone, hex("#8a6b4655"));
}

const char* interactionLabel(const Game& g) {
  switch (g.interaction()) {
    case Interaction::Exit: return g.kills.cleared() ? "Next map" : "Check seal";
    case Interaction::Return: return "Go to exit";
    case Interaction::Portal: return "Teleport";
    case Interaction::Chest: return "Open chest";
    default: return nullptr;
  }
}

void Presentation::drawHeroBars(const Game& g, HudResult& out) {
  Canvas& c = canvas_;
  const Unit& hero = g.hero();
  const Rect area{16, 16, 290, 98};
  drawFrame(c, area);
  out.overHud |= ui_.hovered(area);
  c.poly(hex("#281c26"), {area.x + 43, 26, area.x + 74, 40, area.x + 74, 84, area.x + 43, 102, area.x + 12, 84, area.x + 12, 40}, hex("#a47d50"), 1.4);
  c.glow(area.x + 43, 64, 32, hex("#c26537ab"));
  ui_.pushClip({area.x + 14, 30, 58, 64});
  drawPortrait(area.x + 43, 64, 1.5, hero);
  ui_.popClip();
  c.text(hero.profile.name, area.x + 86, 26, 10, kCream);
  c.text("LV. 30", area.x + area.w - 12, 26, 10, kDim, Align::Right);
  const auto meter = [&](int row, const char* name, double value, double max, const char* color) {
    ui_.meter({area.x + 86, 42.0 + row * 21, 192, 17}, value / max, hex(color),
              std::string(name) + "  " + wholeNumber(value) + " / " + wholeNumber(max));
  };
  meter(0, "HP", hero.resources.hp, hero.stats.maxHp, "#b3303c");
  meter(1, "MP", hero.resources.mp, hero.stats.maxMp, "#2f62b5");
  meter(2, "SP", hero.resources.sp, hero.stats.maxSp, "#3d8067");
}

// One small frame for each follower. A long list scrolls.
void Presentation::drawPartyFrames(const Game& g, HudResult& out) {
  constexpr double kHeight = 40, kStride = 45, kTop = 122;
  Canvas& c = canvas_;
  const double count = static_cast<double>(g.party.size()) - 1, content = count * kStride;
  const Rect view{16, kTop, 150, std::min(content, g.view.height - kTop - 120)};
  if (count < 1 || view.h <= 0) return;
  out.overHud |= ui_.hovered(view);
  double y = kTop - ui_.beginScroll(view, content, false, partyScroll_);
  for (std::size_t i = 1; i < g.party.size(); i++, y += kStride) {
    if (y + kHeight < view.y || y > view.y + view.h) continue;
    const Unit& u = g.unit(g.party[i]);
    const Rect area{view.x, y, view.w, kHeight};
    drawFrame(c, area);
    c.rect({area.x, area.y, 3, area.h}, memberColor(u.kind));
    ui_.pushClip({area.x + 5, area.y + 4, 32, 32});
    drawPortrait(area.x + 21, area.y + 20, 0.95, u);
    ui_.popClip();
    c.text(u.profile.name, area.x + 44, area.y + 7, 10, kCream);
    const auto bar = [&](double top, double share, const char* color) {
      c.rect({area.x + 44, top, 96, 5}, hex("#080912"));
      c.rect({area.x + 44, top, 96 * share, 5}, hex(color));
    };
    bar(area.y + 21, u.resources.hp / u.stats.maxHp, "#d3454b");
    bar(area.y + 29, u.resources.mp / u.stats.maxMp, "#4b90cc");
    if (!u.alive()) c.rect(area, hex("#0a0810c0"));
  }
  ui_.popClip();
}

void Presentation::drawTarget(const Game& g, std::optional<int> hovered) {
  const double x = g.view.width / 2;
  const Unit* target = nullptr;
  if (hovered) target = &g.unit(*hovered);
  else if (g.attackOrder) target = &g.unit(*g.attackOrder);
  else if (distance(g.hero().position(), g.boss().position()) < 330) target = &g.boss();
  if (!target || !target->alive() || !g.visibleToHero(*target)) return;
  canvas_.text(target->profile.name, x, 66, 10, kCream, Align::Centre, true);
  ui_.meter({x - 120, 80, 240, 16}, target->resources.hp / target->stats.maxHp, hex("#a3303a"),
            wholeNumber(target->resources.hp) + " / " + wholeNumber(target->stats.maxHp));
}

void Presentation::drawHint(const Game& g) {
  const Unit& hero = g.hero();
  const char* label = interactionLabel(g);
  const double spirit = hero.buffs.remaining("battle-spirit");
  std::string hint = "WASD move     Space slash     M map";
  if (label) hint = std::string("F  ") + label;
  else if ((g.moveOrder || g.attackOrder) && hero.agent.state() == SteerState::Stopped) hint = "Cannot get closer. Click another reachable point";
  else if (spirit > 0) hint = "Battle spirit: " + wholeNumber(spirit) + " s";
  else if (g.time < 16) hint = "Left click: move or attack     Right click: Fireball     1-0: follower skills";
  else if (hero.resources.tired) hint = "Out of stamina. Walking until it recovers";
  canvas_.text(hint, g.view.width / 2, g.view.height - 122, 10, kCream, Align::Centre, true);
}

void Presentation::drawSlashButton(const Game& g, const Rect& r, HudResult& out) {
  const Unit& hero = g.hero();
  IconButton b;
  b.rect = r;
  b.name = "Slash";
  b.key = actionKeyName(Action::Slash);
  b.back = hex("#735535");
  b.icon = drawSlashIcon;
  b.owner = [this, &hero](Canvas&) { drawPortrait(0, 0, 0.62, hero); };
  b.ownerColor = memberColor(hero.kind);
  b.cooldownLeft = hero.attackCooldown;
  b.cooldown = hero.meleeStats().attackInterval;
  out.slashPressed = ui_.iconButton(b);
  out.slashHeld = ui_.hovered(r) && IsMouseButtonDown(MOUSE_BUTTON_LEFT);
}

void Presentation::drawSkillButton(const Unit& owner, const OwnedSkill& skill, const std::string& key, const Rect& r, HudResult& out) {
  const SkillInfo& info = skillInfo(skill.id);
  IconButton b;
  b.rect = r;
  b.name = info.name;
  b.key = key;
  b.back = skillTint(skill.id);
  b.icon = [id = skill.id](Canvas& c) { drawSkillIcon(c, id); };
  b.owner = [this, &owner](Canvas&) { drawPortrait(0, 0, 0.62, owner); };
  b.ownerColor = memberColor(owner.kind);
  b.cooldownLeft = skill.cooldownLeft;
  b.cooldown = info.config.cooldown;
  b.affordable = owner.resources.mp >= info.config.mpCost;
  b.available = owner.alive();
  if (ui_.iconButton(b)) out.skill = HudResult::SkillPress{owner.id, skill.id};
}

// One row holds the Skill groups of the whole party. A coloured line and a small
// portrait show the owner. Potion and Interact are not skills, so they have
// their own frame. A long row scrolls.
void Presentation::drawActionBar(const Game& g, HudResult& out) {
  double content = -kGroupGap;
  for (int id : g.party) content += groupWidth(g.unit(id)) + kGroupGap;
  // The bar is centred, but stays between the buttons in the lower corners.
  constexpr double kLeft = 218, kRight = 134, kFrameGap = 10;
  const double utilityWidth = 2 * kButton + kButtonGap + 2 * kBarPadding;
  const double space = g.view.width - kLeft - kRight - utilityWidth - kFrameGap - 2 * kBarPadding;
  const double shown = std::min(content, std::max(210.0, space)), skillWidth = shown + 2 * kBarPadding;
  const double left = std::max(kLeft, (g.view.width - skillWidth - kFrameGap - utilityWidth) / 2);
  const double top = g.view.height - 100, height = 90, buttonTop = top + 8;
  const Rect skills{left, top, skillWidth, height};
  const Rect utility{skills.x + skills.w + kFrameGap, top, utilityWidth, height};
  for (const Rect& r : {skills, utility}) {
    drawFrame(canvas_, r);
    out.overHud |= ui_.hovered(r);
  }

  const Rect view{skills.x + kBarPadding - 2, top + 5, shown + 4, height - 8};
  double x = skills.x + kBarPadding - ui_.beginScroll(view, content + 4, true, skillScroll_);
  int number = 1;
  for (int id : g.party) {
    const Unit& u = g.unit(id);
    const double groupLeft = x;
    const auto nextButton = [&] {
      const Rect r{x, buttonTop, kButton, 54};
      x += kButton + kButtonGap;
      return r;
    };
    if (id == 0) drawSlashButton(g, nextButton(), out);
    for (const OwnedSkill& s : u.skills) {
      std::string key;
      if (id == 0) key = actionKeyName(heroSkillAction(s.id));
      else if (number <= 10) key = std::to_string(number++ % 10);
      const Rect r = nextButton();
      if (r.x + r.w >= view.x && r.x <= view.x + view.w) drawSkillButton(u, s, key, r, out);
    }
    canvas_.rect({groupLeft, top + 78, groupWidth(u), 3}, memberColor(u.kind));
    x += kGroupGap - kButtonGap;
  }
  ui_.popClip();

  IconButton potion;
  potion.rect = {utility.x + kBarPadding, buttonTop, kButton, 54};
  potion.name = "Potion";
  potion.key = actionKeyName(Action::Potion);
  potion.count = std::to_string(g.potions);
  potion.back = hex("#76263c");
  potion.icon = drawPotionIcon;
  potion.cooldownLeft = g.potionCooldown;
  potion.cooldown = kPotionCooldown;
  out.potion = ui_.iconButton(potion);

  const char* label = interactionLabel(g);
  IconButton interact;
  interact.rect = {potion.rect.x + kButton + kButtonGap, buttonTop, kButton, 54};
  interact.name = label ? label : "Interact";
  interact.key = actionKeyName(Action::Interact);
  interact.back = hex("#564174");
  interact.icon = drawInteractIcon;
  interact.highlighted = label != nullptr;
  out.interact = ui_.iconButton(interact);
}

// Test controls for the size of the party. They are not a feature of the game.
void Presentation::drawTestButtons(const Game& g, HudResult& out) {
  const double y = g.view.height - 76;
  const Rect mage{16, y, 60, 24}, warrior{80, y, 74, 24}, last{158, y, 52, 24};
  if (ui_.button(mage, "+ Mage")) out.addFollower = UnitKind::Mage;
  if (ui_.button(warrior, "+ Warrior")) out.addFollower = UnitKind::Warrior;
  out.removeFollower = ui_.button(last, "- Last");
  const Rect doll{16, y - 30, 112, 24};
  if (ui_.button(doll, "Paper Doll Test") && g.mode == Mode::Playing) paperDollTestOpen_ = !paperDollTestOpen_;
  for (const Rect& r : {mage, warrior, last, doll}) out.overHud |= ui_.hovered(r);
}

HudResult Presentation::drawHud(const Game& g, std::optional<int> hovered, Overlay overlay) {
  HudResult out;
  Canvas& c = canvas_;
  const double W = g.view.width, H = g.view.height;
  ui_.beginFrame();
  drawHeroBars(g, out);
  drawPartyFrames(g, out);

  c.text("Dusk Vault", W / 2, 16, 20, kGold, Align::Centre, true);
  c.text(g.kills.cleared() ? "The seal is broken. Go to the exit"
                           : "Level 1     Enemies " + std::to_string(g.kills.kills()) + " / " + std::to_string(g.kills.total()),
         W / 2, 42, 10, kCream, Align::Centre, true);
  drawTarget(g, hovered);
  if (!message_.empty()) c.text(message_, W / 2, H * 0.24, 20, hex("#ffe9b8"), Align::Centre, true);
  drawHint(g);

  const Rect mini{W - 206, 16, 190, 184};
  drawFrame(c, mini);
  drawLevelMap(g, {mini.x + 5, mini.y + 4, 180, 162});
  c.text("M  Map", mini.x + mini.w / 2, mini.y + mini.h - 15, 10, kDim, Align::Centre);
  out.map = ui_.hovered(mini) && IsMouseButtonPressed(MOUSE_BUTTON_LEFT);

  drawActionBar(g, out);
  drawTestButtons(g, out);
  const Rect stats{16, H - 42, 100, 26}, pause{120, H - 42, 90, 26}, audio{W - 126, H - 42, 110, 26};
  out.stats = ui_.button(stats, "C  Attributes");
  out.pause = ui_.button(pause, "Esc  Pause");
  out.sound = ui_.button(audio, sounds.enabled ? "Sound: on" : "Sound: off");
  for (const Rect& area : {mini, stats, pause, audio}) out.overHud |= ui_.hovered(area);

  // The HUD does not react under an open panel.
  drawPaperDollTest(g, overlay == Overlay::None && g.mode == Mode::Playing, out);
  if (overlay != Overlay::None || g.mode != Mode::Playing) out = {};
  drawPanel(g, overlay, out);
  return out;
}

}  // namespace nv::vault
