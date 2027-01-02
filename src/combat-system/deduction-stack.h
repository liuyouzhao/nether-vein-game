// The Deduction stack: how the items on a Body part stop the damage of one hit.
#pragma once
#include <functional>
#include <string>
#include <vector>

#include "combat-system/physical-equipment.h"

namespace nv {

struct PhysicalDamage {
  CuttingAndBlunt amount;
  double armourBreaking = 0;  // Only against Armour. It never costs HP.
};

// What one item did.
struct DeductionStep {
  std::string itemId;
  CuttingAndBlunt arrived, stopped;
  double armourLost = 0;  // By stopping.
  double armourBroken = 0;  // By Armour-breaking damage.
  double armourLeft = 0;
  bool broke = false;
};

struct Deduction {
  std::vector<DeductionStep> steps;
  CuttingAndBlunt through;
  double hp() const { return through.cutting + through.blunt; }
  double armourLost() const;
};

// The items that protect a Body part, from the outermost to the innermost.
std::vector<ArmourItem*> deductionStack(std::vector<ArmourItem>& items, BodyPart part);

// The items lose their Armour. lossFactor scales the loss of an item, and can be 0.
Deduction deduct(const std::vector<ArmourItem*>& stack, const PhysicalDamage& damage, bool critical,
                 const std::function<double(const ArmourItem&)>& lossFactor);

// The Body part that a kind of equipment is made for. A shield has none.
bool isOutsideMainBodyPart(ArmourKind kind, BodyPart part);

}  // namespace nv
