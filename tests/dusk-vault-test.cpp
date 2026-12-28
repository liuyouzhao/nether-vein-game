// Plays complete levels without a window, with a scripted player.
#include "dusk-vault/game.h"

#include <queue>

#include "check.h"
using namespace nv;
using namespace nv::vault;

namespace {

// Pathfinding only for the scripted player. The game itself never uses it.
std::vector<Vec2> route(const OccupancyGrid& g, Vec2 from, Vec2 to) {
  const auto index = [&](Vec2 p) { return cellOf(p.y, kCell) * g.cols + cellOf(p.x, kCell); };
  std::vector<int> parent(g.cells.size(), -1);
  std::queue<int> open;
  open.push(index(from));
  parent[index(from)] = index(from);
  while (!open.empty()) {
    const int a = open.front(), x = a % g.cols, y = a / g.cols;
    open.pop();
    for (auto [dx, dy] : {std::pair{1, 0}, {-1, 0}, {0, 1}, {0, -1}}) {
      const int b = (y + dy) * g.cols + x + dx;
      if (g.blocked(x + dx, y + dy) || parent[b] >= 0) continue;
      parent[b] = a;
      open.push(b);
    }
  }
  std::vector<Vec2> path;
  for (int a = index(to); parent[a] >= 0 && a != parent[a]; a = parent[a])
    path.push_back({(a % g.cols + 0.5) * kCell, (a / g.cols + 0.5) * kCell});
  std::reverse(path.begin(), path.end());
  return path;
}

// Puts an enemy next to a unit. It always gets hit and never dies.
Unit& dummy(Game& g, int index, Vec2 at) {
  Unit& e = *g.units[g.party.size() + index];
  e.agent.position = at;
  e.stats.maxHp = e.resources.hp = 1e6;
  e.stats.dodgeRate = 0;
  return e;
}
void alwaysHit(Unit& u) {
  u.equipment.hitRate = 1;
  u.derive();
}
int followersNear(const Game& g, double range) {
  int n = 0;
  for (int id : g.party) n += id != 0 && distance(g.unit(id).position(), g.hero().position()) < range;
  return n;
}

void checkRules(const Game& g) {
  for (const auto& u : g.units) {
    CHECK(u->resources.hp >= 0 && u->resources.hp <= u->stats.maxHp);
    CHECK(u->resources.mp >= -1e-9 && u->resources.mp <= u->stats.maxMp);
    if (!u->alive()) continue;
    CHECK(canMove(GridObstacles(g.grid, kCell), u->position(), u->position(), u->radius() - 0.01));
    for (const auto& o : g.units) {
      if (!o->alive() || o->id <= u->id || (u->faction == Faction::Ally && o->faction == Faction::Ally)) continue;
      CHECK(distance(u->position(), o->position()) >= u->radius() + o->radius() - 0.01);
    }
  }
}

// A scripted player clears complete maps. The hero cannot die, because this
// checks the rules and the level, not the balance.
void playMaps() {
  int bolts = 0;
  for (std::uint32_t seed : {1u, 777u, 12345u, 58219u, 99999u, 4242u}) {
    Game g(seed);
    g.view.width = 1280;
    g.view.height = 720;
    int enemyDeaths = 0, movedWhileActing = 0, revived = 0;
    std::vector<bool> heroFacings(kFacingCount), otherFacings(kFacingCount);
    std::vector<bool> dead(g.units.size());
    for (int i = 0; i < 60 * 60 * 15 && g.mode == Mode::Playing; i++) {
      Unit& h = g.hero();
      h.resources.hp = h.stats.maxHp;
      if (i % 6 == 0) {
        std::optional<int> target;
        double best = 1e18;
        for (const auto& u : g.units)
          if (!u->ally() && u->alive() && distance(u->position(), h.position()) < best) {
            best = distance(u->position(), h.position());
            target = u->id;
          }
        const Vec2 goal = target ? g.unit(*target).position() : g.exit;
        if (target && best < 250 && g.canSee(h.position(), goal)) {
          if (g.attackOrder != target) g.orderAttack(*target);
          g.useSkill(0, SkillId::Fireball, goal);
          g.useSkill(0, SkillId::Blizzard, goal);
          g.useFollowerSkill(0, goal);
          g.useFollowerSkill(1, goal);
        } else if (!target && g.interaction() == Interaction::Exit) {
          g.interact();
        } else {
          const auto path = route(g.grid, h.position(), goal);
          if (!path.empty()) g.orderMove(path[std::min<std::size_t>(1, path.size() - 1)]);
        }
        if (g.interaction() == Interaction::Chest) g.interact();
      }
      std::vector<Vec2> before;
      for (const auto& u : g.units) before.push_back(u->position());
      const std::size_t shots = g.shots.size();
      g.step({});
      bolts += g.shots.size() > shots && !g.shots.back().fireball;
      for (std::size_t k = 0; k < g.units.size(); k++) {
        const Unit& u = *g.units[k];
        // Follower recovery may still move a busy unit, over a long distance.
        const double moved = distance(before[k], u.position());
        movedWhileActing += u.lock.active() && moved > 1e-9 && moved < 20;
        (u.id == 0 ? heroFacings : otherFacings)[u.facing] = true;
        revived += dead[k] && u.alive();
        dead[k] = !u.alive();
      }
      g.events.drain([&](const GameEvent& e) { enemyDeaths += e.type == GameEvent::Type::UnitDied && !e.ally; });
      if (i % 30 == 0) checkRules(g);
    }
    const auto count = [](const std::vector<bool>& v) { return static_cast<int>(std::count(v.begin(), v.end(), true)); };
    std::printf("seed %u: %s, %d of %d enemies, %.0f s, facings %d and %d\n", seed, g.mode == Mode::Won ? "won" : "not finished",
                g.kills.kills(), g.kills.total(), g.time, count(heroFacings), count(otherFacings));
    CHECK(g.mode == Mode::Won);
    CHECK(enemyDeaths == g.kills.total());
    CHECK(movedWhileActing == 0);
    CHECK(revived == 0);
    CHECK(count(otherFacings) == kFacingCount);
  }
  CHECK(bolts > 0);
}

// The same seed and commands give the same result.
void repeatable() {
  Game a(4242), b(4242);
  for (int i = 0; i < 1200; i++)
    for (Game* g : {&a, &b}) {
      if (i % 200 == 0) g->useFollowerSkill(0, Vec2{500, 500});
      g->step({(i / 100) % 3 - 1, (i / 170) % 3 - 1, false, i % 50 < 5, true, Vec2{500, 500}});
    }
  CHECK(a.hero().position() == b.hero().position());
  CHECK(a.unit(1).position() == b.unit(1).position());
  CHECK(a.hero().resources.hp == b.hero().resources.hp);
}

void keysTurnTheHero() {
  // Screen directions, in the order of the facings from south-east.
  const int keys[8][2] = {{1, 1}, {0, 1}, {-1, 1}, {-1, 0}, {-1, -1}, {0, -1}, {1, -1}, {1, 0}};
  for (int f = 0; f < kFacingCount; f++) {
    Game g(12345);
    for (int i = 0; i < 5; i++) g.step({keys[f][0], keys[f][1], false, false, false, {}});
    CHECK(g.hero().facing == f);
  }
}

// A Basic attack hits one target, and Whirlwind hits every close enemy.
void attacksAndTargets() {
  const auto hurt = [](const std::vector<Unit*>& enemies) {
    return std::count_if(enemies.begin(), enemies.end(), [](const Unit* e) { return e->resources.hp < 1e6; });
  };
  for (int member : {0, 2}) {
    Game g(12345);
    g.view.width = 1280;
    g.view.height = 720;
    Unit& u = g.unit(member);
    for (int id : g.party) g.unit(id).attackCooldown = id == member ? 0 : 100;  // Only this one attacks.
    alwaysHit(u);
    std::vector<Unit*> enemies;
    for (int i = 0; i < 3; i++) enemies.push_back(&dummy(g, i, u.position() + Vec2{52, -26.0 + i * 26}));
    for (int i = 0; i < 60 && u.attackCooldown == 0; i++) g.step({0, 0, false, true, false, {}});
    CHECK(u.attackCooldown > 0);
    CHECK(hurt(enemies) == 1);
    if (member == 0) continue;
    for (int i = 0; i < 30; i++) g.step({});  // Lets the crowd come closer.
    for (Unit* e : enemies) e->resources.hp = 1e6;
    g.useFollowerSkill(1, std::nullopt);
    CHECK(hurt(enemies) == 3);
    CHECK_NEAR(u.skills[0].cooldownLeft, 5, 1e-9);
  }
}

void followerSkills() {
  Game g(12345);
  Unit& mage = g.unit(1);
  Unit& warrior = g.unit(2);
  CHECK(mage.profile.name == "Elara" && warrior.profile.name == "Bram");
  const int first = static_cast<int>(g.party.size());  // The first enemies follow the party.
  g.useFollowerSkill(1, std::nullopt);  // Nobody is close, so it costs nothing.
  CHECK(warrior.resources.mp == warrior.stats.maxMp && warrior.skills[0].cooldownLeft == 0);
  g.useFollowerSkill(0, mage.position() + Vec2{100, 0});
  CHECK_NEAR(mage.resources.mp, mage.stats.maxMp - 40, 1e-9);
  CHECK(mage.lock.active() && mage.skills[0].cooldownLeft == 3 && mage.facing == 0);
  g.useFollowerSkill(0, mage.position() + Vec2{100, 0});  // Still on cooldown.
  CHECK_NEAR(mage.resources.mp, mage.stats.maxMp - 40, 1e-9);
  mage.resources.hp = 0;
  mage.skills[0].cooldownLeft = 0;
  g.useFollowerSkill(0, mage.position() + Vec2{100, 0});
  CHECK(mage.skills[0].cooldownLeft == 0);
  g.useFollowerSkill(9, std::nullopt);  // No such skill.
  CHECK(g.unit(first).faction == Faction::Enemy);
}

void weaponsOfTheMage() {
  const Game g(12345);
  const Unit& mage = g.unit(1);
  // The rapier does more physical damage than the staff.
  CHECK(mage.meleeHand == Hand::Off && mage.meleeWeapon().type == WeaponType::Rapier);
  CHECK(mage.shootRange() == 250 && mage.stats.magicDamage == 500);
  CHECK(g.hero().meleeHand == Hand::Main && g.hero().shootRange() == 0);
}

void partySize() {
  Game g(12345);
  g.view.width = 1280;
  g.view.height = 720;
  g.addFollower(UnitKind::Mage);
  CHECK(g.party.size() == 4 && g.unit(g.party[3]).profile.name == "Mage 2");
  CHECK(g.unit(g.party[3]).mainHand.name == "Ember Staff");
  for (int i = 0; i < 26; i++) g.addFollower(i % 2 ? UnitKind::Mage : UnitKind::Warrior);
  for (int i = 0; i < 300; i++) g.step({1, 0, false, false, false, {}});
  CHECK(g.party.size() == 30 && followersNear(g, 400) >= 25);
  checkRules(g);

  Game next(777, g.roster());  // The next map keeps the party.
  CHECK(next.party.size() == 30);
  for (int i = 0; i < 40; i++) {
    next.removeLastFollower();
    next.step({0, 1, false, false, false, {}});
  }
  CHECK(next.party.size() == 1 && next.units.front()->id == 0);
  next.addFollower(UnitKind::Mage);
  CHECK(next.unit(next.party[1]).profile.name == "Elara");
}

// Off-screen followers return to the screen, and dead ones stay dead.
void recovery() {
  Game g(12345);
  g.step({});
  Unit& mage = g.unit(1);
  Unit& warrior = g.unit(2);
  const Vec2 far = g.dungeon.nodes[g.dungeon.portal].centre * kCell;
  CHECK(distance(far, g.hero().position()) > 600);
  mage.agent.position = warrior.agent.position = far;
  warrior.resources.hp = 0;
  g.step({});
  const Vec2 seen = g.view.toScreen(mage.position());
  CHECK(seen.x >= 18 && seen.y >= 40 && seen.x <= g.view.width - 18 && seen.y <= g.view.height - 20);
  CHECK(g.canSee(g.hero().position(), mage.position()));
  for (int i = 0; i < 60 * 20; i++) g.step({});
  CHECK(!warrior.alive() && warrior.position() == far);
  CHECK(Game(1, g.roster()).unit(2).alive());
}

void chestAndPotion() {
  Game g(7);
  Unit& h = g.hero();
  h.agent.position = g.chest;
  CHECK(g.interaction() == Interaction::Chest);
  const double damage = h.stats.physicalMin;
  g.interact();
  CHECK(g.chestOpen && h.mainHand.ignoresArmourOnCritical && g.potions == kStartPotions + kChestPotions);
  CHECK_NEAR(h.stats.physicalMin, damage + 16, 1e-9);
  h.resources.hp = 1;
  g.drinkPotion();
  CHECK_NEAR(h.resources.hp, 181, 1e-9);
  CHECK_NEAR(h.stats.physicalMin, damage + 26, 1e-9);
}

}  // namespace

int main() {
  playMaps();
  repeatable();
  keysTurnTheHero();
  attacksAndTargets();
  followerSkills();
  weaponsOfTheMage();
  partySize();
  recovery();
  chestAndPotion();
  return test::finish();
}
