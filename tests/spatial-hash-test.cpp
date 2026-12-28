#include "world-system/spatial-hash.h"

#include <set>

#include "check.h"
using namespace nv;

int main() {
  SeededRandom random(923818);
  const auto point = [&] { return Vec2{random.next() * 1200 - 200, random.next() * 900 - 200}; };
  for (double cell : {20.0, 60.0, 96.0}) {
    SpatialHash hash(cell);
    std::vector<Vec2> at(1000);
    std::vector<bool> alive(1000, true);
    for (int i = 0; i < 1000; i++) hash.insert(i, at[i] = point());
    for (int round = 0; round < 60; round++) {
      for (int k = 0; k < 200; k++) {
        const int i = static_cast<int>(random.next() * 1000);
        if (!alive[i]) {
          hash.insert(i, at[i] = point());
          alive[i] = true;
        } else if (k % 10 == 0) {
          CHECK(hash.remove(i));
          alive[i] = false;
        } else {
          at[i] = k % 3 ? at[i] + Vec2{random.next() * 10 - 5, random.next() * 10 - 5} : point();
          CHECK(hash.move(i, at[i]));
        }
      }
      const Vec2 c = point();
      const double r = random.next() * 250;
      std::set<int> circle, box;
      for (int i = 0; i < 1000; i++) {
        if (!alive[i]) continue;
        const Vec2 d = at[i] - c;
        if (d.x * d.x + d.y * d.y <= r * r) circle.insert(i);
        if (std::abs(d.x) <= r && std::abs(d.y) <= r) box.insert(i);
      }
      const auto q = hash.queryCircle(c, r);
      CHECK(q.results.size() == circle.size());
      CHECK((std::set<int>(q.results.begin(), q.results.end()) == circle));
      const auto b = hash.queryAABB(c - Vec2{r, r}, c + Vec2{r, r});
      CHECK((std::set<int>(b.results.begin(), b.results.end()) == box));
    }
  }
  SpatialHash hash(10);
  hash.insert(1, {5, 5});
  CHECK_THROWS(hash.insert(1, {0, 0}));
  CHECK(hash.move(1, {6, 6}) && hash.migrations() == 0);
  CHECK(hash.move(1, {-1, 6}) && hash.migrations() == 1 && hash.bucketCount() == 1);
  CHECK(hash.remove(1) && !hash.remove(1) && hash.bucketCount() == 0);
  CHECK_THROWS(SpatialHash(0));
  return test::finish();
}
