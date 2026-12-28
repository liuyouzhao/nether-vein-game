// Dusk Vault: all subsystems working together as a small playable level.
#include <cstdlib>
#include <random>

#include "dusk-vault/presentation.h"
#include "game-loop/input.h"
#include "game-loop/tick.h"
using namespace nv;
using namespace nv::vault;

namespace {

class App {
 public:
  void load() {
    presentation_.load();
    // NV_SEED=<number> starts a chosen map.
    const char* seed = std::getenv("NV_SEED");
    start(seed ? static_cast<std::uint32_t>(std::strtoul(seed, nullptr, 10)) : randomSeed());
  }
  void unload() { presentation_.unload(); }

  void frame(double dt) {
    presentation_.updateView(*game_);
    const InputFrame in = pollInput();
    if (!IsWindowFocused() && wasFocused_ && playing()) overlay_ = Overlay::Pause;
    wasFocused_ = IsWindowFocused();
    handlePanels(in);

    std::optional<int> hovered;
    if (playing() && !hud_.overHud) hovered = presentation_.enemyUnder(*game_, in.mouse);
    if (playing()) {
      if (!hud_.overHud) handleMouse(in, hovered);
      handleKeys(in, hovered);
      Commands commands;
      commands.moveX = in.moveX;
      commands.moveY = in.moveY;
      commands.walk = in.isDown(Action::Walk);
      commands.slash = in.isDown(Action::Slash) || hud_.slashHeld;
      commands.holdFireball = in.rightDown && !hud_.overHud;
      commands.aim = aim(in, hovered);
      presentation_.advanceClock(dt);
      for (int i = tick_.advance(dt); i > 0 && playing(); i--) {
        game_->step(commands);
        presentation_.consumeEvents(*game_);
        presentation_.tick(*game_);
      }
    }
    // Shows how the hero falls.
    if (game_->mode == Mode::Lost) presentation_.advanceClock(dt);
    if (hovered && !game_->unit(*hovered).alive()) hovered.reset();
    presentation_.drawWorld(*game_, hovered);
    hud_ = presentation_.drawHud(*game_, hovered, overlay_);
    handleHud();
  }

 private:
  bool playing() const { return overlay_ == Overlay::None && game_->mode == Mode::Playing; }
  std::uint32_t randomSeed() { return 10000 + random_() % 90000; }

  // The next map keeps the followers of the party.
  void start(std::uint32_t seed) {
    game_ = game_ ? std::make_unique<Game>(seed, game_->roster()) : std::make_unique<Game>(seed);
    presentation_.startLevel(*game_);
    overlay_ = Overlay::None;
    hud_ = {};
    tick_.reset();
  }
  void toggle(Overlay o) {
    if (game_->mode == Mode::Playing) overlay_ = overlay_ == o ? Overlay::None : o;
  }

  void handlePanels(const InputFrame& in) {
    if (in.wasPressed(Action::Map)) toggle(Overlay::Map);
    if (in.wasPressed(Action::Stats)) toggle(Overlay::Stats);
    if (in.wasPressed(Action::Pause)) toggle(overlay_ == Overlay::None ? Overlay::Pause : overlay_);
  }

  std::optional<Vec2> aim(const InputFrame& in, std::optional<int> hovered) const {
    if (hovered) return game_->unit(*hovered).position();
    return game_->view.toWorld(in.mouse);
  }

  void handleMouse(const InputFrame& in, std::optional<int> hovered) {
    if (in.rightPressed) game_->useSkill(0, SkillId::Fireball, aim(in, hovered));
    if (!in.leftPressed) return;
    if (hovered) return game_->orderAttack(*hovered);
    const Vec2 p = game_->view.toWorld(in.mouse);
    game_->orderMove(p);
    // Clicking a nearby object uses it.
    const Interaction action = game_->interaction();
    const auto clicked = [&](Vec2 o) { return distance(o, p) < 40; };
    const bool portal = std::any_of(game_->portals.begin(), game_->portals.end(), clicked);
    if ((action == Interaction::Chest && clicked(game_->chest)) || (action == Interaction::Exit && clicked(game_->exit)) ||
        (action == Interaction::Portal && portal))
      game_->interact();
  }

  void handleKeys(const InputFrame& in, std::optional<int> hovered) {
    if (in.wasPressed(Action::Fireball)) game_->useSkill(0, SkillId::Fireball, aim(in, hovered));
    if (in.wasPressed(Action::Blizzard)) game_->useSkill(0, SkillId::Blizzard, aim(in, hovered));
    if (in.numberPressed) game_->useFollowerSkill(*in.numberPressed, aim(in, hovered));
    if (in.wasPressed(Action::Potion)) game_->drinkPotion();
    if (in.wasPressed(Action::Interact)) game_->interact();
  }

  // Skills clicked in the HUD aim automatically.
  void handleHud() {
    if (hud_.slashPressed) game_->attackNearest();
    if (hud_.skill) game_->useSkill(hud_.skill->unitId, hud_.skill->skill, std::nullopt);
    if (hud_.addFollower) game_->addFollower(*hud_.addFollower);
    if (hud_.removeFollower) game_->removeLastFollower();
    if (hud_.potion) game_->drinkPotion();
    if (hud_.interact) game_->interact();
    if (hud_.map) toggle(Overlay::Map);
    if (hud_.stats) toggle(Overlay::Stats);
    if (hud_.pause) toggle(Overlay::Pause);
    if (hud_.sound) presentation_.sounds.enabled = !presentation_.sounds.enabled;
    if (hud_.close) overlay_ = Overlay::None;
    if (hud_.retry) start(game_->seed);
    else if (hud_.newMap) start(randomSeed());
  }

  Presentation presentation_;
  std::unique_ptr<Game> game_;
  Overlay overlay_ = Overlay::None;
  HudResult hud_;
  FixedTick tick_{kStep};
  bool wasFocused_ = false;
  std::mt19937 random_{std::random_device{}()};
};

}  // namespace

int main() {
  App app;
  runWindow("Dusk Vault", 1280, 760, [&](double dt) { app.frame(dt); }, [&] { app.load(); }, [&] { app.unload(); });
}
