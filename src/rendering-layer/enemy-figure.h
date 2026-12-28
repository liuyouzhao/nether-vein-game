// Placeholder art of the enemies. They do not use the Paper Doll or the render
// system yet. See docs/modules/rendering-layer/paper-doll.md
#pragma once
#include "combat-system/unit-attributes.h"
#include "rendering-layer/canvas.h"

namespace nv {

enum class EnemyLook { Skeleton, Brute, King };

struct EnemyPose {
  EnemyLook look = EnemyLook::Skeleton;
  int facing = 1;       // See facingOf() in Movement / Collision.
  double walkPhase = 0;
  double swing = 0;     // Time left of an attack, from 1 to 0. 0 is no attack.
  Hand swingHand = Hand::Main;
  double idleClock = 0;
  WeaponType weapon = WeaponType::Sword;  // In the Main hand: an axe or a sword.
  bool shield = false;  // Held in the Off hand.
};

double enemyScale(EnemyLook look);
// The position is the ground point between the feet.
void drawEnemy(Canvas& c, double x, double y, const EnemyPose& pose);

}  // namespace nv
