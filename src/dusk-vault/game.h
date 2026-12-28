// Dusk Vault simulation. It never draws or plays sound, so it can be tested
// without a window. The presentation reads the state and drains the events.
//
//   level.cpp   the map, spawning units and the party
//   combat.cpp  Basic attacks, skills, damage and death
//   game.cpp    one simulation step: hero control, NPC AI and movement
//   actions.cpp potions, the chest and portals
#pragma once
#include <memory>
#include <optional>
#include <random>
#include <string>
#include <vector>

#include "combat-system/damage-resolution.h"
#include "combat-system/death-loot.h"
#include "dusk-vault/unit.h"
#include "game-loop/events.h"
#include "rendering-layer/map.h"
#include "world-system/dungeon-generation.h"
#include "world-system/formation.h"
#include "world-system/line-of-sight.h"
#include "world-system/spatial-hash.h"

namespace nv::vault {

enum class Mode { Playing, Won, Lost };
enum class Interaction { None, Exit, Chest, Return, Portal };
// What a unit starts to do. The presentation chooses how it looks.
enum class UnitAction { Melee, Shoot, Cast };
enum class Sound { Fire, Ice, Hurt, Swing, Loot, Kill, Bolt, Zap };

struct GameEvent {
  enum class Type { Hit, Burst, Slash, Lightning, Sound, Message, HeroHurt, Shake, Action, UnitDied };
  Type type{};
  Vec2 position{};
  Vec2 end{};                // Lightning
  HitResult hit{};           // Hit
  std::uint32_t color = 0;   // Burst, as 0xRRGGBB
  int count = 0;             // Burst
  double power = 65;         // Burst
  double angle = 0, reach = 0;  // Slash
  bool ally = false;         // Slash: the attacker. Hit and UnitDied: the target.
  int unitId = 0;            // Action, UnitDied
  UnitAction action{};       // Action
  Hand hand = Hand::Main;    // Action
  Sound sound{};             // Sound
  std::string text{};        // Message
  double seconds = 0;        // Message, Shake, Action
};

// A fireball or the bolt of a staff. The damage is set when it is fired.
struct Shot {
  Projectile motion;
  double magicDamage = 0;
  bool fireball = false;
  std::uint32_t color = 0;  // Bolt
};
struct Blizzard {
  AreaSpell spell;
  double magicDamage = 0;
};

// What the player asks for in one step.
struct Commands {
  int moveX = 0, moveY = 0;  // Screen directions.
  bool walk = false;
  bool slash = false;        // Stop and attack.
  bool holdFireball = false;
  std::optional<Vec2> aim;   // World position under the mouse.
};

class Game {
 public:
  using Roster = std::vector<UnitKind>;  // The followers of the party.
  explicit Game(std::uint32_t seed, Roster roster = {UnitKind::Mage, UnitKind::Warrior});
  Game(const Game&) = delete;

  void step(const Commands& commands);

  // One-off player actions.
  void orderMove(Vec2 target);
  void orderAttack(int unitId);
  void attackNearest();
  // Without an aim, the skill aims at the closest enemy.
  void useSkill(int unitId, SkillId skill, std::optional<Vec2> aim);
  void useFollowerSkill(int number, std::optional<Vec2> aim);  // Counted over all followers.
  void drinkPotion();
  void interact();

  // Test controls, not a feature of the game.
  void addFollower(UnitKind kind);
  void removeLastFollower();

  Interaction interaction() const;
  bool canSee(Vec2 from, Vec2 to) const { return traceLineOfSight(grid, kCell, from, to).clear; }
  bool visibleToHero(const Unit& u) const;
  Unit& unit(int id) { return *byId_[id]; }
  const Unit& unit(int id) const { return *byId_[id]; }
  Unit& hero() { return *byId_[0]; }
  const Unit& hero() const { return *byId_[0]; }
  const Unit& boss() const { return *byId_[bossId]; }
  Roster roster() const;

  std::uint32_t seed;
  Mode mode = Mode::Playing;
  double time = 0;
  IsoView view;  // Kept up to date by the presentation. Used for off-screen recovery.
  Dungeon dungeon;
  OccupancyGrid grid;
  std::vector<std::unique_ptr<Unit>> units;
  std::vector<int> party;  // Unit IDs. The hero is first and always has ID 0.
  int bossId = 0;
  KillCounter kills;
  std::vector<Vec2> portals;
  Vec2 exit, chest;
  bool chestOpen = false;
  std::vector<Shot> shots;
  std::vector<Blizzard> blizzards;
  std::optional<Vec2> moveOrder;
  std::optional<int> attackOrder;
  int potions = kStartPotions;
  double potionCooldown = 0;
  EventQueue<GameEvent> events;

 private:
  GridObstacles walls_;
  SpatialHash hash_;
  std::vector<Unit*> byId_;  // IDs are never reused, so a removed unit leaves a gap.
  Formation formation_;
  std::vector<SlotTarget> slots_;
  double untilSlots_ = 0;
  std::mt19937 random_;

  // level.cpp
  void buildLevel();
  void placeParty(const Roster& roster);
  void placeEnemies();
  Unit& spawn(UnitKind kind, Vec2 at);
  void updateFormation();
  double formationRadius() const { return formation_.slots.empty() ? 0 : formation_.slots.back().radius; }

  // Queries
  std::vector<Body> bodiesNear(Vec2 at, double radius) const;
  std::optional<Obstacle> blockerFor(const Unit& u, Vec2 from, Vec2 to) const;
  bool fits(const Unit& u, Vec2 at) const;
  std::optional<int> closestTarget(const Unit& u, double range, Faction wanted) const;
  double roll() { return std::uniform_real_distribution<double>(0, 1)(random_); }

  // Events
  void message(std::string text, double seconds);
  void sound(Sound s);
  void burst(Vec2 at, std::uint32_t color, int count = 12, double power = 65);
  // The unit stands still for an attack or a cast.
  void act(Unit& u, UnitAction action, double seconds, std::optional<double> angle, Hand hand = Hand::Main);

  // combat.cpp
  void strike(Unit& attacker, Unit& target);
  void shootBolt(Unit& attacker, Vec2 target);
  void weaponHit(Unit& attacker, Unit& target, double damageScale = 1);
  void magicHit(Unit& target, double damage);
  void afterHit(Unit& target, HitResult hit);
  void onDeath(Unit& u);
  std::optional<Vec2> autoAim(const Unit& caster, double range) const;
  // Each returns false when the skill could not be used.
  bool castFireball(Unit& caster, const SkillConfig& skill, std::optional<Vec2> aim);
  bool castBlizzard(Unit& caster, const SkillConfig& skill, std::optional<Vec2> aim);
  bool castLightningBolt(Unit& caster, const SkillConfig& skill, std::optional<Vec2> aim);
  bool castWhirlwind(Unit& caster, const SkillConfig& skill);
  void updateShots();
  void updateBlizzards();

  // game.cpp
  double move(Unit& u, std::optional<Vec2> target, double speed, bool manual);
  void travel(Unit& u, std::optional<Vec2> target, bool wantRun, bool manual = false);
  void rest(Unit& u);
  void recoverResources(Unit& u);
  void warp(Unit& u, Vec2 to);
  void bringBack(Unit& follower, bool atScreenEdge);
  void controlHero(const Commands& commands);
  void updateSlots();
  void updateNpc(Unit& u);
  std::optional<int> findNpcTarget(const Unit& u, double toHero) const;
  bool updateBlast(Unit& boss, std::optional<double> targetDistance);
};

}  // namespace nv::vault
