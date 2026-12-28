// One simulation step: hero control, NPC AI and movement.
#include "dusk-vault/game.h"

namespace nv::vault {

void Game::step(const Commands& commands) {
  if (mode != Mode::Playing) return;
  time += kStep;
  for (auto& u : units) u->tickTimers(kStep);
  potionCooldown = std::max(0.0, potionCooldown - kStep);
  controlHero(commands);
  view.focus = hero().position();
  updateShots();
  updateBlizzards();
  updateSlots();
  for (std::size_t i = 0; i < units.size() && mode == Mode::Playing; i++)
    if (units[i]->id != 0) updateNpc(*units[i]);
}

void Game::orderMove(Vec2 target) {
  const bool same = moveOrder && distance(*moveOrder, target) < 1e-7;
  attackOrder.reset();
  moveOrder = target;
  if (!same) hero().agent.resetState();
}
void Game::orderAttack(int id) {
  attackOrder = id;
  moveOrder.reset();
  hero().agent.resetState();
}
void Game::attackNearest() {
  attackOrder = closestTarget(hero(), kEnemyAggro, Faction::Enemy);
  moveOrder.reset();
}

void Game::warp(Unit& u, Vec2 to) {
  u.agent.position = to;
  u.agent.target = to;
  u.agent.resetState();
  hash_.move(u.id, to);
  if (u.id == 0) view.focus = to;
  burst(to, 0xb4b6ff, 23);
}

// Follower recovery: puts a living follower back near the hero. It never revives.
void Game::bringBack(Unit& u, bool atScreenEdge) {
  RecoveryQuery q;
  q.leader = hero().position();
  q.follower = u.position();
  q.ringStep = kCell;
  q.rings = atScreenEdge ? 11 : 3;
  q.preferScreenEdge = atScreenEdge;
  q.screenEdgeDistance = [this](Vec2 p) -> std::optional<double> {
    const Vec2 s = view.toScreen(p);
    if (s.x < 18 || s.y < 40 || s.x > view.width - 18 || s.y > view.height - 20) return std::nullopt;
    return std::min({s.x, view.width - s.x, s.y, view.height - s.y});
  };
  q.isValid = [&](Vec2 p) { return fits(u, p) && canSee(hero().position(), p); };
  const auto spot = findRecoveryPoint(q);
  if (spot) warp(u, *spot);  // Otherwise it tries again on the next update.
}

double Game::move(Unit& u, std::optional<Vec2> target, double speed, bool manual) {
  const Vec2 before = u.position();
  if (!target || distance(before, *target) <= 2) {
    u.walkPhase = 0;
    return 0;
  }
  if (manual) {
    const Vec2 next = polar(before, angleTo(before, *target), speed * kStep);
    if (canMove(walls_, before, next, u.radius()) && !blockerFor(u, before, next)) u.agent.position = next;
    u.agent.resetState();
  } else {
    if (distance(u.agent.target, *target) > 65) u.agent.resetState();
    u.agent.target = *target;
    u.agent.speed = speed;
    u.agent.tick(kStep);
  }
  const Vec2 d = u.position() - before;
  const double moved = length(d);
  if (moved > 0.03) u.facing = turnFacing(u.facing, std::atan2(d.y, d.x));
  else if (manual) u.facing = facingOf(angleTo(before, *target));
  if (u.agent.state() == SteerState::Stopped && moved == 0) u.walkPhase = 0;
  else u.walkPhase += moved * 0.13;
  hash_.move(u.id, u.position());
  return moved;
}

// Movement and stamina, shared by the hero and the followers.
void Game::travel(Unit& u, std::optional<Vec2> target, bool wantRun, bool manual) {
  const bool rested = u.resources.canRun(u.stats, kResourceRates);
  const bool run = wantRun && rested && target;
  const double moved = move(u, target, u.stats.runSpeed * (run ? 1 : kWalkShare) * u.speedShare(), manual);
  u.running = run;
  u.stride = std::fmod(u.stride + moved / (run ? kRunStride : kWalkStride), 1.0);
  u.resources.updateStamina(run && moved > 1e-8, u.stats, kResourceRates, kStep);
}

void Game::rest(Unit& u) {
  u.walkPhase = 0;
  if (u.ally()) travel(u, std::nullopt, false);
}

void Game::recoverResources(Unit& u) { u.resources.recover(time - u.lastCombat, u.stats, kResourceRates, kStep); }

void Game::controlHero(const Commands& cmd) {
  Unit& h = hero();
  const double reach = h.meleeWeapon().reach;
  const bool manual = cmd.moveX || cmd.moveY;
  std::optional<Vec2> goal = moveOrder;
  if (manual) {
    attackOrder.reset();
    moveOrder.reset();
    goal = polar(h.position(), std::atan2(cmd.moveY - cmd.moveX, cmd.moveY + cmd.moveX), 50);
  } else if (attackOrder) {
    const Unit& t = unit(*attackOrder);
    const double d = distance(h.position(), t.position());
    goal.reset();
    if (!t.alive() || d > kVision || !canSee(h.position(), t.position())) attackOrder.reset();
    else if (d > reach - 2) goal = t.position();
  }
  if (moveOrder && distance(h.position(), *moveOrder) < 4) {
    moveOrder.reset();
    goal.reset();
  }
  recoverResources(h);
  if (cmd.holdFireball) {
    const OwnedSkill& fireball = *h.findSkill(SkillId::Fireball);
    if (checkCast(skillInfo(fireball.id).config, fireball.cooldownLeft, h.resources.mp) == CastCheck::Ready)
      useSkill(h.id, fireball.id, cmd.aim);
  }

  // A chosen enemy comes first, then the closest one in reach.
  std::optional<int> target = attackOrder;
  if (!target) target = closestTarget(h, reach, Faction::Enemy);
  else if (distance(h.position(), unit(*target).position()) > reach) target.reset();
  const bool stuck = h.agent.state() == SteerState::Stopped && !manual;
  if (target && (cmd.slash || attackOrder || !goal || stuck)) {
    strike(h, unit(*target));
    goal.reset();
  }
  if (h.lock.active()) goal.reset();
  travel(h, goal, !cmd.walk, manual && goal);
}

void Game::updateSlots() {
  untilSlots_ -= kStep;
  if (untilSlots_ > 0) return;
  untilSlots_ = kSlotRefresh;
  auto enemies = bodiesNear(hero().position(), formationRadius() + kSlotEnemyMargin);
  std::erase_if(enemies, [](const Body& b) { return b.faction != Faction::Enemy; });
  slots_ = resolveSlotTargets(hero().position(), kPi / 4, formation_, kSlotSpacing, kFollowerRadius, walls_, enemies);
}

std::optional<int> Game::findNpcTarget(const Unit& u, double toHero) const {
  if (!u.ally()) return closestTarget(u, u.id == bossId ? kBossAggro : kEnemyAggro, Faction::Ally);
  // Followers fight only while they are close to the hero.
  if (toHero >= std::max(kFollowerLeash, formationRadius() + kLeashBeyondFormation)) return std::nullopt;
  const double range = std::max({kFollowerAggro, u.meleeWeapon().reach, u.shootRange()});
  return closestTarget(u, range, Faction::Enemy);
}

// Returns true while the blast attack keeps the Boss from doing anything else.
bool Game::updateBlast(Unit& u, std::optional<double> targetDistance) {
  const auto phase = u.blast.tick(kStep, targetDistance.has_value(), targetDistance && *targetDistance < kBlastTrigger);
  if (phase == BlastAttack::Phase::Blast) {
    burst(u.position(), 0xff5739, 50, 245);
    GameEvent shake{GameEvent::Type::Shake, u.position()};
    shake.seconds = 0.15;
    events.push(std::move(shake));
    sound(Sound::Hurt);
    for (int id : party) {
      Unit& o = unit(id);
      if (distance(o.position(), u.position()) < kBlastRadius && canSee(o.position(), u.position())) magicHit(o, kBlastDamage);
    }
  }
  return phase != BlastAttack::Phase::None;
}

void Game::updateNpc(Unit& u) {
  if (!u.alive()) return;
  const double toHero = distance(hero().position(), u.position());
  if (u.ally()) recoverResources(u);
  else if (toHero > kVision + 100) return;

  NpcSituation s;
  s.isFollower = u.ally();
  const Vec2 screen = view.toScreen(u.position());
  s.offScreen = screen.x < 0 || screen.y < 0 || screen.x > view.width || screen.y > view.height;
  s.busy = u.lock.active();
  s.distanceToLeader = toHero;
  s.recoverDistance = kFollowerRecoverDistance;
  s.meleeReach = u.meleeWeapon().reach;
  s.shootRange = u.shootRange();
  const std::optional<int> target = s.busy ? std::nullopt : findNpcTarget(u, toHero);
  if (target) s.targetDistance = distance(u.position(), unit(*target).position());
  if (u.id == bossId && !s.busy && updateBlast(u, s.targetDistance)) return;

  // Followers run with their own stamina. Enemies have a fixed pace.
  const auto go = [&](Vec2 to) {
    if (u.ally()) travel(u, to, true);
    else move(u, to, u.pace * u.speedShare(), false);
  };
  const NpcAction action = decideNpcAction(s);
  switch (action) {
    case NpcAction::Recover: return bringBack(u, true);
    case NpcAction::Melee:
    case NpcAction::Shoot:
      if (action == NpcAction::Melee) strike(u, unit(*target));
      else shootBolt(u, unit(*target).position());
      if (target == 0) hero().lastCombat = time;
      return rest(u);
    case NpcAction::Chase: return go(unit(*target).position());
    case NpcAction::FollowSlot: {
      const auto place = std::find(party.begin(), party.end(), u.id) - party.begin() - 1;
      const auto slot = static_cast<std::size_t>(place) < slots_.size() ? slots_[place].target : std::nullopt;
      return go(slot.value_or(hero().position()));
    }
    case NpcAction::Busy:
    case NpcAction::Idle: return rest(u);
  }
}

}  // namespace nv::vault
