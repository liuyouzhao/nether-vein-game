// Potions, the chest and portals.
#include "dusk-vault/game.h"

namespace nv::vault {

void Game::drinkPotion() {
  Unit& h = hero();
  if (potionCooldown > 0 || potions <= 0) return message("No potion is ready", 1);
  if (h.resources.hp >= h.stats.maxHp && h.resources.mp >= h.stats.maxMp) return message("HP and MP are full", 1);
  AttributeModifiers spirit;
  spirit.physicalDamage = 10;
  spirit.hitRate = 0.08;
  h.buffs.apply({"battle-spirit", spirit, kPotionBuffTime});
  h.derive();
  potions--;
  potionCooldown = kPotionCooldown;
  h.resources.hp += kPotionHp;
  h.resources.mp += kPotionMp;
  h.resources.clampTo(h.stats);
  burst(h.position(), 0x6cffac, 24);
  sound(Sound::Loot);
  message("HP +180   MP +105   Battle spirit for 8 seconds", 1.5);
}

Interaction Game::interaction() const {
  const Vec2 h = hero().position();
  if (distance(h, exit) < 73) return Interaction::Exit;
  if (!chestOpen && distance(h, chest) < 72 && canSee(h, chest)) return Interaction::Chest;
  if (kills.cleared()) return Interaction::Return;
  for (Vec2 p : portals)
    if (distance(h, p) < 62 && canSee(h, p)) return Interaction::Portal;
  return Interaction::None;
}

void Game::interact() {
  Unit& h = hero();
  const Interaction action = interaction();
  moveOrder.reset();
  attackOrder.reset();
  switch (action) {
    case Interaction::None: return message("Move close to a portal, chest or exit first", 1.4);
    case Interaction::Exit:
      if (kills.cleared()) mode = Mode::Won;
      else message("The seal holds. Enemies left: " + std::to_string(kills.total() - kills.kills()), 2);
      return;
    case Interaction::Chest:
      chestOpen = true;
      h.mainHand.ignoresArmourOnCritical = true;
      h.equipment.physicalDamage = 16;
      h.equipment.armour += 6;
      potions += kChestPotions;
      h.derive();
      burst(chest, 0xffd868, 42);
      sound(Sound::Loot);
      return message("Sunder Charm: critical strikes ignore armour, damage +16, armour +6", 4);
    case Interaction::Return:
    case Interaction::Portal: break;
  }
  std::optional<Vec2> target = exit;
  if (action == Interaction::Portal)
    for (Vec2 p : portals)
      if (distance(h.position(), p) > 62) target = p;
  if (!fits(h, *target)) {
    const Vec2 centre = *target;
    target.reset();
    for (int i = 0; i < 16 && !target; i++)
      if (const Vec2 p = polar(centre, kTau * i / 16, 40); fits(h, p)) target = p;
  }
  if (!target) return message("The landing point is occupied", 2);
  warp(h, *target);
  for (int id : party)
    if (id != 0 && unit(id).alive()) bringBack(unit(id), false);
  sound(Sound::Ice);
  if (action == Interaction::Return) message("Press F to enter the next map", 2);
}

}  // namespace nv::vault
