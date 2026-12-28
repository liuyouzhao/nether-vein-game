// Buff / Debuff. See docs/modules/combat-system/buff-debuff.md
#pragma once
#include <string>
#include <vector>

#include "combat-system/unit-attributes.h"

namespace nv {

struct Buff {
  std::string id;
  AttributeModifiers modifiers;
  double remainingTime = 0;
};

// Stacking rules are not defined yet. As in the prototype, applying a buff that
// is already active replaces it. Buffs with different IDs are independent.
class BuffSet {
 public:
  void apply(Buff buff);
  bool tick(double dt);  // True when a buff expired and stats must be derived again.
  AttributeModifiers total() const;
  double remaining(const std::string& id) const;
  void clear() { active_.clear(); }
  const std::vector<Buff>& active() const { return active_; }

 private:
  std::vector<Buff> active_;
};

}  // namespace nv
