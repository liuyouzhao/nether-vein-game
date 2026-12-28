// Basic attacks, skills, damage and death.
#include "dusk-vault/game.h"

namespace nv::vault {

void Game::act(Unit& u, UnitAction action, double seconds, std::optional<double> angle, Hand hand) {
  u.standStill(seconds, angle);
  GameEvent e{GameEvent::Type::Action, u.position()};
  e.unitId = u.id;
  e.ally = u.ally();
  e.action = action;
  e.seconds = seconds;
  e.hand = hand;
  events.push(std::move(e));
}

// A Basic attack costs no MP and hits one target. Only skills hit several.
void Game::strike(Unit& u, Unit& target) {
  const double reach = u.meleeWeapon().reach;
  if (u.attackCooldown > 0 || !target.alive() || distance(u.position(), target.position()) > reach ||
      !canSee(u.position(), target.position()))
    return;
  const double angle = angleTo(u.position(), target.position());
  u.attackCooldown = u.meleeStats().attackInterval;
  u.swingTime = kSwingTime;
  u.swingHand = u.meleeHand;
  act(u, UnitAction::Melee, std::min(kAttackLock, u.attackCooldown * kAttackLockShare), angle, u.meleeHand);
  GameEvent slash{GameEvent::Type::Slash, u.position()};
  slash.angle = angle;
  slash.reach = reach;
  slash.ally = u.ally();
  events.push(std::move(slash));
  if (u.id == 0) sound(Sound::Swing);
  weaponHit(u, target);
}

void Game::shootBolt(Unit& u, Vec2 target) {
  if (u.attackCooldown > 0) return;
  const RangedAttack& bolt = *u.mainHand.ranged;
  const double angle = angleTo(u.position(), target);
  u.attackCooldown = u.stats.attackInterval;
  u.swingTime = kSwingTime;
  u.swingHand = Hand::Main;
  u.lastCombat = time;
  act(u, UnitAction::Shoot, std::min(kAttackLock, u.attackCooldown * kAttackLockShare), angle);
  shots.push_back({{u.position(), polar({0, 0}, angle, 1), bolt.speed, bolt.radius, (bolt.range + kBoltExtraRange) / bolt.speed, 1e9},
                   u.stats.magicDamage * bolt.magicDamageShare, false, bolt.color});
  sound(Sound::Bolt);
}

void Game::weaponHit(Unit& u, Unit& target, double damageScale) {
  u.lastCombat = time;
  HitResult r = resolvePhysical(u.meleeStats(), u.meleeWeapon(), target.stats, target.resources.hp,
                                [this] { return roll(); }, damageScale);
  r.attackerId = u.id;
  afterHit(target, r);
}

void Game::magicHit(Unit& target, double damage) {
  if (target.alive()) afterHit(target, resolveMagic(damage, target.stats, target.resources.hp));
}

void Game::afterHit(Unit& target, HitResult hit) {
  hit.targetId = target.id;
  GameEvent e{GameEvent::Type::Hit, target.position()};
  e.hit = hit;
  e.ally = target.ally();
  events.push(std::move(e));
  if (hit.outcome == HitOutcome::Miss || hit.outcome == HitOutcome::Dodge) return;
  target.hitFlash = 0.14;
  target.lastCombat = time;
  if (target.id == 0) {
    events.push({GameEvent::Type::HeroHurt, target.position()});
    sound(Sound::Hurt);
  }
  burst(target.position(), hit.kind == DamageKind::Magic ? 0x65d7ff : 0xffab72, 6);
  if (hit.killed) onDeath(target);
}

void Game::onDeath(Unit& u) {
  hash_.remove(u.id);
  GameEvent died{GameEvent::Type::UnitDied, u.position()};
  died.unitId = u.id;
  died.ally = u.ally();
  events.push(std::move(died));
  if (u.id == 0) {
    mode = Mode::Lost;
    return;
  }
  if (u.ally()) {
    burst(u.position(), 0x8fd4ff, 24, 120);
    message(u.profile.name + " has fallen and returns on the next map", 3);
    return;
  }
  hero().lastCombat = time;
  burst(u.position(), 0xfb8850, 24, 120);
  sound(Sound::Kill);
  if (attackOrder == u.id) attackOrder.reset();
  if (kills.recordDeath()) {
    potions++;
    message("Found a potion", 2);
  }
  if (u.id == bossId) message("The Ember King has fallen. Defeat the remaining enemies", 2);
  if (kills.cleared()) message("The vault is cleared. Press F to go to the exit", 5);
}

void Game::useSkill(int unitId, SkillId id, std::optional<Vec2> aim) {
  Unit& u = unit(unitId);
  OwnedSkill* owned = u.findSkill(id);
  if (!owned) return;
  if (!u.alive()) return message(u.profile.name + " has fallen", 1);
  const SkillConfig& skill = skillInfo(id).config;
  switch (checkCast(skill, owned->cooldownLeft, u.resources.mp)) {
    case CastCheck::OnCooldown: return;
    case CastCheck::NotEnoughMp: return message(u.profile.name + " does not have enough MP", 0.8);
    case CastCheck::Ready: break;
  }
  bool used = false;
  switch (id) {
    case SkillId::Fireball: used = castFireball(u, skill, aim); break;
    case SkillId::Blizzard: used = castBlizzard(u, skill, aim); break;
    case SkillId::LightningBolt: used = castLightningBolt(u, skill, aim); break;
    case SkillId::Whirlwind: used = castWhirlwind(u, skill); break;
  }
  if (!used) return;
  owned->cooldownLeft = skill.cooldown;
  u.resources.mp -= skill.mpCost;
  u.lastCombat = time;
}

void Game::useFollowerSkill(int number, std::optional<Vec2> aim) {
  for (std::size_t i = 1; i < party.size(); i++) {
    const auto& skills = unit(party[i]).skills;
    const int count = static_cast<int>(skills.size());
    if (number < count) return useSkill(party[i], skills[number].id, aim);
    number -= count;
  }
}

std::optional<Vec2> Game::autoAim(const Unit& u, double range) const {
  const auto id = closestTarget(u, range, Faction::Enemy);
  if (!id) return std::nullopt;
  return unit(*id).position();
}

bool Game::castFireball(Unit& u, const SkillConfig& skill, std::optional<Vec2> aim) {
  if (!aim) aim = autoAim(u, kAutoAimRange);
  if (!aim || distance(u.position(), *aim) < 1) {
    message("Point at an enemy or the ground", 1);
    return false;
  }
  const double angle = angleTo(u.position(), *aim);
  shots.push_back({{u.position(), polar({0, 0}, angle, 1), kFireballSpeed, kFireballRadius, kFireballLife, 1e9},
                   u.stats.magicDamage * skill.magicDamageShare, true, 0});
  act(u, UnitAction::Cast, kFireballLock, angle);
  sound(Sound::Fire);
  return true;
}

bool Game::castBlizzard(Unit& u, const SkillConfig& skill, std::optional<Vec2> aim) {
  if (!aim) aim = autoAim(u, kAutoAimRange);
  const Vec2 from = u.position();
  Vec2 p = aim.value_or(from);
  if (distance(from, p) > kBlizzardRange) p = polar(from, angleTo(from, p), kBlizzardRange);
  if (!canSee(from, p)) {
    message("Blizzard needs visible ground", 1);
    return false;
  }
  const SightTest sight = [this](Vec2 a, Vec2 b) { return canSee(a, b); };
  blizzards.push_back({{makeAreaMask(grid, kCell, p, kBlizzardRadius, sight), kBlizzardLife, kBlizzardBeat, 0},
                       u.stats.magicDamage * skill.magicDamageShare});
  act(u, UnitAction::Cast, kBlizzardLock, distance(from, p) > 1 ? std::optional(angleTo(from, p)) : std::nullopt);
  sound(Sound::Ice);
  return true;
}

bool Game::castLightningBolt(Unit& u, const SkillConfig& skill, std::optional<Vec2> aim) {
  if (!aim) aim = autoAim(u, kLightningRange);
  if (!aim || distance(u.position(), *aim) < 1) {
    message("Point at an enemy or the ground", 1);
    return false;
  }
  const double angle = angleTo(u.position(), *aim);
  const LineStrike line = strikeLine(walls_, u.position(), angle, kLightningRange, kLightningRadius,
                                     bodiesNear(u.position(), kLightningRange + 30));
  GameEvent e{GameEvent::Type::Lightning, u.position()};
  e.end = line.end;
  events.push(std::move(e));
  burst(line.end, 0xfff3a0, 20, 120);
  act(u, UnitAction::Cast, kLightningLock, angle);
  sound(Sound::Zap);
  if (line.targetId) magicHit(unit(*line.targetId), u.stats.magicDamage * skill.magicDamageShare);
  return true;
}

bool Game::castWhirlwind(Unit& u, const SkillConfig& skill) {
  const auto targets = targetsAround(u.position(), kWhirlwindRadius, Faction::Enemy, bodiesNear(u.position(), kWhirlwindRadius),
                                     [&](Vec2 p) { return canSee(u.position(), p); });
  if (targets.empty()) {
    message("No enemy is close to " + u.profile.name, 1);
    return false;
  }
  u.spinTime = kWhirlwindTime;
  act(u, UnitAction::Melee, kWhirlwindTime, std::nullopt, u.meleeHand);
  sound(Sound::Swing);
  for (int id : targets) weaponHit(u, unit(id), skill.weaponDamageShare);
  return true;
}

void Game::updateShots() {
  std::erase_if(shots, [&](Shot& s) {
    const auto step = advanceProjectile(s.motion, kStep, walls_, bodiesNear(s.motion.position, 50));
    burst(s.motion.position, s.fireball ? 0xff9c40 : s.color, s.fireball ? 2 : 1, 28);
    if (!step.finished) return false;
    burst(s.motion.position, s.fireball ? 0xffc156 : s.color, s.fireball ? 18 : 8, s.fireball ? 108 : 70);
    if (step.hit && !step.hit->isWall) magicHit(unit(step.hit->unitId), s.magicDamage);
    return true;
  });
}

void Game::updateBlizzards() {
  for (Blizzard& b : blizzards) {
    const AreaMask& area = b.spell.area;
    for (int beats = advanceAreaSpell(b.spell, kStep); beats > 0; beats--)
      for (const Body& body : bodiesNear(area.centre, area.radius)) {
        if (body.faction != Faction::Enemy || !area.contains(body.position) || !canSee(area.centre, body.position)) continue;
        unit(body.id).slowed = kSlowTime;
        magicHit(unit(body.id), b.magicDamage);
      }
  }
  std::erase_if(blizzards, [](const Blizzard& b) { return b.spell.lifetime <= 0; });
}

}  // namespace nv::vault
