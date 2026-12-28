#include "combat-system/buff-debuff.h"

#include "check.h"
using namespace nv;

int main() {
  BuffSet buffs;
  AttributeModifiers strong, weak;
  strong.physicalDamage = 10;
  weak.physicalDamage = -4;
  buffs.apply({"battle-spirit", strong, 8});
  buffs.apply({"weakness", weak, 2});
  CHECK_NEAR(buffs.total().physicalDamage, 6, 1e-12);
  CHECK(!buffs.tick(1));
  buffs.apply({"battle-spirit", strong, 8});  // Replaces, does not add.
  CHECK_NEAR(buffs.total().physicalDamage, 6, 1e-12);
  CHECK_NEAR(buffs.remaining("battle-spirit"), 8, 1e-12);
  CHECK(buffs.tick(1.5));
  CHECK_NEAR(buffs.total().physicalDamage, 10, 1e-12);
  CHECK(buffs.tick(10));
  CHECK_NEAR(buffs.total().physicalDamage, 0, 1e-12);
  return test::finish();
}
