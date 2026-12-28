#include "dusk-vault/presentation.h"

#include "rendering-layer/lighting.h"

namespace nv::vault {
namespace {

::Color rgb(std::uint32_t c) {
  return {static_cast<unsigned char>(c >> 16), static_cast<unsigned char>(c >> 8), static_cast<unsigned char>(c), 255};
}

EnemyLook enemyLook(UnitKind kind) {
  if (kind == UnitKind::King) return EnemyLook::King;
  return kind == UnitKind::Brute ? EnemyLook::Brute : EnemyLook::Skeleton;
}

Animation animationOf(UnitAction action) {
  switch (action) {
    case UnitAction::Melee: return Animation::Melee;
    case UnitAction::Shoot: return Animation::Shoot;
    default: return Animation::Cast;
  }
}

}  // namespace

void Presentation::unload() {
  map_.unload();
  sounds.unload();
  greybox_.unload();
}

void Presentation::startLevel(const Game& game) {
  particles_.clear();
  slashes_.clear();
  texts_.clear();
  lightning_.clear();
  remains_.clear();
  actions_.clear();
  message_.clear();
  messageTime_ = flash_ = shake_ = 0;
  std::vector<Seal> seals;
  for (const auto& n : game.dungeon.nodes) {
    if (n.type == NodeType::Normal) continue;
    const bool boss = n.type == NodeType::Boss;
    seals.push_back({n.centre * kCell, boss ? 130.0 : n.id ? 65.0 : 104.0, boss ? "#b9504377" : "#b196676b"});
  }
  map_.build(game.grid, kCell, game.seed, seals, game.dungeon.nodes[0].centre * kCell);
}

void Presentation::updateView(Game& game) const {
  game.view.width = GetScreenWidth();
  game.view.height = GetScreenHeight();
  game.view.zoom = std::clamp(std::min(game.view.width / 1100, game.view.height / 680), 0.58, 1.6);
}

void Presentation::burst(Vec2 at, ::Color color, int count, double power) {
  for (int i = 0; i < count; i++)
    particles_.spawn({at, polar({0, 0}, random(0, kTau), random(10, power)), random(6, 24), -random(0, 65),
                      random(0.16, 0.55), 2, color, 0});
}

void Presentation::consumeEvents(Game& game) {
  using Type = GameEvent::Type;
  game.events.drain([&](const GameEvent& e) {
    switch (e.type) {
      case Type::Burst: return burst(e.position, rgb(e.color), e.count, e.power);
      case Type::Slash: return slashes_.push_back({e.position, e.angle, e.reach, kSlashTime, e.ally});
      case Type::Lightning: return lightning_.push_back({e.position, e.end, kLightningTime});
      case Type::Sound: return sounds.play(e.sound);
      case Type::Message:
        message_ = e.text;
        messageTime_ = e.seconds;
        return;
      case Type::HeroHurt:
        flash_ = 0.24;
        shake_ = 0.1;
        return;
      case Type::Shake: shake_ = e.seconds; return;
      case Type::Action:
        if (e.ally) play(e.unitId, animationOf(e.action), e.seconds, e.hand);
        return;
      case Type::UnitDied:
        if (e.ally) return play(e.unitId, Animation::Death, animationInfo(Animation::Death).seconds);
        return remains_.push_back(e.position);  // A party member stays on the ground.
      case Type::Hit: break;
    }
    if (e.ally && e.hit.finalDamage > 0) showHurt(game.unit(e.hit.targetId));
    FloatingText t{e.position + Vec2{random(-7, 7), 0}, e.hit.targetId == game.bossId ? 90.0 : 62.0, kFloatingTextTime, "", WHITE, false};
    const bool critical = e.hit.outcome == HitOutcome::Critical;
    if (e.hit.outcome == HitOutcome::Miss) {
      t.text = "Miss";
      t.color = hex("#c4c1cb");
    } else if (e.hit.outcome == HitOutcome::Dodge) {
      t.text = "Dodge";
      t.color = hex("#b5eadd");
    } else {
      t.text = std::to_string(e.hit.finalDamage) + (critical ? "!" : "");
      t.color = hex(e.ally ? "#ff8173" : critical ? "#ffd058" : e.hit.kind == DamageKind::Magic ? "#80eaff" : "#fff1d6");
      t.large = critical;
    }
    texts_.push_back(t);
  });
}

void Presentation::tick(const Game& game) {
  flash_ = std::max(0.0, flash_ - kStep);
  shake_ = std::max(0.0, shake_ - kStep);
  if ((messageTime_ -= kStep) <= 0) message_.clear();
  for (const auto& b : game.blizzards)
    for (int i = 0; i < 3 && !b.spell.area.cells.empty(); i++) {
      const AreaMask& area = b.spell.area;
      const Vec2 p = area.cells[random_() % area.cells.size()].centre + Vec2{random(-18, 18), random(-18, 18)};
      if (area.contains(p) && game.canSee(area.centre, p))
        particles_.spawn({p, {}, random(75, 135), 275, 0.5, 2, hex("#99ecff"), 0});
    }
  const auto expire = [](auto& list) {
    for (auto& o : list) o.timeLeft -= kStep;
    std::erase_if(list, [](const auto& o) { return o.timeLeft < 0; });
  };
  expire(slashes_);
  expire(texts_);
  expire(lightning_);
  for (std::size_t i = particles_.size(); i-- > 0;) {
    Particle& p = particles_.active()[i];
    p.life -= kStep;
    p.position = p.position + p.velocity * kStep;
    p.height -= p.fallSpeed * kStep;
    p.fallSpeed += 300 * kStep;
    if (p.height < 0 || p.life <= 0 || game.grid.blocked(cellOf(p.position.x, kCell), cellOf(p.position.y, kCell))) particles_.remove(i);
  }
}

std::optional<int> Presentation::enemyUnder(const Game& game, Vec2 mouse) const {
  std::optional<int> best;
  double bestDistance = 38;
  for (const auto& u : game.units) {
    if (u->faction != Faction::Enemy || !u->alive() || !game.visibleToHero(*u)) continue;
    const Vec2 s = game.view.toScreen(u->position());
    const double tall = (u->id == game.bossId ? 94 : 52) * game.view.zoom;
    const double d = std::hypot(mouse.x - s.x, mouse.y - std::clamp(mouse.y, s.y - tall, s.y + 5));
    if (d >= bestDistance) continue;
    best = u->id;
    bestDistance = d;
  }
  return best;
}

void Presentation::drawUnit(const Game& game, const Unit& u, std::optional<int> hovered) {
  constexpr double kPartyBar = 76, kEnemyBar = 66;  // Heights of the health bar.
  Canvas& c = canvas_;
  const auto [x, y] = IsoView::project(u.position());
  const bool hero = u.id == 0, king = u.id == game.bossId;
  const EnemyLook look = enemyLook(u.kind);
  const double scale = u.ally() ? kPartyScale : enemyScale(look);
  if (!u.ally()) c.oval(x, y, 19 * scale, 8 * scale, hex("#05050bd1"));
  if (hero || hovered == u.id || game.attackOrder == u.id) {
    c.oval(x, y, 22 * scale, 10 * scale, kNone, hex(hero ? "#ffdb82" : "#ff5656"), 1.6);
    c.glow(x, y, 36, hex(hero ? "#ffc5624a" : "#ff444455"), 0.48);
  }
  if (u.ally()) drawMember(u);
  else drawEnemy(c, x, y, {look, u.facing, u.walkPhase, u.swingTime / kSwingTime, u.swingHand, clock_ * 3 + u.id, u.mainHand.type, u.shield});
  if (u.hitFlash > 0) c.glow(x, y - 26 * scale, 31, hex("#ffe5c79c"));
  if (u.slowed > 0) c.glow(x, y - 6, 26, hex("#68dfff91"));
  const double share = u.resources.hp / u.stats.maxHp;
  if (hero || (u.ally() && share >= 1)) return;
  const double width = king ? 76 : 35, top = y - (u.ally() ? kPartyBar : kEnemyBar) * scale - (king ? 6 : 0);
  c.line(hex("#18111c"), 6, {x - width / 2, top, x + width / 2, top});
  c.line(hex(u.ally() ? "#6acbc8" : "#e45a53"), 3, {x - width / 2, top, x - width / 2 + width * share, top});
}

void Presentation::drawWorld(const Game& game, std::optional<int> hovered) {
  Canvas& c = canvas_;
  IsoView view = game.view;
  view.focus = game.hero().position();
  const double W = view.width, H = view.height, zoom = view.zoom;
  const Vec2 focus = IsoView::project(view.focus);
  ClearBackground(hex("#0d0d19"));

  c.push();
  c.translate(W / 2, H * IsoView::kCentreY);
  c.scale(zoom, zoom);
  c.translate(-focus.x, -focus.y);
  // Dust in the darkness around the map.
  const auto wrap = [](double v, double m) { return v - std::floor(v / m) * m; };
  for (int i = 0; i < 115; i++)
    c.oval(wrap(i * 499 - focus.x * 0.82, 1450) - 725 + focus.x, wrap(i * 247 - clock_ * 5 - focus.y * 0.88, 920) - 460 + focus.y,
           0.5 + (i % 3) * 0.27, 1, hex(i % 5 ? "#9085ae50" : "#ffbc6377"));
  c.pop();

  const Vec2 shake{shake_ * random(-20, 20), shake_ * random(-18, 18)};
  IsoView shaken = view;
  shaken.focus = view.toWorld({W / 2 - shake.x, H * IsoView::kCentreY - shake.y});
  map_.drawGround(shaken);

  c.push();
  c.translate(W / 2 + shake.x, H * IsoView::kCentreY + shake.y);
  c.scale(zoom, zoom);
  c.translate(-focus.x, -focus.y);
  for (Vec2 r : remains_) {
    const Vec2 p = IsoView::project(r);
    if (view.mayBeVisible(p)) drawRemains(c, p.x, p.y);
  }
  // A dead member that lies on the ground is under everything that stands.
  std::vector<const Unit*> fallen;
  for (int id : game.party) {
    const Unit& u = game.unit(id);
    if (!u.alive() && view.mayBeVisible(IsoView::project(u.position()))) fallen.push_back(&u);
  }
  const auto footY = [](const Unit& u) { return IsoView::project(u.position()).y; };
  std::stable_sort(fallen.begin(), fallen.end(), [&](const Unit* a, const Unit* b) { return footY(*a) < footY(*b); });
  for (const Unit* u : fallen)
    if (liesDown(*u)) drawMember(*u);
  drawHeroLight(c, focus.x, focus.y);

  std::vector<const Unit*> shown;
  for (const auto& u : game.units)
    if (u->alive() && view.mayBeVisible(IsoView::project(u->position())) && (u->faction == Faction::Ally || game.visibleToHero(*u)))
      shown.push_back(u.get());

  DepthQueue queue;
  // Objects in front of a unit fade, so the unit stays visible.
  const auto prop = [&](Vec2 at, double r, double h, std::function<void()> draw) {
    if (!view.mayBeVisible(at)) return;
    queue.add(at.y, [&, at, r, h, draw = std::move(draw)] {
      const bool hides = std::any_of(shown.begin(), shown.end(), [&](const Unit* u) {
        const Vec2 p = IsoView::project(u->position());
        return std::abs(p.x - at.x) < r + 15 && p.y <= at.y && p.y > at.y - h - 8;
      });
      c.push();
      if (hides) c.multiplyAlpha(kFadedAlpha);
      draw();
      c.pop();
    });
  };
  for (Vec2 t : map_.torches) {
    if (view.mayBeVisible(t)) drawTorchLight(c, t.x, t.y);
    prop(t, 15, 64, [&, t] { drawTorch(c, t.x, t.y, kTorchHeight, clock_); });
  }
  for (Vec2 b : map_.banners) prop(b, 16, 85, [&, b] { drawBanner(c, b.x, b.y); });
  for (Vec2 g : game.portals) {
    const Vec2 p = IsoView::project(g);
    prop(p, 36, 76, [&, p] { drawGate(c, p.x, p.y, "#ae81ff", true, clock_); });
  }
  const Vec2 exit = IsoView::project(game.exit), chest = IsoView::project(game.chest);
  const bool open = game.kills.cleared();
  prop(exit, 36, 76, [&, exit, open] { drawGate(c, exit.x, exit.y, open ? "#ffcf78" : "#bc514d", open, clock_); });
  prop(chest, 24, 28, [&, chest] { drawChest(c, chest.x, chest.y, game.chestOpen); });

  if (game.moveOrder) {
    const Vec2 p = IsoView::project(*game.moveOrder);
    c.diamond(p.x, p.y, 15 + std::sin(clock_ * 6) * 4, kNone, hex("#ffe0a5"), 1.7);
    c.diamond(p.x, p.y, 4, hex("#ffdc80"));
  }
  for (const auto& b : game.blizzards)
    for (const auto& cell : b.spell.area.cells) {
      const Vec2 p = IsoView::project(cell.centre);
      c.diamond(p.x, p.y, kCell, hex("#3fcbff42"), hex("#92deff70"));
    }
  const Unit& boss = game.boss();
  if (boss.alive() && boss.blast.warningActive()) {
    const Vec2 p = IsoView::project(boss.position());
    drawBlastWarning(c, p.x, p.y, boss.blast.progress());
  }
  for (const auto& w : map_.frontWalls) {
    if (!view.mayBeVisible(w.at)) continue;
    queue.add(w.at.y, [&] {
      const bool hides = std::any_of(shown.begin(), shown.end(), [&](const Unit* u) {
        const Vec2 p = IsoView::project(u->position());
        return std::abs(p.x - w.at.x) < 56 && std::abs(p.y - w.at.y) < 62;
      });
      c.push();
      if (hides) c.multiplyAlpha(kFadedAlpha);
      drawWall(c, w);
      c.pop();
    });
  }
  for (const Unit* u : shown) queue.add(IsoView::project(u->position()).y, [&, u] { drawUnit(game, *u, hovered); });
  for (const Unit* u : fallen)
    if (!liesDown(*u)) queue.add(footY(*u), [&, u] { drawMember(*u); });
  queue.flush();

  constexpr double kShotHeight = 24, kLightningHeight = 26;
  for (const auto& s : game.shots) {
    const Vec2 up{0, -kShotHeight}, p = IsoView::project(s.motion.position) + up;
    if (s.fireball) drawFireball(c, p.x, p.y);
    else drawBolt(c, p, IsoView::project(s.motion.position - s.motion.direction * 26) + up, rgb(s.color));
  }
  for (const auto& l : lightning_) {
    std::vector<double> jitter(11);
    for (double& j : jitter) j = random(-1, 1);
    const Vec2 up{0, -kLightningHeight};
    drawLightning(c, IsoView::project(l.from) + up, IsoView::project(l.to) + up, l.timeLeft, jitter);
  }
  for (const Unit* u : shown) {
    if (u->spinTime <= 0) continue;
    const Vec2 p = IsoView::project(u->position());
    drawWhirlwind(c, p.x, p.y - 14, kWhirlwindRadius, 1 - u->spinTime / kWhirlwindTime);
  }
  for (const auto& p : particles_.active()) {
    const Vec2 at = IsoView::project(p.position);
    drawFallingParticle(c, at.x, at.y - p.height, p);
  }
  for (const auto& s : slashes_) {
    const Vec2 p = IsoView::project(s.position);
    drawSlash(c, p.x, p.y - 19, s);
  }
  for (const auto& t : texts_) {
    const Vec2 p = IsoView::project(t.position);
    drawFloatingText(c, p.x, p.y, t);
  }
  c.pop();
  drawVignette(c, W, H);
  drawDamageFlash(c, W, H, flash_);
}

}  // namespace nv::vault
