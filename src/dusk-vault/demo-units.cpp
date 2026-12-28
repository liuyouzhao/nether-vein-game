// Trial values of every unit in the demo. They are not final design values.
#include "dusk-vault/unit.h"

namespace nv::vault {
namespace {

Weapon sword(const char* name, double minDamage, double maxDamage, double interval, double reach) {
  Weapon w;
  w.name = name;
  w.minDamage = minDamage;
  w.maxDamage = maxDamage;
  w.damageWeights = {0.5, 0.5, 0};
  w.speedWeights = {0.3, 0.7, 0};
  w.baseAttackInterval = interval;
  w.penetration = 0.22;
  w.reach = reach;
  return w;
}

Weapon rapier() {
  Weapon w = sword("Rapier", 10, 18, 0.7, 56);
  w.type = WeaponType::Rapier;
  w.damageWeights = {0.2, 0.5, 0};
  w.penetration = 0.3;
  return w;
}

Weapon staff(int variant) {
  struct Variant {
    const char* name;
    std::uint32_t color;
  };
  constexpr Variant kVariants[] = {
      {"Storm Staff", 0x8fd4ff}, {"Ember Staff", 0xff9a4a}, {"Venom Staff", 0x8df07a}, {"Void Staff", 0xcf9bff}};
  const Variant& v = kVariants[variant % std::size(kVariants)];
  Weapon w = sword(v.name, 4, 9, 1.1, 54);
  w.type = WeaponType::Staff;
  w.damageWeights = {0.3, 0, 0};
  w.speedWeights = {0.3, 0, 0.5};
  w.penetration = 0;
  w.ranged = RangedAttack{0.12, 430, 4, 250, v.color};
  return w;
}

Weapon greatAxe(double minDamage, double maxDamage, double interval, double reach) {
  Weapon w = sword("Great Axe", minDamage, maxDamage, interval, reach);
  w.type = WeaponType::Axe;
  w.damageWeights = {0.18, 0.1, 0};
  return w;
}

void equipKnight(Unit& u) {
  u.profile = {"Duskblade Knight", "Male", "Not decided"};
  u.attributes = {32, 36, 22};
  u.mainHand = sword("Longsword", 18, 34, 0.62, 65);
  u.shield = true;
  u.carriedWeight = 68;
  u.equipment.hp = 40;
  u.equipment.armour = 12;
  u.equipment.magicResistance = 0.15;
  u.equipment.hitRate = 0.66;
  u.equipment.criticalRate = 0.09;
  u.equipment.dodgeRate = 0.04;
  u.skills = {{SkillId::Fireball}, {SkillId::Blizzard}};
}

void equipMage(Unit& u, int sameKind) {
  u.profile = {sameKind ? "Mage " + std::to_string(sameKind + 1) : "Elara", "Female", "Apprentice"};
  u.attributes = {16, 24, 50};
  u.mainHand = staff(sameKind);
  u.offHand = rapier();
  u.carriedWeight = 24;
  u.equipment.hp = 60;
  u.equipment.sp = 140;
  u.equipment.armour = 5;
  u.equipment.magicResistance = 0.25;
  u.equipment.hitRate = 0.7;
  u.skills = {{SkillId::LightningBolt}};
}

void equipWarrior(Unit& u, int sameKind) {
  u.profile = {sameKind ? "Warrior " + std::to_string(sameKind + 1) : "Bram", "Male", "Brawler"};
  u.attributes = {48, 28, 14};
  u.mainHand = sword("Broadsword", 14, 26, 0.85, 65);
  u.shield = true;
  u.carriedWeight = 110;
  u.equipment.armour = 18;
  u.equipment.magicResistance = 0.1;
  u.equipment.hitRate = 0.68;
  u.skills = {{SkillId::Whirlwind}};
}

void equipSkeleton(Unit& u) {
  u.profile.name = "Crypt Skeleton";
  u.attributes = {9, 12, 0};
  u.mainHand = sword("Bone Blade", 7, 15, 1.3, 38);
  u.mainHand.damageWeights = {0.4, 0.1, 0};
  u.mainHand.penetration = 0.08;
  u.equipment.armour = 5;
  u.equipment.hitRate = 0.79;
  u.pace = 81;
}

void equipBrute(Unit& u) {
  u.profile.name = "Iron Sentinel";
  u.agent.radius = 15;
  u.attributes = {22, 20, 0};
  u.mainHand = greatAxe(16, 25, 1.45, 50);
  u.shield = true;
  u.equipment.armour = 21;
  u.equipment.magicResistance = 0.23;
  u.equipment.hitRate = 0.8;
  u.equipment.criticalRate = 0.06;
  u.pace = 65;
}

void equipKing(Unit& u) {
  u.profile.name = "The Ember King";
  u.agent.radius = 21;
  u.attributes = {138, 20, 0};
  u.mainHand = greatAxe(24, 39, 1.15, 64);
  u.shield = true;
  u.equipment.armour = 31;
  u.equipment.magicResistance = 0.38;
  u.equipment.hitRate = 0.8;
  u.equipment.criticalRate = 0.06;
  u.pace = 88;
  u.blast = BlastAttack(kBlastFirst, kBlastInterval, kBlastWarning);
}

}  // namespace

void equip(Unit& u, UnitKind kind, int sameKind) {
  const bool ally = kind == UnitKind::Knight || kind == UnitKind::Mage || kind == UnitKind::Warrior;
  u.kind = kind;
  u.faction = ally ? Faction::Ally : Faction::Enemy;
  u.facing = ally ? 1 : 3;
  u.agent.lookahead = 12;
  u.agent.arrivalRadius = 2;
  u.agent.radius = ally ? kFollowerRadius : 10;
  switch (kind) {
    case UnitKind::Knight: equipKnight(u); break;
    case UnitKind::Mage: equipMage(u, sameKind); break;
    case UnitKind::Warrior: equipWarrior(u, sameKind); break;
    case UnitKind::Skeleton: equipSkeleton(u); break;
    case UnitKind::Brute: equipBrute(u); break;
    case UnitKind::King: equipKing(u); break;
  }
  if (!ally) u.equipment.hp = u.attributes.strength * 10 * (kEnemyHpScale - 1);
  u.derive();
  u.resources.fill(u.stats);
}

}  // namespace nv::vault
