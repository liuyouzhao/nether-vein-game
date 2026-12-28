#include "combat-system/buff-debuff.h"

namespace nv {

void BuffSet::apply(Buff buff) {
  for (auto& b : active_)
    if (b.id == buff.id) {
      b = std::move(buff);
      return;
    }
  active_.push_back(std::move(buff));
}

bool BuffSet::tick(double dt) {
  for (auto& b : active_) b.remainingTime -= dt;
  return std::erase_if(active_, [](const Buff& b) { return b.remainingTime <= 0; }) > 0;
}

AttributeModifiers BuffSet::total() const {
  AttributeModifiers sum;
  for (const auto& b : active_) sum += b.modifiers;
  return sum;
}

double BuffSet::remaining(const std::string& id) const {
  for (const auto& b : active_)
    if (b.id == id) return b.remainingTime;
  return 0;
}

}  // namespace nv
