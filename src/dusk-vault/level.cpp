// The map, spawning units and the party.
#include "dusk-vault/game.h"

namespace nv::vault {

Game::Game(std::uint32_t seed_, Roster roster)
    : seed(seed_), walls_(grid, kCell), hash_(kHashCell), random_(seed_ ^ 0x9e3779b9u) {
  buildLevel();
  placeParty(roster);
  placeEnemies();
}

void Game::buildLevel() {
  dungeon = generateDungeon({seed, 4, 69, 7, 3, RoomShape::Mixed});
  dungeon.nodes[dungeon.start].shape = RoomShape::Octagon;
  dungeon.nodes[dungeon.boss].shape = RoomShape::Octagon;
  grid = rasterizeDungeon(dungeon);
  portals = {{180, 180}, dungeon.nodes[dungeon.portal].centre * kCell};
  exit = dungeon.exit * kCell;
  chest = dungeon.nodes[dungeon.treasure].centre * kCell;
}

void Game::placeParty(const Roster& roster) {
  const Vec2 entry = dungeon.nodes[0].centre * kCell;
  spawn(UnitKind::Knight, entry);
  const Formation places = ringSlots({static_cast<int>(roster.size()), kFirstRing, kRingSpacing, kRingGap, 14, kFollowerRadius});
  for (std::size_t i = 0; i < roster.size(); i++) {
    // A slot inside a wall falls back to the entry, because allies may overlap.
    const Vec2 p = slotPosition(entry, kPi / 4, places.slots[i].angle, places.slots[i].radius);
    spawn(roster[i], canMove(walls_, p, p, kFollowerRadius) && canSee(entry, p) ? p : entry);
  }
  updateFormation();
}

void Game::placeEnemies() {
  int enemies = 0;
  const auto enemy = [&](UnitKind kind, Vec2 at) {
    enemies++;
    return spawn(kind, at).id;
  };
  for (const auto& n : dungeon.nodes) {
    const Vec2 p = n.centre * kCell;
    if (n.type == NodeType::Boss) bossId = enemy(UnitKind::King, p);
    if (n.type == NodeType::Boss || n.type == NodeType::Start || n.type == NodeType::Portal) continue;
    const bool treasure = n.type == NodeType::Treasure;
    if (n.type != NodeType::Normal || n.adjacent.size() == 1 || n.id % 2)
      enemy(n.id % 3 == 0 || treasure ? UnitKind::Brute : UnitKind::Skeleton, p);
    if (n.type == NodeType::Room || treasure) enemy(UnitKind::Skeleton, p + Vec2{40, 40});
  }
  const Vec2 entry = hero().position();
  const Vec2 first = dungeon.nodes[dungeon.nodes[0].adjacent[0]].centre * kCell;
  enemy(UnitKind::Skeleton, polar(entry, angleTo(entry, first), 222));
  kills = KillCounter(enemies, kKillsPerPotion);
}

Unit& Game::spawn(UnitKind kind, Vec2 at) {
  int sameKind = 0;
  for (int id : party) sameKind += unit(id).kind == kind;
  auto owned = std::make_unique<Unit>(walls_, at);
  Unit& u = *owned;
  u.id = static_cast<int>(byId_.size());
  equip(u, kind, sameKind);
  u.agent.dynamicBlocker = [this, &u](Vec2 from, Vec2 to) { return blockerFor(u, from, to); };
  hash_.insert(u.id, at);
  byId_.push_back(&u);
  if (u.ally()) party.push_back(u.id);
  units.push_back(std::move(owned));
  return u;
}

void Game::updateFormation() {
  formation_ = ringSlots({static_cast<int>(party.size()) - 1, kFirstRing, kRingSpacing, kRingGap, 14, kFollowerRadius});
  slots_.clear();
  untilSlots_ = 0;
}

Game::Roster Game::roster() const {
  Roster out;
  for (std::size_t i = 1; i < party.size(); i++) out.push_back(unit(party[i]).kind);
  return out;
}

void Game::addFollower(UnitKind kind) {
  Unit& u = spawn(kind, hero().position());
  updateFormation();
  bringBack(u, false);
  message(u.profile.name + " joined the party", 2);
}

void Game::removeLastFollower() {
  if (party.size() < 2) return message("There is no follower to remove", 2);
  const int id = party.back();
  message(unit(id).profile.name + " left the party", 2);
  party.pop_back();
  hash_.remove(id);
  byId_[id] = nullptr;
  std::erase_if(units, [&](const auto& u) { return u->id == id; });
  updateFormation();
}

std::vector<Body> Game::bodiesNear(Vec2 at, double radius) const {
  std::vector<Body> out;
  for (int id : hash_.circle(at, radius)) {
    const Unit& u = unit(id);
    out.push_back({id, u.position(), u.radius(), u.faction});
  }
  return out;
}

std::optional<Obstacle> Game::blockerFor(const Unit& u, Vec2 from, Vec2 to) const {
  // The margin covers the largest unit, because the hash stores only centres.
  const auto others = bodiesNear(from, distance(from, to) + u.radius() + 24);
  const Body* b = firstBlockingBody({u.id, from, u.radius(), u.faction}, from, to, others);
  if (!b) return std::nullopt;
  return obstacleFromBody(*b);
}

bool Game::fits(const Unit& u, Vec2 at) const {
  return canMove(walls_, at, at, u.radius()) && !blockerFor(u, at, at);
}

std::optional<int> Game::closestTarget(const Unit& u, double range, Faction wanted) const {
  return nearestVisibleTarget(u.position(), range, wanted, bodiesNear(u.position(), range),
                              [&](Vec2 p) { return canSee(u.position(), p); });
}

bool Game::visibleToHero(const Unit& u) const {
  return distance(hero().position(), u.position()) < kVision && canSee(hero().position(), u.position());
}

void Game::message(std::string text, double seconds) {
  GameEvent e{GameEvent::Type::Message, {}};
  e.text = std::move(text);
  e.seconds = seconds;
  events.push(std::move(e));
}
void Game::sound(Sound s) {
  GameEvent e{GameEvent::Type::Sound, {}};
  e.sound = s;
  events.push(std::move(e));
}
void Game::burst(Vec2 at, std::uint32_t color, int count, double power) {
  GameEvent e{GameEvent::Type::Burst, at};
  e.color = color;
  e.count = count;
  e.power = power;
  events.push(std::move(e));
}

}  // namespace nv::vault
