// Death / Loot. See docs/modules/combat-system/death-loot.md
// Loot tables are not defined yet. Only the prototype's rules are here.
#pragma once

namespace nv {

// Counts enemy deaths for one level.
class KillCounter {
 public:
  KillCounter() = default;
  KillCounter(int total, int killsPerPotion) : total_(total), killsPerPotion_(killsPerPotion) {}
  // Call once per enemy death event. True when the kill also drops a potion.
  bool recordDeath() { return ++kills_ % killsPerPotion_ == 0; }
  int kills() const { return kills_; }
  int total() const { return total_; }
  bool cleared() const { return kills_ >= total_; }

 private:
  int kills_ = 0;
  int total_ = 0;
  int killsPerPotion_ = 5;
};

}  // namespace nv
