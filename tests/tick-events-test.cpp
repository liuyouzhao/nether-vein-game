#include "game-loop/events.h"
#include "game-loop/tick.h"

#include "check.h"
using namespace nv;

int main() {
  for (double fps : {24.0, 60.0, 144.0}) {
    FixedTick tick(1.0 / 60);
    int steps = 0;
    for (int i = 0; i < fps * 10; i++) steps += tick.advance(1 / fps);
    CHECK(std::abs(steps - 600) <= 1);
  }
  FixedTick tick(1.0 / 60);
  CHECK(tick.advance(5) <= 6);  // A long pause does not cause a long catch-up.

  EventQueue<int> queue;
  queue.push(1);
  queue.push(2);
  std::vector<int> seen;
  queue.drain([&](int e) {
    seen.push_back(e);
    if (e == 1) queue.push(3);  // Delivered with the next drain.
  });
  CHECK((seen == std::vector{1, 2}));
  queue.drain([&](int e) { seen.push_back(e); });
  CHECK((seen == std::vector{1, 2, 3} && queue.empty()));
  return test::finish();
}
