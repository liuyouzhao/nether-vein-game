// The map, attributes, help and result panels of the Dusk Vault demo.
#include <cstdio>

#include "dusk-vault/presentation.h"

namespace nv::vault {
namespace {

const ::Color kGold = hex("#edc891"), kCream = hex("#f3e6d0"), kDim = hex("#b9a58c");

std::string fixed(double v, int digits) {
  char s[24];
  std::snprintf(s, sizeof s, "%.*f", digits, v);
  return s;
}
std::string percent(double v) { return fixed(v * 100, 1) + "%"; }
std::string rounded(double v) { return fixed(v, 0); }
std::string damageRange(const DerivedStats& s) { return rounded(s.physicalMin) + " - " + rounded(s.physicalMax); }

using Rows = std::vector<std::pair<const char*, std::string>>;
Rows attributeRows(const Unit& u) {
  const DerivedStats& a = u.stats;
  const auto& ranged = u.mainHand.ranged;
  return {{"Main hand", u.mainHand.name},
          {"Off hand", u.offHand ? u.offHand->name : u.shield ? "Shield" : "Empty"},
          {"Main hand melee", damageRange(a)},
          {"Off hand melee", u.offHandStats ? damageRange(*u.offHandStats) : "-"},
          {"Staff bolt", ranged ? rounded(a.magicDamage * ranged->magicDamageShare) + " magic" : "-"},
          {"Used in melee", u.meleeWeapon().name},
          {"Magic damage", rounded(a.magicDamage)},
          {"Armour", rounded(a.armour)},
          {"Magic resistance", percent(a.magicResistance)},
          {"Hit rate", percent(a.hitRate)},
          {"Dodge rate", percent(a.dodgeRate)},
          {"Critical strike rate", percent(a.criticalRate)},
          {"Weapon penetration", percent(u.mainHand.penetration)},
          {"Critical ignores armour", u.mainHand.ignoresArmourOnCritical ? "Yes" : "No"},
          {"Carried weight", rounded(u.carriedWeight) + " / " + rounded(a.carryCapacity)},
          {"Running speed", fixed(a.runSpeed / kCell, 1) + " cells/s"},
          {"Attack interval", fixed(a.attackInterval, 2) + " s"},
          {"HP / MP / SP", wholeNumber(u.resources.hp) + " / " + wholeNumber(u.resources.mp) + " / " + wholeNumber(u.resources.sp)}};
}

constexpr double kTabWidth = 90, kTabHeight = 24;
constexpr int kTabsPerRow = 6;
int tabRows(const Game& g) { return (static_cast<int>(g.party.size()) + kTabsPerRow - 1) / kTabsPerRow; }

Rect panelBox(const Game& g, Overlay overlay) {
  double h = 420;  // Help
  if (g.mode != Mode::Playing) h = 270;
  else if (overlay == Overlay::Map) h = 540;
  else if (overlay == Overlay::Stats) h = 436 + tabRows(g) * kTabHeight;
  return {(g.view.width - 620) / 2, std::max(0.0, (g.view.height - h) / 2), 620, h};
}

}  // namespace

void Presentation::drawLevelMap(const Game& g, const Rect& a) {
  Canvas& c = canvas_;
  const bool big = a.w > 200;
  const double k = (a.h - 12) / (g.grid.cols * kCell * 2), r = big ? 5 : 3;
  const auto at = [&](Vec2 p) { return Vec2{a.x + a.w / 2 + (p.x - p.y) * k, a.y + 6 + (p.x + p.y) * k}; };
  const double d = kCell * k + 0.4;
  for (int y = 0; y < g.grid.rows; y++)
    for (int x = 0; x < g.grid.cols; x++)
      if (!g.grid.blocked(x, y)) {
        const Vec2 p = at({(x + 0.5) * kCell, (y + 0.5) * kCell});
        c.poly(hex("#5d5e69"), {p.x - d, p.y, p.x, p.y - d, p.x + d, p.y, p.x, p.y + d});
      }
  for (const auto& u : g.units)
    if (u->faction == Faction::Enemy && u->alive()) c.circle(at(u->position()), r * 0.74, hex("#ff8067"), hex("#371719"), 0.6);
  for (Vec2 p : g.portals) c.circle(at(p), r, kNone, hex("#d2a3ff"), big ? 2 : 1.4);
  if (!g.chestOpen) {
    const Vec2 p = at(g.chest);
    c.poly(hex("#ffcf69"), {p.x - r, p.y, p.x, p.y - r, p.x + r, p.y, p.x, p.y + r}, hex("#0d0b11"));
  }
  const Vec2 e = at(g.exit);
  c.rect({e.x - r, e.y - r, 2 * r, 2 * r}, hex("#0d0b11"), hex("#ffdfa0"), 1.4);
  c.rect({e.x - r / 2, e.y - r / 2, r, r}, hex("#ffdfa0"));
  if (g.boss().alive()) {
    const Vec2 p = at(g.boss().position());
    c.poly(hex("#ff6250"), {p.x - r * 1.3, p.y + r, p.x - r * 1.5, p.y - r, p.x - r * 0.6, p.y, p.x, p.y - r * 1.4,
                            p.x + r * 0.6, p.y, p.x + r * 1.5, p.y - r, p.x + r * 1.3, p.y + r}, hex("#0d0b11"));
  }
  const Vec2 h = at(g.hero().position());
  c.circle(h, r + 1, hex("#fff3b3"), hex("#19121d"));
  c.circle(h, r + 3, kNone, hex("#ffdf80"));
}

void Presentation::drawResultPage(const Game& g, double y) {
  const int seconds = static_cast<int>(g.time);
  const std::string lines[] = {
      "Enemies defeated: " + std::to_string(g.kills.kills()) + " / " + std::to_string(g.kills.total()) + "     Time: " +
          std::to_string(seconds / 60) + " min " + std::to_string(seconds % 60) + " s",
      std::string("Boss: ") + (g.boss().alive() ? "alive" : "defeated") + "     Treasure: " + (g.chestOpen ? "found" : "not found"),
      "Fallen followers return on the next map."};
  for (const std::string& line : lines) {
    canvas_.text(line, g.view.width / 2, y, 10, kCream, Align::Centre);
    y += 20;
  }
}

// One tab for every member of the party.
void Presentation::drawAttributesPage(const Game& g, const Rect& area) {
  Canvas& c = canvas_;
  double y = area.y;
  for (std::size_t i = 0; i < g.party.size(); i++) {
    const int column = static_cast<int>(i) % kTabsPerRow, row = static_cast<int>(i) / kTabsPerRow;
    const Rect tab{area.x + column * (kTabWidth + 4), y + row * kTabHeight, kTabWidth, kTabHeight - 4};
    const std::string& name = g.unit(g.party[i]).profile.name;
    if (ui_.button(tab, name, static_cast<int>(i) == shownMember_)) shownMember_ = static_cast<int>(i);
  }
  y += tabRows(g) * kTabHeight + 8;

  const Unit& u = g.unit(g.party[shownMember_]);
  const double centre = area.x + area.w / 2;
  c.text(u.profile.gender + "     Background: " + u.profile.background + "     Level 30 / 60", centre, y, 10, kDim, Align::Centre);
  c.text("Strength " + std::to_string(u.attributes.strength) + "     Dexterity " + std::to_string(u.attributes.dexterity) +
             "     Intelligence " + std::to_string(u.attributes.intelligence), centre, y + 17, 10, kCream, Align::Centre);
  y += 42;
  const Rows rows = attributeRows(u);
  const double w = area.w / 2 - 10;
  for (std::size_t i = 0; i < rows.size(); i++) {
    const double x = area.x + (i % 2) * (w + 20), top = y + static_cast<double>(i / 2) * 22;
    c.text(rows[i].first, x, top, 10, kDim);
    c.text(rows[i].second, x + w, top, 10, kGold, Align::Right);
    c.line(hex("#ffffff16"), 1, {x, top + 15, x + w, top + 15});
  }
  y += static_cast<double>((rows.size() + 1) / 2) * 22 + 8;
  for (const OwnedSkill& s : u.skills) {
    const SkillInfo& info = skillInfo(s.id);
    y += c.wrappedText(std::string(info.name) + ": " + info.description + ". " + rounded(info.config.mpCost) + " MP, " +
                           fixed(info.config.cooldown, 1) + " s cooldown.", area.x, y, area.w, 10, kCream) + 4;
  }
}

void Presentation::drawHelpPage(const Rect& area) {
  double y = area.y;
  for (const char* line : {
           "Defeat every enemy and The Ember King, press F to go to the exit, then press F again to finish. Leave the red circle quickly.",
           "Left click the ground to move, or an enemy to attack it. WASD or the arrow keys move directly. Hold Shift to walk. You attack when standing still. Hold Space to stop and attack. No unit attacks while moving.",
           "Right click or Q casts Fireball, and E casts Blizzard at the pointer. Followers follow you and use Basic attacks by themselves. You choose when they use their skills: press 1-0 to aim at the pointer, or click a skill to aim at the closest enemy. The colour and the small portrait show whose skill it is.",
           "R drinks a potion, F interacts, C shows attributes and M shows the map. There is no automatic pathfinding, so click in stages around corners."})
    y += canvas_.wrappedText(line, area.x, y, area.w, 10, kCream) + 9;
}

void Presentation::drawPanel(const Game& g, Overlay overlay, HudResult& out) {
  const bool over = g.mode != Mode::Playing;
  if (!over && overlay == Overlay::None) return;
  out.overHud = true;
  Canvas& c = canvas_;
  shownMember_ = std::clamp(shownMember_, 0, static_cast<int>(g.party.size()) - 1);
  c.rect({0, 0, g.view.width, g.view.height}, hex("#06040bb8"));
  const Rect box = panelBox(g, overlay);
  drawFrame(c, box);
  const double centre = box.x + box.w / 2;
  const Rect area{box.x + 30, box.y + 86, box.w - 60, box.h - 140};
  const auto title = [&](const std::string& s) { c.text(s, centre, box.y + 40, 30, kGold, Align::Centre); };
  c.text("DUSK VAULT  /  " + std::to_string(g.seed), centre, box.y + 22, 10, hex("#bb9c74"), Align::Centre);
  if (over) {
    title(g.mode == Mode::Won ? "The vault is cleared" : "The knight has fallen");
    drawResultPage(g, area.y);
  } else if (overlay == Overlay::Map) {
    title("Vault map");
    drawLevelMap(g, {centre - 200, area.y - 6, 400, 370});
    c.text("Yellow: you    Red: enemies and Boss    Purple: portals    Gold diamond: chest    Square: exit", centre, box.y + box.h - 78, 10, kDim, Align::Centre);
  } else if (overlay == Overlay::Stats) {
    title(g.unit(g.party[shownMember_]).profile.name);
    drawAttributesPage(g, area);
  } else {
    title("Paused");
    drawHelpPage(area);
  }

  const double y = box.y + box.h - 46;
  if (g.mode == Mode::Won) out.newMap = ui_.button({box.x + box.w - 180, y, 150, 28}, "Next map", true);
  else if (over || overlay == Overlay::Pause) out.newMap = ui_.button({area.x + 160, y, 150, 28}, "New random map");
  if (over || overlay == Overlay::Pause) out.retry = ui_.button({area.x, y, 150, 28}, "Restart this map");
  if (!over) out.close = ui_.button({box.x + box.w - 180, y, 150, 28}, "Continue", true);
}

}  // namespace nv::vault
