#include "combat-system/deduction-stack.h"

#include <algorithm>

namespace nv {

double Deduction::armourLost() const {
  double sum = 0;
  for (const DeductionStep& s : steps) sum += s.armourLost + s.armourBroken;
  return sum;
}

std::vector<ArmourItem*> deductionStack(std::vector<ArmourItem>& items, BodyPart part) {
  std::vector<ArmourItem*> stack;
  for (ArmourItem& item : items)
    if (item.protects(part)) stack.push_back(&item);
  std::stable_sort(stack.begin(), stack.end(),
                   [](const ArmourItem* a, const ArmourItem* b) { return a->kind < b->kind; });
  return stack;
}

Deduction deduct(const std::vector<ArmourItem*>& stack, const PhysicalDamage& damage, bool critical,
                 const std::function<double(const ArmourItem&)>& lossFactor) {
  Deduction result;
  CuttingAndBlunt& left = result.through = damage.amount;
  for (ArmourItem* item : stack) {
    const CuttingAndBlunt& reduction = critical ? item->critical : item->normal;
    CuttingAndBlunt stops{left.cutting * reduction.cutting, left.blunt * reduction.blunt};
    const double cost = (stops.cutting * item->lossRate.cutting + stops.blunt * item->lossRate.blunt) *
                        lossFactor(*item);
    // An item only stops what its Armour can pay for.
    const double share = cost > item->armour ? item->armour / cost : 1;
    stops.cutting *= share;
    stops.blunt *= share;
    const double lost = std::min(item->armour, cost);
    result.steps.push_back({item->id, left, stops, lost, 0, 0, false});
    item->armour -= lost;
    left.cutting -= stops.cutting;
    left.blunt -= stops.blunt;
  }
  // Armour-breaking damage goes from item to item.
  double breaking = damage.armourBreaking;
  for (std::size_t i = 0; i < stack.size(); i++) {
    ArmourItem& item = *stack[i];
    DeductionStep& step = result.steps[i];
    const double factor = lossFactor(item);
    step.armourBroken = std::min(breaking * factor, item.armour);
    item.armour -= step.armourBroken;
    breaking = factor > 0 ? breaking - step.armourBroken / factor : 0;
    if (item.armour < 1e-9) {
      item.armour = 0;
      step.broke = true;
    }
    step.armourLeft = item.armour;
  }
  return result;
}

bool isOutsideMainBodyPart(ArmourKind kind, BodyPart part) {
  switch (kind) {
    case ArmourKind::Shield: return false;
    case ArmourKind::Mask:
    case ArmourKind::Headgear: return part != BodyPart::Head;
    case ArmourKind::Gauntlets: return part != BodyPart::Arms;
    case ArmourKind::Plate:
    case ArmourKind::Mail:
    case ArmourKind::Shirt: return part != BodyPart::Chest;
    case ArmourKind::LegPlate:
    case ArmourKind::LegMail:
    case ArmourKind::Trousers:
    case ArmourKind::Stockings: return part != BodyPart::Legs;
  }
  return false;
}

}  // namespace nv
