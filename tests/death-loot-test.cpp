#include "combat-system/death-loot.h"

#include "check.h"
using namespace nv;

int main() {
  KillCounter k(7, 5);
  int potions = 0;
  for (int i = 0; i < 7; i++) {
    CHECK(!k.cleared());
    potions += k.recordDeath();
  }
  CHECK(k.cleared() && potions == 1);
  return test::finish();
}
