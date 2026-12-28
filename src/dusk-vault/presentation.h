// Draws a Game and turns its events into effects. It never changes the rules.
#pragma once
#include <map>
#include <random>

#include "dusk-vault/game.h"
#include "dusk-vault/sounds.h"
#include "rendering-layer/enemy-figure.h"
#include "rendering-layer/greybox/greybox-adapter.h"
#include "rendering-layer/paper-doll.h"
#include "rendering-layer/ui.h"
#include "rendering-layer/vfx.h"

namespace nv::vault {

enum class Overlay { None, Map, Stats, Pause };

::Color memberColor(UnitKind kind);  // Marks what belongs to this party member in the UI.
std::string wholeNumber(double v);  // Rounded up, so 0.2 HP does not look like 0.
void drawFrame(Canvas& c, const Rect& r);
const char* interactionLabel(const Game& game);  // Null when nothing is in reach.

// What the player clicked in the HUD or in a panel.
struct HudResult {
  bool overHud = false;
  bool slashPressed = false, slashHeld = false;
  struct SkillPress {
    int unitId;
    SkillId skill;
  };
  std::optional<SkillPress> skill;
  bool potion = false, interact = false;
  std::optional<UnitKind> addFollower;  // Test controls.
  bool removeFollower = false;
  bool map = false, stats = false, pause = false, sound = false;
  bool close = false, retry = false, newMap = false;
};

class Presentation {
 public:
  void load() { sounds.load(); }
  void unload();
  void startLevel(const Game& game);

  void updateView(Game& game) const;  // Window size and zoom.
  void consumeEvents(Game& game);
  void tick(const Game& game);        // One simulation step of effects.
  void advanceClock(double dt) { clock_ += dt; }

  std::optional<int> enemyUnder(const Game& game, Vec2 mouse) const;
  void drawWorld(const Game& game, std::optional<int> hovered);
  HudResult drawHud(const Game& game, std::optional<int> hovered, Overlay overlay);

  Sounds sounds;

 private:
  void burst(Vec2 at, ::Color color, int count, double power);
  void drawUnit(const Game& game, const Unit& u, std::optional<int> hovered);

  // party-figures.cpp
  // A party member keeps its doll on the next maps, so that the choices in the
  // test panel stay.
  PaperDoll& dollOf(const Unit& member);
  void play(int unitId, Animation animation, double seconds, Hand hand = Hand::Main);
  void showHurt(const Unit& member);
  // Chooses the Animation, Facing and frame from the state of the member.
  Figure figureOf(const Unit& member);
  bool liesDown(const Unit& member);
  void drawMember(const Unit& member);
  // Head and shoulders, centred on the position.
  void drawPortrait(double x, double y, double scale, const Unit& member);

  // paper-doll-test.cpp: a temporary panel, not a feature of the game.
  void drawPaperDollTest(const Game& game, bool enabled, HudResult& out);
  double drawPaperDollTestContent(const Game& game, const Rect& area, bool enabled);  // Returns its height.
  void drawLevelMap(const Game& game, const Rect& area);

  // hud.cpp
  void drawHeroBars(const Game& game, HudResult& out);
  void drawPartyFrames(const Game& game, HudResult& out);
  void drawTarget(const Game& game, std::optional<int> hovered);
  void drawHint(const Game& game);
  void drawActionBar(const Game& game, HudResult& out);
  void drawSlashButton(const Game& game, const Rect& r, HudResult& out);
  void drawSkillButton(const Unit& owner, const OwnedSkill& skill, const std::string& key, const Rect& r, HudResult& out);
  void drawTestButtons(const Game& game, HudResult& out);

  // panels.cpp
  void drawPanel(const Game& game, Overlay overlay, HudResult& out);
  void drawResultPage(const Game& game, double y);
  void drawAttributesPage(const Game& game, const Rect& area);
  void drawHelpPage(const Rect& area);
  double random(double a, double b) { return std::uniform_real_distribution<>(a, b)(random_); }

  Canvas canvas_;
  Ui ui_{canvas_};
  GreyboxAdapter greybox_{canvas_};
  RenderSystem renderer_{greybox_};
  MapArt map_;
  ParticlePool particles_;
  std::vector<Slash> slashes_;
  std::vector<FloatingText> texts_;
  std::vector<LightningFlash> lightning_;
  std::vector<Vec2> remains_;
  struct ShownAction {
    Animation animation;
    double start, seconds;
    Hand hand;
  };
  std::map<int, ShownAction> actions_;      // By unit ID. The last action of each party member.
  std::map<std::string, PaperDoll> dolls_;  // By name.
  std::string message_;
  double messageTime_ = 0, flash_ = 0, shake_ = 0, clock_ = 0;
  double skillScroll_ = 0, partyScroll_ = 0;
  int shownMember_ = 0;  // In the attributes panel.
  bool paperDollTestOpen_ = false;
  std::size_t testedMember_ = 0;
  double paperDollTestScroll_ = 0, paperDollTestHeight_ = 0;
  std::mt19937 random_{1};
};

}  // namespace nv::vault
